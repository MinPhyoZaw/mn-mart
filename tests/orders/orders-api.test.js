import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { customerOrderQuery } from '../../app/lib/delivery.js';

// Run the real route with deterministic database/auth dependencies.
const source = readFileSync(new URL('../../app/api/orders/route.js', import.meta.url), 'utf8');
function route({ authorized = true, rows = [], rooms = [], deliveries = [] } = {}) {
  const calls = {};
  const query = (value) => ({ select(fields) { calls.fields ??= []; calls.fields.push(fields); return this; }, sort() { return this; }, skip(value) { calls.skip = value; return this; }, limit(value) { calls.limit = value; return this; }, async lean() { return value; } });
  const modules = {
    next: null,
    'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } },
    '../../lib/mongodb': { default: async () => { calls.connected = true; } },
    '../../lib/routeAuth': { requireAuth: (_req, roles) => { calls.roles = roles; return authorized ? { ok: true, user: { userId: 'customer-a' } } : { ok: false, response: { status: 401 } }; } },
    '../../lib/delivery': { customerOrderQuery },
    '../../models/Item': { default: { find: (filter) => { calls.roomFilter = filter; return query(rooms); } } },
    '../../models/Order': { default: { find: (filter) => { calls.owner = filter; return query(rows); }, countDocuments: async (filter) => { calls.countOwner = filter; return rows.length; } } },
    '../../models/Delivery': { default: { find: (filter) => { calls.deliveries = filter; return query(deliveries); } } },
    '../../models/Shop': { default: { find: (filter) => { calls.shops = filter; return query([{ _id: 'shop-a', name: 'မြစ်ကြီးနားဆိုင်', phone: '099999999' }]); } } },
  };
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  new Function('require', 'exports', output)((name) => { assert.ok(modules[name], `Unexpected dependency ${name}`); return modules[name]; }, exports);
  return { GET: exports.GET, calls };
}
test('customer history remains owner-scoped and adds only the available shop name without creating Delivery records', async () => {
  const { GET, calls } = route({ rows: [{ _id: 'order-a', orderId: 'ORD-A', shopId: 'shop-a', serviceType: 'shopping', customerName: 'Shopping customer', orderStatus: 'confirmed' }, { _id: 'order-b', serviceType: 'hotel' }] });
  const response = await GET({ url: 'http://test/api/orders?page=2&limit=10&customerId=customer-b' });
  assert.equal(response.status, 200);
  assert.deepEqual(calls.roles, ['customer']);
  assert.deepEqual(calls.owner, { customerId: 'customer-a' });
  assert.deepEqual(calls.countOwner, calls.owner);
  assert.deepEqual(calls.deliveries, { orderId: { $in: ['order-a', 'order-b'] } });
  assert.deepEqual(calls.shops, { _id: { $in: ['shop-a'] } });
  assert.equal(calls.skip, 10);
  assert.equal(calls.limit, 10);
  assert.equal(response.body.data[0].shopName, 'မြစ်ကြီးနားဆိုင်');
  assert.equal(response.body.data[1].shopName, null);
  assert.ok(response.body.data.every((order) => order.delivery === null));
  assert.equal(response.body.data[0].shopId, undefined);
  assert.equal(response.body.data[0].customerName, undefined);
});
test('unauthenticated customer history returns before accessing the database', async () => {
  const { GET, calls } = route({ authorized: false });
  assert.equal((await GET({ url: 'http://test/api/orders' })).status, 401);
  assert.equal(calls.connected, undefined);
  assert.equal(calls.owner, undefined);
});

test('hotel receipts expose the booked customer name, hotel phone, and room type', async () => {
  const { GET, calls } = route({ rows: [
    { _id: 'order-a', shopId: 'shop-a', serviceType: 'hotel', hotelReference: 'MH-0001', customerName: 'Hotel Guest', items: [{ itemId: 'room-a', name: 'Room 101' }], bookingDetails: { roomType: 'Single Room' } },
    { _id: 'order-b', shopId: 'shop-a', serviceType: 'hotel', items: [{ itemId: 'room-b', name: 'Room 102' }] },
  ], rooms: [{ _id: 'room-a', roomType: 'Renamed Double' }, { _id: 'room-b', roomType: 'Twin Room' }] });
  const response = await GET({ url: 'http://test/api/orders' });
  assert.equal(response.status, 200);
  assert.deepEqual(calls.roomFilter, { _id: { $in: ['room-a', 'room-b'] } });
  assert.equal(response.body.data[0].hotelRoomType, 'Single Room');
  assert.equal(response.body.data[1].hotelRoomType, 'Twin Room');
  assert.equal(response.body.data[0].hotelPhone, '099999999');
  assert.equal(response.body.data[0].hotelReference, 'MH-0001');
  assert.equal(response.body.data[0].customerName, 'Hotel Guest');
  assert.equal(response.body.data[1].customerName, null);
});

test('completed orders use the recorded delivery time and support older delivery events', async () => {
  const deliveredAt = '2026-12-23T05:30:00.000Z';
  const olderEvent = { status: 'delivered', at: '2026-12-22T05:30:00.000Z' };
  const deliveries = [
    { orderId: 'current', status: 'delivered', deliveredAt, events: [olderEvent] },
    { orderId: 'legacy', status: 'delivered', events: [olderEvent] },
    { orderId: 'no-time', status: 'delivered', updatedAt: deliveredAt },
    { orderId: 'in-progress', status: 'out_for_delivery', events: [olderEvent] },
  ];
  const rows = deliveries.map(({ orderId }) => ({ _id: orderId, serviceType: 'shopping' }));
  const { GET, calls } = route({ rows, deliveries });
  const response = await GET({ url: 'http://test/api/orders' });
  assert.equal(response.status, 200);
  assert.ok(calls.fields.some((fields) => fields.split(' ').includes('deliveredAt')));
  assert.deepEqual(response.body.data.map(({ delivery }) => delivery.deliveredAt), [
    deliveredAt, olderEvent.at, null, null,
  ]);
});
