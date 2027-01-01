import { NextResponse } from "next/server";
import connectDB from "../../../lib/mongodb";
import { requireAuth } from "../../../lib/routeAuth";
import { hashVerificationToken, sendEmailVerification } from "../../../lib/emailVerification";
import User from "../../../models/User";

const json = (message, status = 200) => NextResponse.json({ message }, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

export async function POST(req) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return json("Expected JSON.", 415);
  const input = await req.json().catch(() => null);
  try {
    if (input?.action === "resend") {
      const auth = requireAuth(req, ["customer"]);
      if (!auth.ok) return auth.response;
      await connectDB();
      const user = await User.findOne({ _id: auth.user.userId, role: "customer" }).select("email emailVerifiedAt emailVerificationRequired").lean();
      if (!user) return json("Please sign in again.", 401);
      if (user.emailVerifiedAt) return json("Your email is already verified.");
      if (user.emailVerificationRequired !== true) return json("Your existing account does not need email verification.");
      const result = await sendEmailVerification(user);
      if (result === "limited") return json("Please wait a minute before requesting another email.", 429);
      if (result !== "sent") return json("We couldn’t send the email. Please try again shortly.", 503);
      return json("Verification email sent. Check your inbox and spam folder.");
    }

    if (typeof input?.token !== "string" || !/^[a-f0-9]{64}$/.test(input.token)) {
      return json("This verification link is invalid. Sign in to request a new one.", 400);
    }

    await connectDB();
    const now = new Date();
    const result = await User.updateOne(
      {
        emailVerificationHash: hashVerificationToken(input.token),
        emailVerificationExpires: { $gt: now },
        $expr: { $eq: ["$email", "$emailVerificationAddress"] },
        role: "customer",
        emailVerificationRequired: true,
        emailVerifiedAt: null,
      },
      {
        $set: { emailVerifiedAt: now },
        $unset: { emailVerificationHash: 1, emailVerificationExpires: 1, emailVerificationAddress: 1, emailVerificationSentAt: 1 },
      },
    );
    return result.modifiedCount
      ? json("Your email is verified.")
      : json("This link has expired or already been used. Sign in to check your status or request a new one.", 400);
  } catch {
    return json("Email verification is temporarily unavailable. Please try again.", 503);
  }
}
