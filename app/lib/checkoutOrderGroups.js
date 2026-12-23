// Checkout writes one order per shop with an idempotency key of
// checkoutKey:shopId. Validate the suffix before grouping legacy records.
export function checkoutOrderPagePipeline(filter, page, limit, includeTotal) {
  const keyParts = {
    $regexFind: {
      input: { $ifNull: ["$idempotencyKey", ""] },
      regex: "^(.+):([a-f0-9]{24})$",
    },
  };

  const groupPage = [
    { $sort: { createdAt: -1, reference: -1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
  ];

  return [
    { $match: filter },
    { $sort: { createdAt: 1, _id: 1 } },
    { $project: {
      createdAt: 1,
      orderId: 1,
      group: {
        $let: {
          vars: { parts: keyParts },
          in: {
            $cond: [
              { $and: [
                { $eq: ["$serviceType", "shopping"] },
                { $ne: [{ $ifNull: ["$customerId", null] }, null] },
                { $ne: ["$$parts", null] },
                { $eq: [{ $arrayElemAt: ["$$parts.captures", 1] }, { $toString: "$shopId" }] },
              ] },
              { customer: "$customerId", checkout: { $arrayElemAt: ["$$parts.captures", 0] } },
              { order: "$_id" },
            ],
          },
        },
      },
    } },
    { $group: {
      _id: "$group",
      orderIds: { $push: "$_id" },
      reference: { $first: "$_id" },
      orderNumber: { $first: "$orderId" },
      createdAt: { $first: "$createdAt" },
    } },
    { $project: { _id: 0, orderIds: 1, reference: 1, orderNumber: 1, createdAt: 1 } },
    ...(includeTotal ? [{ $facet: { groups: groupPage, count: [{ $count: "total" }] } }] : groupPage),
  ];
}

export function attachCheckoutGroups(groups, orders) {
  const byId = new Map(orders.map((order) => [String(order._id), order]));
  return groups.flatMap((group) => group.orderIds.flatMap((id) => {
    const order = byId.get(String(id));
    if (!order) return [];
    return [group.orderIds.length > 1 ? {
      ...order,
      checkoutGroup: { id: String(group.reference), orderNumber: group.orderNumber, createdAt: group.createdAt },
    } : order];
  }));
}

export function groupCheckoutOrders(orders) {
  const groups = new Map();
  for (const order of orders) {
    const checkout = order.checkoutGroup;
    const id = checkout?.id ?? String(order._id);
    if (!groups.has(id)) {
      groups.set(id, {
        id,
        orderNumber: checkout?.orderNumber ?? order.hotelReference ?? order.orderId,
        createdAt: checkout?.createdAt ?? order.createdAt,
        orders: [],
        totalAmount: 0,
      });
    }
    const group = groups.get(id);
    group.orders.push(order);
    group.totalAmount += Number(order.totalAmount) || 0;
  }
  return [...groups.values()];
}

export function checkoutKey(order) {
  const match = /^(.+):([a-f0-9]{24})$/.exec(order.idempotencyKey || "");
  return match?.[2] === String(order.shopId?._id ?? order.shopId) ? match[1] : null;
}

export function checkoutOrderFilter(anchor, key) {
  const prefix = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    customerId: anchor.customerId,
    serviceType: "shopping",
    idempotencyKey: { $regex: `^${prefix}:[a-f0-9]{24}$` },
  };
}
