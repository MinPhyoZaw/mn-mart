import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "../../../lib/mongodb";
import { requireAuth } from "../../../lib/routeAuth";
import Item from "../../../models/Item";
import { getWholesalePrice } from "../../../lib/pricing";
import { checkWelcomeDiscount, WELCOME_DISCOUNT } from "../../../lib/welcomeDiscount";

export async function POST(req) {
  const auth = requireAuth(req, ["customer"]);
  if (!auth.ok) return auth.response;
  try {
    const { cartItems, code } = await req.json();
    if (!Array.isArray(cartItems) || !cartItems.length || cartItems.some((item) =>
      !mongoose.Types.ObjectId.isValid(item?._id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000
    )) return NextResponse.json({ message: "Check the items in your cart and try again." }, { status: 400 });
    const quantities = new Map(cartItems.map((item) => [String(item._id), item.quantity]));
    if (quantities.size !== cartItems.length) return NextResponse.json({ message: "Check the items in your cart and try again." }, { status: 400 });

    await connectDB();
    const items = await Item.find({ _id: { $in: [...quantities.keys()] }, type: "product", isAvailable: { $ne: false } })
      .select("price wholesaleTiers").lean();
    if (items.length !== quantities.size) return NextResponse.json({ message: "An item is no longer available. Update your cart." }, { status: 409 });
    const subtotal = items.reduce((sum, item) => {
      const quantity = quantities.get(String(item._id));
      return sum + getWholesalePrice(item, quantity) * quantity;
    }, 0);
    await checkWelcomeDiscount({ userId: auth.user.userId, code, subtotal });
    return NextResponse.json({ subtotal, discount: WELCOME_DISCOUNT, total: subtotal - WELCOME_DISCOUNT });
  } catch (error) {
    return NextResponse.json(
      { message: error.welcomeStatus ? error.message : "Could not check the redeem code. Try again." },
      { status: error.welcomeStatus || 500 },
    );
  }
}
