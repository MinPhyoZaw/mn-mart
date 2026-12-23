import { NextResponse } from "next/server";
import connectDB from "../../../lib/mongodb";
import { requireAuth } from "../../../lib/routeAuth";
import Order from "../../../models/Order";
import { attachCheckoutGroups, checkoutOrderPagePipeline } from "../../../lib/checkoutOrderGroups";

export async function GET(req) {
  try {
    const auth = requireAuth(req, ["admin"]);

    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const filter = { serviceType: { $ne: "transportation" } };
    const groups = await Order.aggregate(checkoutOrderPagePipeline(filter, 1, 50, false));
    const orders = await Order.find({
      ...filter,
      _id: { $in: groups.flatMap((group) => group.orderIds) },
    })
      .select(
        [
          "_id",
          "orderId",
          "serviceType",
          "orderStatus",
          "vendorStatus",
          "paymentStatus",
          "settlementStatus",
          "paymentProvider",

          "customerName",
          "customerPhone",
          "customerAddress",
          "ward",

          "vendorId",
          "shopId",

          "items",
          "totalAmount",
          "receiptImage",

          "bookingDetails",
          "transportationDetails",

          "createdAt",
          "updatedAt",
        ].join(" ")
      )
      .populate("vendorId", "vendorName")
      .populate("shopId", "name")
      .lean();

    return NextResponse.json({
      success: true,
      data: attachCheckoutGroups(groups, orders),
    });
  } catch (error) {
    console.error(
      "GET /api/admin/orders error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Server error",
      },
      {
        status: 500,
      }
    );
  }
}
