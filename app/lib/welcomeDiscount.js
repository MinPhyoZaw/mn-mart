import { createHash } from "node:crypto";
import mongoose from "mongoose";
import User from "../models/User";
import Order from "../models/Order";

export const WELCOME_DISCOUNT = 2000;

export function welcomeError(message, status = 409) {
  return Object.assign(new Error(message), { welcomeStatus: status });
}

export async function checkWelcomeDiscount({ userId, code, subtotal, checkoutKey, checkoutSignature, session }) {
  if (typeof code !== "string" || code.trim().toUpperCase() !== "WELCOME2000") {
    throw welcomeError("Invalid redeem code. Check it and try again.", 400);
  }
  const user = await User.findById(userId).select("role email emailVerificationRequired emailVerifiedAt").session(session ?? null).lean();
  if (user?.role !== "customer" || !user.email) throw welcomeError("This welcome offer is for customer accounts.");
  if (user.emailVerificationRequired === true && !user.emailVerifiedAt) {
    throw welcomeError("Verify your email to get 2,000 MMK off your first purchase.", 403);
  }
  const email = user.email.trim().toLowerCase();
  const [local, domain] = email.split("@");
  // Gmail aliases share an inbox and must share one redemption.
  const inbox = domain === "gmail.com" || domain === "googlemail.com"
    ? `${local.split("+")[0].replaceAll(".", "")}@gmail.com`
    : email;
  const id = createHash("sha256").update(inbox).digest("hex");
  const claims = mongoose.connection.db.collection("welcomeDiscountClaims");
  const claim = await claims.findOne({ _id: id }, { session });
  if (claim && claim.checkoutKey === checkoutKey && String(claim.userId) === String(user._id)) {
    if (claim.checkoutSignature !== checkoutSignature) {
      throw welcomeError("This checkout was already submitted. Review your orders before trying again.");
    }
    return;
  }
  if (claim) {
    const active = await Order.exists({
      _id: { $in: claim.orderIds }, paymentStatus: { $in: ["pending", "paid"] },
    }).session(session ?? null);
    if (active) throw welcomeError("This email has already used the welcome offer or has a discounted order awaiting payment review.");
  }
  if (await Order.exists({ customerId: user._id, paymentStatus: "paid" }).session(session ?? null)) {
    throw welcomeError("This welcome offer is available on your first purchase only.");
  }
  if (!Number.isFinite(subtotal) || subtotal <= WELCOME_DISCOUNT) {
    throw welcomeError("Add more than 2,000 MMK in products to use this code.");
  }

  if (!session) return;
  // Native _id uniqueness and the checkout transaction serialize competing claims.
  await claims.updateOne({ _id: id }, {
    $set: { userId: user._id, checkoutKey, checkoutSignature, orderIds: [] },
  }, { upsert: true, session });
  return id;
}

export function saveWelcomeDiscountOrders(id, orderIds, session) {
  return mongoose.connection.db.collection("welcomeDiscountClaims").updateOne(
    { _id: id }, { $set: { orderIds } }, { session },
  );
}
