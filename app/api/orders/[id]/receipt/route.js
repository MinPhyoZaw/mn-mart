import { readFile } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import connectDB from "../../../../lib/mongodb";
import { requireAuth } from "../../../../lib/routeAuth";
import { checkoutKey, checkoutOrderFilter } from "../../../../lib/checkoutOrderGroups";
import { canViewOrderReceipt, renderOrderReceipt } from "../../../../lib/orderReceipt";
import { renderOrderReceiptPdf } from "../../../../lib/orderReceiptPdf";
import Order from "../../../../models/Order";
import Shop from "../../../../models/Shop";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(req, { params }) {
  const auth = requireAuth(req, ["customer", "admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return Response.json({ message: "Receipt not found." }, { status: 404, headers: privateHeaders });
  }

  try {
    await connectDB();
    const scope = auth.user.role === "customer" ? { customerId: auth.user.userId } : {};
    const anchor = await Order.findOne({ ...scope, _id: id, serviceType: "shopping" })
      .select("shopId serviceType customerId idempotencyKey").lean();
    if (!anchor) return Response.json({ message: "Receipt not found." }, { status: 404, headers: privateHeaders });

    const key = anchor.customerId && checkoutKey(anchor);
    const filter = key ? checkoutOrderFilter(anchor, key) : { ...scope, _id: anchor._id };
    const candidates = await Order.find(filter)
      .select("orderId shopId serviceType orderStatus paymentStatus paymentProvider receiptImage items totalAmount createdAt idempotencyKey")
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const orders = key ? candidates.filter((order) => checkoutKey(order) === key) : candidates;

    const first = orders[0];
    if (!canViewOrderReceipt(orders) || (orders.length > 1 && (!first.receiptImage || orders.some((order) =>
      order.receiptImage !== first.receiptImage || order.paymentProvider !== first.paymentProvider
    )))) {
      return Response.json({ message: "The receipt is available after checkout payment is approved." }, { status: 409, headers: privateHeaders });
    }

    const download = new URL(req.url).searchParams.get("download") === "1";
    const filename = String(first.orderId || first._id).replace(/[^a-zA-Z0-9_-]/g, "-");
    const icon = await readFile(path.join(process.cwd(), "public", "icons", "icon-192.png"));
    const shops = await Shop.find({ _id: { $in: orders.map((order) => order.shopId) } }).select("name").lean();
    const shopNames = new Map(shops.map((shop) => [String(shop._id), shop.name]));
    const receiptOrders = orders.map((order) => ({ ...order, shopName: shopNames.get(String(order.shopId)) }));
    if (download) {
      const myanmarFont = await readFile(path.join(process.cwd(), "app", "lib", "receipt-fonts", "NotoSansMyanmar-Regular.ttf"));
      const pdf = await renderOrderReceiptPdf({ orders: receiptOrders, logo: icon, myanmarFont });
      return new Response(new Uint8Array(pdf), { headers: {
        ...privateHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Manaw-Mart-${filename}.pdf"`,
        "X-Content-Type-Options": "nosniff",
      } });
    }

    const html = renderOrderReceipt({
      orders: receiptOrders,
      logo: `data:image/png;base64,${icon.toString("base64")}`,
      downloadUrl: `/api/orders/${id}/receipt?download=1`,
      backUrl: auth.user.role === "admin" ? "/admindashboard" : "/orders",
    });

    return new Response(html, { headers: {
      ...privateHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    } });
  } catch (error) {
    console.error("Unable to generate order receipt:", error?.message);
    return Response.json({ message: "Unable to load receipt. Try again." }, { status: 500, headers: privateHeaders });
  }
}
