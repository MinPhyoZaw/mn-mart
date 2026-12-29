import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import connectDB from "../../../../lib/mongodb";
import { requireAuth } from "../../../../lib/routeAuth";
import { sendPushToDevices } from "../../../../lib/pushNotifications";
import PushDevice from "../../../../models/PushDevice";
import User from "../../../../models/User";

export const maxDuration = 60;

const headers = { "Cache-Control": "private, no-store" };
const json = (body, status = 200) => NextResponse.json(body, { status, headers });

export async function POST(req) {
  const auth = requireAuth(req, ["admin"]);
  if (!auth.ok) return auth.response;
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return json({ message: "Expected JSON." }, 415);
  }

  const input = await req.json().catch(() => null);
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (!title || title.length > 120 || !body || body.length > 240) {
    return json({ message: "Enter a title of up to 120 characters and a message of up to 240 characters." }, 400);
  }

  const isTest = input.mode === "test";
  const requestId = input.requestId;
  const token = req.headers.get("x-push-device-token");
  if (isTest ? !token || token.length > 4096 :
    input.mode !== "broadcast" || typeof requestId !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)) {
    return json({ message: "Invalid announcement request." }, 400);
  }

  try {
    await connectDB();
    const user = await User.findById(auth.user.userId).select("role").lean();
    if (user?.role !== "admin") return json({ message: "Forbidden." }, 403);

    const payload = {
      title,
      body,
      url: "/shopping",
      type: "announcement",
      eventId: isTest ? randomUUID() : requestId,
    };

    if (isTest) {
      const device = await PushDevice.findOne({ userId: auth.user.userId, token }).select("token").lean();
      if (!device) return json({ message: "Enable push notifications on this device first." }, 409);
      return json(await sendPushToDevices([device], payload));
    }

    const devices = await PushDevice.aggregate([
      { $lookup: { from: User.collection.name, localField: "userId", foreignField: "_id", as: "user" } },
      { $match: { "user.role": "customer" } },
      { $project: { token: 1, _id: 0 } },
    ]);
    if (!devices.length) return json({ attempted: 0, sent: 0, failed: 0 });

    // Claim this request before contacting Firebase so a network retry cannot resend it.
    const sends = mongoose.connection.db.collection("pushAnnouncementSends");
    try {
      await sends.insertOne({ _id: requestId, title, body, adminId: auth.user.userId, createdAt: new Date() });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const existing = await sends.findOne({ _id: requestId });
      if (existing?.adminId !== auth.user.userId || existing.title !== title || existing.body !== body) {
        return json({ message: "This announcement request ID is already in use." }, 409);
      }
      return existing.result
        ? json(existing.result)
        : json({ message: "This broadcast was already started. Delivery status is still pending or unavailable." }, 409);
    }

    const result = await sendPushToDevices(devices, payload);
    await sends.updateOne({ _id: requestId }, { $set: { result, completedAt: new Date() } });
    return json(result);
  } catch {
    return json({ message: "Could not confirm the send. Retry from this screen to check the same request." }, 500);
  }
}
