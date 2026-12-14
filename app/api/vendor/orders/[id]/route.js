import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "../../../../lib/mongodb";
import { requireVendorAuth } from "../../../../lib/routeAuth";
import Vendor from "../../../../models/Vendor";
import Order from "../../../../models/Order";
import { sendPushToUser } from "../../../../lib/pushNotifications";
import Shop from "../../../../models/Shop";

export async function PATCH(req, { params }) {
  try {
    const auth = await requireVendorAuth(req);
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const { action } = await req.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: "Invalid order ID" }, { status: 400 });
    }

    if (!["accepted", "rejected"].includes(action)) {
      return NextResponse.json({ success: false, message: "Invalid action" }, { status: 400 });
    }

    await connectDB();

    const vendor = await Vendor.findOne({ userId: auth.user.userId }).lean();
    if (!vendor) {
      return NextResponse.json({ success: false, message: "Vendor profile not found" }, { status: 404 });
    }

    const session = await mongoose.startSession();
    let order;

    try {
      await session.withTransaction(async () => {
        const existingOrder = await Order.findOne({
          _id: id,
          vendorId: vendor._id,
        })
          .session(session)
          .lean();

        if (!existingOrder) {
          throw Object.assign(new Error("Order not found"), {
            status: 404,
          });
        }

        if (existingOrder.orderStatus !== "confirmed") {
          throw Object.assign(
            new Error("You can only respond after admin approval."),
            { status: 400 }
          );
        }

        if (action === "accepted") {
          const claimedOrder = await Order.findOneAndUpdate(
            {
              _id: id,
              vendorId: vendor._id,
              orderStatus: "confirmed",
              vendorStatus: "new",
              settlementStatus: { $ne: "settled" },
            },
            {
              $set: {
                vendorStatus: "accepted",
                settlementStatus: "settled",
                customerNotificationRead: false,
              },
            },
            { new: true, session }
          ).lean();

          if (claimedOrder) {
            const approvedQty = (claimedOrder.items || []).reduce(
              (sum, item) => sum + (Number(item.quantity) || 0),
              0
            );

            const updatedShop = await Shop.findByIdAndUpdate(
              claimedOrder.shopId,
              {
                $inc: {
                  approvedOrderQty: approvedQty,
                  approvedIncome: Number(claimedOrder.vendorEarning) || 0,
                },
              },
              { new: true, session }
            ).lean();

            if (!updatedShop) {
              throw new Error("Shop not found while settling order.");
            }

            order = claimedOrder;
          } else {
            throw Object.assign(
              new Error("Order has already been processed"),
              { status: 409 }
            );
          }
        } else {
          order = await Order.findOneAndUpdate(
            {
              _id: id,
              vendorId: vendor._id,
              orderStatus: "confirmed",
              vendorStatus: "new",
            },
            {
              $set: {
                vendorStatus: "rejected",
                customerNotificationRead: false,
              },
            },
            { new: true, session }
          ).lean();

          if (!order) {
            throw Object.assign(
              new Error("Order has already been processed"),
              { status: 409 }
            );
          }
        }
      });
    } finally {
      await session.endSession();
    }

    if (!order) {
      return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });
    }

    if (order.customerId) {
      await sendPushToUser({
        userId: order.customerId,
        type: `order-vendor-${action}`,
        eventId: `order-vendor-${action}:${order._id}`,
        orderId: order.orderId,
        title: action === "accepted" ? "Order accepted" : "Order rejected",
        body: action === "accepted"
          ? "The vendor accepted your order."
          : "The vendor rejected your order.",
        url: "/orders",
      });
    }
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    if (error?.status) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    console.error("PATCH /api/vendor/orders/[id] error:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
