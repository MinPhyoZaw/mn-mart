export const pendingOrderPayment = {
  orderStatus: "pending",
  paymentStatus: "pending",
  settlementStatus: "unsettled",
};

export const approvedOrderPayment = {
  paymentStatus: "paid",
  orderStatus: "confirmed",
  settlementStatus: "unsettled",
  customerNotificationRead: false,
  vendorNotificationRead: false,
};

function reviewError(message, status = 409) {
  return Object.assign(new Error(message), { status });
}

function checkoutKey(order) {
  const match = /^(.+):([a-f0-9]{24})$/.exec(order.idempotencyKey || "");
  return match?.[2] === String(order.shopId) ? match[1] : null;
}

// Run inside one database transaction so payment confirmation is all-or-nothing.
export async function approveCheckoutOrders(Order, id, session) {
  const anchor = await Order.findById(id).session(session).lean();
  if (!anchor) throw reviewError("Order not found", 404);

  const key = checkoutKey(anchor);
  if (anchor.serviceType !== "shopping" || !anchor.customerId || !key) {
    throw reviewError("This order is not part of a shopping checkout.");
  }

  const prefix = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const candidates = await Order.find({
    customerId: anchor.customerId,
    serviceType: "shopping",
    idempotencyKey: { $regex: `^${prefix}:[a-f0-9]{24}$` },
  }).session(session).lean();
  const orders = candidates.filter((order) => checkoutKey(order) === key);
  if (orders.length < 2) throw reviewError("This checkout has fewer than two shop orders.");

  const pending = [];
  for (const order of orders) {
    if (!anchor.receiptImage || order.receiptImage !== anchor.receiptImage || order.paymentProvider !== anchor.paymentProvider) {
      throw reviewError("The shop orders do not share one payment receipt. Review them individually.");
    }
    if (order.orderStatus === "confirmed" && order.paymentStatus === "paid") continue;
    if (!Object.entries(pendingOrderPayment).every(([field, value]) => order[field] === value)) {
      throw reviewError("A shop order has already been rejected or otherwise changed. Review the checkout again.");
    }
    pending.push(order);
  }

  if (!pending.length) return [];

  const { modifiedCount } = await Order.updateMany(
    { _id: { $in: pending.map((order) => order._id) }, ...pendingOrderPayment },
    { $set: approvedOrderPayment },
    { session },
  );
  if (modifiedCount !== pending.length) throw reviewError("A shop order changed during review. Try again.");
  return pending;
}
