import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "../../lib/mongodb";
import { requireAuth } from "../../lib/routeAuth";
import Vendor from "../../models/Vendor";
import Shop from "../../models/Shop";
import Item from "../../models/Item";
import Order from "../../models/Order";
import User from "../../models/User";
import { sendPushToUser } from "../../lib/pushNotifications";
import { getShoppingCommissionRate } from "../../lib/shoppingCommission";
import { getWholesalePrice, normalizeWholesaleTiers } from "../../lib/pricing";
import { WARDS } from "../../lib/wards";
import { checkoutDropoffFields, validateCustomerCoordinates, validateDeliveryInstructions } from "../../lib/delivery";

import { checkWelcomeDiscount, saveWelcomeDiscountOrders, WELCOME_DISCOUNT, welcomeError } from "../../lib/welcomeDiscount";

const DEFAULT_COMMISSION_RATE = 1.5;

const makeOrderId = () => `ORD-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const isIdempotencyDuplicate = (error) =>
  error?.code === 11000 && error?.keyPattern?.idempotencyKey;

async function sendSubmittedOrderPushes({ order, vendorUserId, adminUserIds }) {
  const push = {
    type: "shopping-order-submitted",
    eventId: `shopping-order-submitted:${order._id}`,
    orderId: order.orderId,
  };

  try {
    await Promise.all([
      ...adminUserIds.map((userId) =>
        sendPushToUser({
          userId,
          title: "New Order Submitted",
          body: "A new shopping order is waiting for payment verification.",
          url: "/admindashboard",
          ...push,
        })
      ),
      ...(vendorUserId
        ? [
            sendPushToUser({
              userId: vendorUserId,
              title: "New Order Received",
              body: "You have a new order waiting for admin confirmation.",
              url: "/vendordashboard",
              ...push,
            }),
          ]
        : []),
    ]);
  } catch (error) {
    // Push is best-effort and must never roll back a successfully persisted order.
    console.error("Checkout order push delivery failed:", order.orderId, error?.message);
  }
}

export async function POST(req) {
  try {
    const auth = requireAuth(req, ["customer", "vendor", "admin"]);
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const { cartItems, customerName, customerPhone, customerAddress, ward, paymentProvider, receiptImage, checkoutKey, welcomeCode, welcomeTotal } = body;
    const coordinateResult = validateCustomerCoordinates(body.customerCoordinates);
    const instructionsResult = validateDeliveryInstructions(body.deliveryInstructions);
    if (!coordinateResult.valid) return NextResponse.json({ success: false, message: "Delivery coordinates must include valid numeric latitude and longitude only." }, { status: 400 });
    if (!instructionsResult.valid) return NextResponse.json({ success: false, message: "Delivery instructions must be plain text of at most 300 characters." }, { status: 400 });

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return NextResponse.json({ success: false, message: "Cart is empty." }, { status: 400 });
    }

    if (!customerName || !customerPhone || !customerAddress || !paymentProvider || !receiptImage) {
      return NextResponse.json({ success: false, message: "Missing required checkout fields." }, { status: 400 });
    }

    if (typeof ward !== "string" || !WARDS.includes(ward.trim())) {
      return NextResponse.json(
        { success: false, message: "Please select a valid ward." },
        { status: 400 }
      );
    }

    const selectedWard = ward.trim();
    const dropoffFields = checkoutDropoffFields(coordinateResult.coordinates, instructionsResult.value);

    if (typeof checkoutKey !== "string" || checkoutKey.length < 16 || checkoutKey.length > 200) {
      return NextResponse.json({ success: false, message: "A valid checkout key is required." }, { status: 400 });
    }

    await connectDB();

    const itemIds = cartItems.map((item) => item?._id);
    if (
      itemIds.some(
        (itemId) =>
          !mongoose.Types.ObjectId.isValid(itemId)
      ) ||
      new Set(itemIds.map(String)).size !== itemIds.length
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid cart data. Please re-add items." },
        { status: 400 }
      );
    }

    const items = await Item.find({
      _id: { $in: itemIds },
      type: "product",
    })
      .select("_id shopId name image price wholesaleTiers isAvailable")
      .lean();

    const itemMap = new Map(items.map((item) => [String(item._id), item]));
    if (itemMap.size !== itemIds.length) {
      return NextResponse.json(
        { success: false, message: "One or more items no longer exist." },
        { status: 404 }
      );
    }

    const shopIds = [...new Set(items.map((item) => String(item.shopId)))];
    const shops = await Shop.find({ _id: { $in: shopIds } })
      .select("_id name category vendorId")
      .lean();
    const shopMap = new Map(shops.map((shop) => [String(shop._id), shop]));

    const vendorIds = [...new Set(shops.map((shop) => String(shop.vendorId)))];
    const vendors = await Vendor.find({ _id: { $in: vendorIds } })
      .select("_id vendorName userId")
      .lean();
    const vendorMap = new Map(vendors.map((vendor) => [String(vendor._id), vendor]));

    const ordersByShop = new Map();
    for (const cartItem of cartItems) {
      const item = itemMap.get(String(cartItem._id));
      const quantity = Number(cartItem.quantity);

      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
        return NextResponse.json(
          { success: false, message: "Quantity must be a whole number between 1 and 1000." },
          { status: 400 }
        );
      }

      if (!item || item.isAvailable === false) {
        return NextResponse.json(
          { success: false, message: "One or more items are unavailable." },
          { status: 409 }
        );
      }

      const shop = shopMap.get(String(item.shopId));
      const vendor = shop ? vendorMap.get(String(shop.vendorId)) : null;
      if (!shop || shop.category !== "shopping" || !vendor) {
        return NextResponse.json(
          { success: false, message: "Invalid shop or vendor for one of the items." },
          { status: 404 }
        );
      }

      const key = String(shop._id);
      if (!ordersByShop.has(key)) {
        ordersByShop.set(key, { shop, vendor, items: [] });
      }

      const wholesaleTiers = normalizeWholesaleTiers(item.wholesaleTiers);
      const unitPrice = getWholesalePrice(item, quantity);
      const selectedTier = wholesaleTiers
        .filter((tier) => quantity >= tier.minQty)
        .at(-1) || null;

      ordersByShop.get(key).items.push({
        itemId: item._id,
        name: item.name,
        image: item.image || null,
        price: unitPrice,
        quantity,
        lineTotal: unitPrice * quantity,
        selectedWholesaleTier: selectedTier,
      });
    }

    const createdOrders = [];
    const ordersNeedingPush = [];
    const shoppingCommissionRate = await getShoppingCommissionRate();

    const subtotal = [...ordersByShop.values()].flatMap(({ items }) => items)
      .reduce((sum, item) => sum + item.lineTotal, 0);

    const checkoutSignature = JSON.stringify({
      items: cartItems.map(({ _id, quantity }) => [String(_id), Number(quantity)]).sort(),
      paymentProvider, receiptImage, welcomeTotal,
    });

    async function persistCheckout(session) {
      createdOrders.length = 0;
      ordersNeedingPush.length = 0;
      const orderIds = [];
      let remainingDiscount = 0;
      let claimId;

      if (session) {
        claimId = await checkWelcomeDiscount({ userId: auth.user.userId, code: welcomeCode, subtotal, checkoutKey, checkoutSignature, session });
        if (welcomeTotal !== subtotal - WELCOME_DISCOUNT) {
          throw welcomeError("Your checkout total changed. Go back to your cart and apply the code again before paying.");
        }
        remainingDiscount = WELCOME_DISCOUNT;
      }

      for (const { shop, vendor, items: normalizedItems } of ordersByShop.values()) {

        const productSubtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
        const welcomeDiscount = Math.min(productSubtotal, remainingDiscount);
        remainingDiscount -= welcomeDiscount;
        const totalAmount = productSubtotal - welcomeDiscount;
        const commissionRate = shop.category === "shopping" ? shoppingCommissionRate : DEFAULT_COMMISSION_RATE;
        const commissionAmount = Number(((productSubtotal * commissionRate) / 100).toFixed(2));
        const vendorEarning = Number((productSubtotal - commissionAmount).toFixed(2));
        const idempotencyKey = `${checkoutKey}:${shop._id}`;

        let order;
        let wasCreated = false;
        if (session) order = await Order.findOne({ idempotencyKey, customerId: auth.user.userId }).session(session).lean();
        try {
          if (!order) {
            const orderData = {
              orderId: makeOrderId(),
              idempotencyKey,
              vendorId: vendor._id,
              shopId: shop._id,
              customerId: auth.user.userId,
              customerName,
              customerPhone,
              customerAddress,
              ...dropoffFields,
              ward: selectedWard,
              serviceType: shop.category,
              items: normalizedItems,
              receiptImage,
              paymentProvider,
              totalAmount,
              ...(welcomeDiscount > 0 && { welcomeDiscount }),
              commissionRate,
              commissionAmount,
              vendorEarning,
            };
            order = session
              ? (await Order.create([orderData], { session }))[0]
              : await Order.create(orderData);
            wasCreated = true;
          }
        } catch (error) {
          if (session || !isIdempotencyDuplicate(error)) throw error;
          order = await Order.findOne({
            idempotencyKey,
            customerId: auth.user.userId,
          }).lean();
          if (!order) throw error;
        }

        orderIds.push(order._id);
        createdOrders.push({
          orderId: order.orderId,
          shopName: shop.name,
          vendorName: vendor.vendorName,
          totalAmount: order.totalAmount,
          commissionAmount: order.commissionAmount,
        });

        if (wasCreated) {
          ordersNeedingPush.push({ order, vendorUserId: vendor.userId });
        }
      }

      if (claimId) await saveWelcomeDiscountOrders(claimId, orderIds, session);
    }

    if (welcomeCode != null) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(() => persistCheckout(session));
      } catch (error) {
        if (error?.code === 11000) throw welcomeError("This welcome offer is already in use. Review your cart and orders.");
        throw error;
      } finally {
        await session.endSession();
      }
    } else {
      await persistCheckout();
    }

    if (ordersNeedingPush.length > 0) {
      try {
        const adminUserIds = await User.find({ role: "admin" }).distinct("_id");
        await Promise.all(
          ordersNeedingPush.map(({ order, vendorUserId }) =>
            sendSubmittedOrderPushes({ order, vendorUserId, adminUserIds })
          )
        );
      } catch (error) {
        console.error("Checkout push recipient lookup failed:", error?.message);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Checkout submitted successfully.",
        data: {
          orders: createdOrders,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.welcomeStatus) {
      return NextResponse.json({ success: false, message: error.message }, { status: error.welcomeStatus });
    }
    console.error("POST /api/checkout error:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
