import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import mongoose from "mongoose";
import * as checkoutGroups from "../../app/lib/checkoutOrderGroups.js";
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
  for (const text of ["Manaw Mart", "ORD-1", "Shop A", "Shop B", "28,000 MMK", "KBZPay", "Back to orders", "Fried rice &lt;script&gt;"]) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(html.indexOf("Payment method") < html.indexOf('class="paid"'));
  assert.ok(!html.includes("private-upload.jpg"));
  assert.ok(!html.includes("Another checkout"));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("customer and admin can view the receipt without a download link", async () => {
  for (const access of [{}, { role: "admin", userId: "staff" }]) {
    const response = await fixture(access)(orderA);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(response.headers.get("content-disposition"), null);
    assert.doesNotMatch(await response.text(), /[?]download=|Save receipt image|Download receipt PDF/i);
  }
});

test("receipts are unavailable to other customers, vendors, and partially approved checkouts", async () => {
  assert.equal((await fixture({ userId: "someone-else" })(orderA)).status, 404);
  assert.equal((await fixture({ role: "vendor" })(orderA)).status, 403);
  assert.equal((await fixture({ secondStatus: "pending" })(orderA)).status, 409);
});

test("old receipt download URLs are unavailable to customers and admins", async () => {
  for (const role of ["customer", "admin"]) {
    for (const format of ["1", "png"]) {
      const response = await fixture({ role })(orderA, `?download=${format}`);
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("content-disposition"), null);
    }
  }
});
