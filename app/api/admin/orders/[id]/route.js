import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "../../../../lib/mongodb";
import { requireAuth } from "../../../../lib/routeAuth";
import { approveCheckoutOrders, approvedOrderPayment, pendingOrderPayment } from "../../../../lib/approveCheckoutOrders";
import Order from "../../../../models/Order";
import Vendor from "../../../../models/Vendor";
import { sendPushToUser } from "../../../../lib/pushNotifications";

async function sendAdminDecisionPushes(order, action, notifyCustomer = true) {
  const event = action === "approve" ? "confirmed" : "rejected";
  const common = {
    type: `order-${event}`,
    eventId: `order-${event}:${order._id}`,
    orderId: order.orderId,
  };

  try {
    if (action === "reject") {
      if (order.customerId) {
        await sendPushToUser({
          userId: order.customerId,
          title: "Payment Not Confirmed",
          body: "We couldn't verify your payment. Please review your order.",
          url: "/",
          ...common,
        });
      }
      return;
    }

    const vendor = await Vendor.findById(order.vendorId).select("userId").lean();
    await Promise.all([
      ...(vendor?.userId
        ? [
            sendPushToUser({
              userId: vendor.userId,
              title: "Order Confirmed",
              body: "Payment has been confirmed. You can now process the order.",
              url: "/vendordashboard",
              ...common,
            }),
          ]
        : []),
      ...(notifyCustomer && order.customerId
        ? [
            sendPushToUser({
              userId: order.customerId,
              title: "Payment Confirmed",
              body: "Your payment has been confirmed. The shop can now process your order.",
              url: "/",
              ...common,
            }),
          ]
        : []),
    ]);
  } catch (error) {
    // The state transition is already committed; push delivery is best-effort.
    console.error("Admin order push delivery failed:", order.orderId, error?.message);
  }
}

export async function PATCH(req, { params }) {
  try {
    const auth = requireAuth(req, ["admin"]);
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const { action } = await req.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: "Invalid order ID" }, { status: 400 });
    }

    if (!["approve", "reject", "approve-checkout"].includes(action)) {
      return NextResponse.json({ success: false, message: "Invalid action" }, { status: 400 });
    }

    await connectDB();

    if (action === "approve-checkout") {
      const orders = await mongoose.connection.transaction((session) => approveCheckoutOrders(Order, id, session));
      await Promise.all(orders.map((order, index) => sendAdminDecisionPushes(order, "approve", index === 0)));
      return NextResponse.json({ success: true, approvedCount: orders.length });
    }

    const update =
      action === "approve"
        ? approvedOrderPayment
        : {
            paymentStatus: "rejected",
            orderStatus: "rejected",
            settlementStatus: "unsettled",
            customerNotificationRead: false,
          };

    const order = await Order.findOneAndUpdate(
      {
        _id: id,
        ...pendingOrderPayment,
      },
      { $set: update },
      { returnDocument: "after" }
    ).lean();

    if (!order) {
      const orderExists = await Order.exists({ _id: id });

      if (!orderExists) {
        return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });
      }

      return NextResponse.json(
        { success: false, message: "Order has already been processed" },
        { status: 409 }
      );
    }

    await sendAdminDecisionPushes(order, action);

    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    if (error.status === 404 || error.status === 409) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.status });
    }
    console.error("PATCH /api/admin/orders/[id] error:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
