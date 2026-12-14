import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { orderSoundKey, pushSoundKey } from "../../app/lib/notificationSound.js";

test("order polling and push use identical keys for the same event", () => {
  const order = { _id: "123", status: "confirmed", vendorStatus: "new" };
  assert.equal(orderSoundKey(order, "admin"), pushSoundKey("shopping-order-submitted:123"));
  assert.equal(orderSoundKey(order, "vendor"), pushSoundKey("shopping-order-confirmed:123"));
  assert.equal(orderSoundKey(order, "customer"), pushSoundKey("order-confirmed:123"));
  assert.equal(
    orderSoundKey({ ...order, vendorStatus: "accepted" }, "customer"),
    pushSoundKey("order-vendor-accepted:123"),
  );
});

async function notificationWithClients(clients) {
  const listeners = new Map();
  let shown;
  const self = {
    location: { origin: "https://example.test" },
    addEventListener: (type, listener) => listeners.set(type, listener),
    clients: { matchAll: async () => clients },
    registration: { showNotification: async (_title, options) => { shown = options; } },
  };
  runInNewContext(readFileSync(new URL("../../worker/index.js", import.meta.url), "utf8"), {
    self, MessageChannel, URL, setTimeout, clearTimeout,
  });
  let completion;
  listeners.get("push")({
    data: { json: () => ({ data: { title: "New order", body: "Review an order", eventId: "order-submitted:123", url: "/admindashboard" } }) },
    waitUntil: (promise) => { completion = promise; },
  });
  await completion;
  assert.equal(shown.tag, "order-submitted:123");
  assert.equal(shown.data.url, "/admindashboard");
  return shown.silent;
}

test("push suppresses system sound only when the foreground handles sound", async () => {
  for (const handled of [true, false]) {
    const client = {
      id: "first",
      focused: true,
      visibilityState: "visible",
      postMessage: (_message, [port]) => {
        port.postMessage(handled);
        port.close();
      },
    };
    assert.equal(await notificationWithClients([client]), handled);
  }
  assert.equal(await notificationWithClients([]), false);
});
