import { createHash, randomBytes } from "node:crypto";
import User from "../models/User";
import { EMAIL_FROM, getResendClient, getSiteUrl } from "./email";

export const hashVerificationToken = (token) => createHash("sha256").update(token).digest("hex");

export async function sendEmailVerification(user) {
  const resend = getResendClient();
  if (!resend) return "unavailable";

  const now = Date.now();
  const token = randomBytes(32).toString("hex");
  const hash = hashVerificationToken(token);
  const result = await User.updateOne(
    {
      _id: user._id,
      role: "customer",
      email: user.email,
      emailVerificationRequired: true,
      emailVerifiedAt: null,
      $or: [{ emailVerificationSentAt: null }, { emailVerificationSentAt: { $lte: new Date(now - 60_000) } }],
    },
    { $set: {
      emailVerificationHash: hash,
      emailVerificationAddress: user.email,
      emailVerificationExpires: new Date(now + 24 * 60 * 60 * 1000),
      emailVerificationSentAt: new Date(now),
    } },
  );
  if (!result.modifiedCount) return "limited";

  const url = `${getSiteUrl()}/verify-email#${token}`;
  try {
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: user.email,
      subject: "Verify your Manaw Mart email",
      text: `Open this link and select Verify email to confirm your address: ${url}\n\nThe link expires in 24 hours. If you did not request it, ignore this email.`,
    });
    if (!error) return "sent";
  } catch {
    // Keep the account usable if the email provider is unavailable.
  }
  return "unavailable";
}
