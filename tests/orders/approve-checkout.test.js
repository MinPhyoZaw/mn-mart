import assert from "node:assert/strict";
import test from "node:test";
import { approveCheckoutOrders, approvedOrderPayment, pendingOrderPayment } from "../../app/lib/approveCheckoutOrders.js";

const firstShop = "a".repeat(24);
const secondShop = "b".repeat(24);
const key = "checkout.with+literal";
const makeOrder = (_id, shopId, overrides = {}) => ({
  _id, shopId, customerId: "customer", serviceType: "shopping",
  idempotencyKey: `${key}:${shopId}`,
  receiptImage: "/receipt.jpg", paymentProvider: "kpay",
  ...pendingOrderPayment, ...overrides,
});

function fixture(orders, { shortWrite = false } = {}) {
  const session = {};
  const writes = [];
  const asQuery = (value) => ({
    session(value) { assert.equal(value, session); return this; },
    async lean() { return value; },
  });
  const model = {
    findById(id) { return asQuery(orders.find((order) => order._id === id)); },
    find(filter) {
      return asQuery(orders.filter((order) =>
        order.customerId === filter.customerId &&
        order.serviceType === filter.serviceType &&
        new RegExp(filter.idempotencyKey.$regex).test(order.idempotencyKey)
      ));
    },
    async updateMany(filter, update, options) {
      writes.push({ filter, update, options });
      assert.equal(options.session, session);
      if (shortWrite) return { modifiedCount: 0 };
      for (const order of orders) {
        if (filter._id.$in.includes(order._id)) Object.assign(order, update.$set);
      }
      return { modifiedCount: filter._id.$in.length };
    },
  };
  return { approve: () => approveCheckoutOrders(model, "shop-a", session), writes };
}

test("approves all pending shops for the exact checkout and retries without another write", async () => {
  const orders = [
    makeOrder("shop-a", firstShop),
    makeOrder("shop-b", secondShop),
    makeOrder("later", firstShop, { idempotencyKey: `later:${firstShop}` }),
    makeOrder("other-customer", secondShop, { customerId: "other" }),
    makeOrder("similar-key", firstShop, { idempotencyKey: `checkoutXwithhliteral:${firstShop}` }),
  ];
  const { approve, writes } = fixture(orders);
  assert.deepEqual((await approve()).map((order) => order._id), ["shop-a", "shop-b"]);
  assert.deepEqual(writes[0].filter, { _id: { $in: ["shop-a", "shop-b"] }, ...pendingOrderPayment });
  assert.deepEqual(writes[0].update, { $set: approvedOrderPayment });
  assert.deepEqual(orders.map((order) => order.paymentStatus), ["paid", "paid", "pending", "pending", "pending"]);
  assert.deepEqual(await approve(), []);
  assert.equal(writes.length, 1);
});

test("leaves a previously approved shop intact and approves only the pending shop", async () => {
  const first = makeOrder("shop-a", firstShop, { orderStatus: "confirmed", paymentStatus: "paid", settlementStatus: "settled" });
  const { approve, writes } = fixture([first, makeOrder("shop-b", secondShop)]);
  assert.deepEqual((await approve()).map((order) => order._id), ["shop-b"]);
  assert.deepEqual(writes[0].filter._id.$in, ["shop-b"]);
  assert.equal(first.settlementStatus, "settled");
});

test("refuses mixed receipts or a previously rejected shop before writing", async () => {
  for (const overrides of [{ receiptImage: "/different.jpg" }, { orderStatus: "rejected" }, { paymentProvider: "different" }]) {
    const { approve, writes } = fixture([makeOrder("shop-a", firstShop), makeOrder("shop-b", secondShop, overrides)]);
    await assert.rejects(approve, { status: 409 });
    assert.equal(writes.length, 0);
  }
});

test("throws on a short write so the enclosing transaction can roll back", async () => {
  const { approve } = fixture([makeOrder("shop-a", firstShop), makeOrder("shop-b", secondShop)], { shortWrite: true });
  await assert.rejects(approve, { status: 409 });
});
