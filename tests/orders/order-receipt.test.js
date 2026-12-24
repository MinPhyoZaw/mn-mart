import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import mongoose from "mongoose";
import sharp from "sharp";
import * as receiptImage from "../../app/lib/orderReceiptImage.js";
import * as checkoutGroups from "../../app/lib/checkoutOrderGroups.js";
import * as receiptPdf from "../../app/lib/orderReceiptPdf.js";
import * as receipt from "../../app/lib/orderReceipt.js";

const orderA = "1".repeat(24);
const orderB = "2".repeat(24);
const shopA = "a".repeat(24);
const shopB = "b".repeat(24);
const source = readFileSync(new URL("../../app/api/orders/[id]/receipt/route.js", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;

function fixture({ role = "customer", userId = "owner", secondStatus = "confirmed" } = {}) {
  const makeOrder = (_id, shopId, totalAmount, name) => ({
    _id, shopId, customerId: "owner", serviceType: "shopping", orderId: `ORD-${_id[0]}`,
    idempotencyKey: `checkout-1:${shopId}`, orderStatus: "confirmed", paymentStatus: "paid",
    paymentProvider: "kbzpay_2", receiptImage: "private-upload.jpg", totalAmount,
    items: [{ name, quantity: 1, lineTotal: totalAmount }], createdAt: new Date("2026-12-23T10:00:00Z"),
  });
  const rows = [
    makeOrder(orderA, shopA, 16_000, "Fried rice <script>"),
    { ...makeOrder(orderB, shopB, 12_000, "Chicken curry"), orderStatus: secondStatus },
    { ...makeOrder("3".repeat(24), shopA, 99_000, "Another checkout"), idempotencyKey: `checkout-2:${shopA}` },
  ];
  const query = (value) => ({ select() { return this; }, sort() { return this; }, async lean() { return value; } });
  const mods = {
    "node:fs/promises": { readFile },
    "node:path": { default: { join: (...segments) => segments.join("/") } },
    mongoose: { default: mongoose },
    "../../../../lib/mongodb": { default: async () => {} },
    "../../../../lib/routeAuth": { requireAuth: (_req, allowed) => allowed.includes(role)
      ? { ok: true, user: { role, userId } }
      : { ok: false, response: new Response(null, { status: 403 }) } },
    "../../../../lib/checkoutOrderGroups": checkoutGroups,
    "../../../../lib/orderReceipt": receipt,
    "../../../../lib/orderReceiptPdf": receiptPdf,
    "../../../../lib/orderReceiptImage": receiptImage,
    "../../../../models/Shop": { default: { find: () => query([{ _id: shopA, name: "Shop A" }, { _id: shopB, name: "Shop B" }]) } },
    "../../../../models/Order": { default: {
      findOne: (filter) => query(rows.find((row) =>
        row._id === filter._id && (!filter.customerId || row.customerId === filter.customerId))),
      find: (filter) => query(rows.filter((row) => row.customerId === filter.customerId &&
        new RegExp(filter.idempotencyKey.$regex).test(row.idempotencyKey))),
    } },
  };
  const exports = {};
  new Function("require", "exports", compiled)((name) => mods[name], exports);
  return (id, download = "") => exports.GET({ url: `http://test/api/orders/${id}/receipt${download}` }, { params: Promise.resolve({ id }) });
}

test("a customer sees the approved checkout in one receipt with an exact combined total", async () => {
  const response = await fixture()(orderB);
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const text of ["Manaw Mart", "ORD-1", "Shop A", "Shop B", "28,000 MMK", "KBZPay", "?download=png", "Fried rice &lt;script&gt;"]) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(html.indexOf("Payment method") < html.indexOf('class="paid"'));
  assert.ok(!html.includes("private-upload.jpg"));
  assert.ok(!html.includes("Another checkout"));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("customer and admin can download the checkout as a PDF", async () => {
  for (const access of [{}, { role: "admin", userId: "staff" }]) {
    const response = await fixture(access)(orderA, "?download=1");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "application/pdf");
    assert.equal(response.headers.get("content-disposition"), 'attachment; filename="Manaw-Mart-ORD-1.pdf"');
    const pdf = Buffer.from(await response.arrayBuffer());
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.ok(pdf.toString("latin1").includes("%%EOF"));
  }
});

test("receipts are unavailable to other customers, vendors, and partially approved checkouts", async () => {
  assert.equal((await fixture({ userId: "someone-else" })(orderA)).status, 404);
  assert.equal((await fixture({ role: "vendor" })(orderA)).status, 403);
  assert.equal((await fixture({ secondStatus: "pending" })(orderA, "?download=1")).status, 409);
});

test("customer can save a gallery-compatible PNG while the admin viewer links to PDF", async () => {
  const response = await fixture()(orderA, "?download=png");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="Manaw-Mart-ORD-1.png"');
  const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.equal(metadata.format, "png");
  assert.ok(metadata.width > 700 && metadata.height > 1000);
  const adminView = await fixture({ role: "admin" })(orderA);
  assert.match(await adminView.text(), /\?download=1/);
  assert.equal((await fixture({ userId: "someone-else" })(orderA, "?download=png")).status, 404);
});
