import "server-only";

import mongoose from "mongoose";

import connectDB from "./mongodb";
import { getFirebaseAdminMessaging } from "./firebaseAdmin";
import User from "../models/User";
import PushDevice from "../models/PushDevice";

const MAX_MULTICAST_TOKENS = 500;
const PERMANENT_TOKEN_ERRORS = new Set([
  "messaging/invalid-registration-token",
  "messaging/registration-token-not-registered",
]);

const emptyResult = () => ({ attempted: 0, sent: 0, failed: 0 });

function stringValue(value, maxLength) {
  if (value === undefined || value === null) return "";
  return String(value).trim().slice(0, maxLength);
}

function createDataPayload({ title, body, url, type, eventId, orderId }) {
  return {
    type: stringValue(type, 64),
    eventId: stringValue(eventId, 128),
    title: stringValue(title, 120),
    body: stringValue(body, 240),
    url: stringValue(url, 512),
    orderId: stringValue(orderId, 128),
  };
}

function chunks(values, size) {
  const result = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

export async function sendPushToUser({
  userId,
  title,
  body,
  url,
  type,
  eventId,
  orderId,
} = {}) {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return { ...emptyResult(), error: "invalid-user-id" };
  }

  let devices;
  try {
    await connectDB();
    devices = await PushDevice.find({ userId }).select({ token: 1, _id: 0 }).lean();
  } catch {
    return { ...emptyResult(), error: "database-query-failed" };
  }

  return sendPushToDevices(devices, { title, body, url, type, eventId, orderId });
}

export async function sendPushToDevices(devices, notification) {
  const tokens = devices.map(({ token }) => token).filter(Boolean);
  if (tokens.length === 0) return emptyResult();

  const result = { attempted: tokens.length, sent: 0, failed: 0 };
  const invalidTokens = [];
  let messaging;

  try {
    messaging = getFirebaseAdminMessaging();
  } catch {
    return { ...result, failed: tokens.length, error: "firebase-configuration-failed" };
  }

  for (const tokenBatch of chunks(tokens, MAX_MULTICAST_TOKENS)) {
    try {
      const response = await messaging.sendEachForMulticast({
        tokens: tokenBatch,
        data: createDataPayload(notification),
      });
      result.sent += response.successCount;
      result.failed += response.failureCount;

      response.responses.forEach((item, index) => {
        if (!item.success && PERMANENT_TOKEN_ERRORS.has(item.error?.code)) {
          invalidTokens.push(tokenBatch[index]);
        }
      });
    } catch {
      result.failed += tokenBatch.length;
      result.error = "firebase-send-failed";
    }
  }

  if (invalidTokens.length > 0) {
    try {
      const cleanup = await PushDevice.deleteMany({ token: { $in: invalidTokens } });
      result.removedInvalidTokens = cleanup.deletedCount;
    } catch {
      result.cleanupError = "database-cleanup-failed";
    }
  }

  return result;
}

export async function sendPushToAdmins(notification) {
  try {
    const userIds = await User.find({ role: "admin" }).distinct("_id");
    await Promise.all(userIds.map((userId) => sendPushToUser({ ...notification, userId })));
  } catch (error) {
    console.error("Admin push recipient lookup failed:", error?.message);
  }
}
