import { NextResponse } from "next/server";
import connectDB from "../../lib/mongodb";
import { requireAuth } from "../../lib/routeAuth";
import Order from "../../models/Order";
import Delivery from "../../models/Delivery";
import Shop from "../../models/Shop";
import { customerOrderQuery } from "../../lib/delivery";

import mongoose from "mongoose";
import { attachCheckoutGroups, checkoutOrderPagePipeline } from "../../lib/checkoutOrderGroups";
import Item from "../../models/Item";

export async function GET(req) {
  try {
    const auth = requireAuth(req, ["customer"]);
    if (!auth.ok) return auth.response;
    await connectDB();
    const params = new URL(req.url).searchParams;
    const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(params.get("limit") || "20", 10) || 20));
    const ownerQuery = customerOrderQuery(auth.user.userId);
    const fields = "_id orderId hotelReference serviceType orderStatus vendorStatus paymentStatus totalAmount createdAt items shopId bookingDetails customerName";
    let orders;
    let total;
    if (params.get("groupByCheckout") === "1") {
      // Mongoose does not cast aggregation match stages.
      const aggregateOwner = { ...ownerQuery, customerId: new mongoose.Types.ObjectId(auth.user.userId) };
      const [result] = await Order.aggregate(checkoutOrderPagePipeline(aggregateOwner, page, limit, true));
      const groups = result?.groups ?? [];
      total = result?.count[0]?.total ?? 0;
      const ids = groups.flatMap((group) => group.orderIds);
      const rows = await Order.find({ ...ownerQuery, _id: { $in: ids } }).select(fields).lean();
      orders = attachCheckoutGroups(groups, rows);
    } else {
      [orders, total] = await Promise.all([
        Order.find(ownerQuery).select(fields).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Order.countDocuments(ownerQuery),
      ]);
    }
    const deliveries = await Delivery.find({ orderId: { $in: orders.map((order) => order._id) } }).select("orderId status updatedAt deliveredAt events").lean();
    const deliveryMap = new Map(deliveries.map((delivery) => [String(delivery.orderId), delivery]));
    // Fetch only names for shops belonging to the already owner-scoped page.
    const shops = await Shop.find({ _id: { $in: orders.map((order) => order.shopId).filter(Boolean) } }).select("name phone").lean();
    const shopNames = new Map(shops.map((shop) => [String(shop._id), shop.name]));
    const hotelRoomIds = orders.filter((order) => order.serviceType === "hotel")
      .flatMap((order) => (order.items || []).map((item) => item.itemId)).filter(Boolean);
    const rooms = hotelRoomIds.length ? await Item.find({ _id: { $in: hotelRoomIds } }).select("roomType").lean() : [];
    const roomTypes = new Map(rooms.map((room) => [String(room._id), room.roomType]));
    const hotelPhones = new Map(shops.map((shop) => [String(shop._id), shop.phone]));
    const data = orders.map((order) => {
      const delivery = deliveryMap.get(String(order._id));
      const { shopId, customerName, ...fields } = order;
      return {
        ...fields,
        shopName: shopNames.get(String(shopId)) || null,
        ...(order.serviceType === "hotel" ? {
          customerName: customerName || null,
          hotelPhone: hotelPhones.get(String(shopId)) || null,
          hotelRoomType: order.bookingDetails?.roomType || roomTypes.get(String(order.items?.[0]?.itemId)) || order.items?.[0]?.name || null,
        } : {}),
        delivery: order.serviceType === "shopping" && delivery
          ? {
              status: delivery.status,
              updatedAt: delivery.updatedAt,
              deliveredAt: delivery.status === "delivered"
                ? delivery.deliveredAt ?? delivery.events?.find((event) => event.status === "delivered")?.at ?? null
                : null,
            }
          : null,
      };
    });
    return NextResponse.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total } });
  } catch (error) {
    console.error("GET /api/orders error:", error?.message);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Unable to load orders." } }, { status: 500 });
  }
}
