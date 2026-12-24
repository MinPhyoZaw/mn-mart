export function canViewOrderReceipt(orders) {
  return orders.length > 0 && orders.every((order) =>
    order.serviceType === "shopping" &&
    order.orderStatus === "confirmed" &&
    order.paymentStatus === "paid"
  );
}

const paymentNames = {
  kbzpay: "KBZPay", kbzpay_1: "KBZPay", kbzpay_2: "KBZPay",
  wave: "Wave Money", mmqr_1: "MMQR", mmqr_2: "MMQR",
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]
);

export const receiptMoney = (amount) => `${Number(amount).toLocaleString("en-US")} MMK`;

export const receiptPaymentName = (provider) => paymentNames[provider] || "Not available";
export const receiptTotal = (orders) => orders.reduce((sum, order) => sum + Number(order.totalAmount), 0);
export const receiptPlacedAt = (timestamp) => timestamp
  ? new Date(timestamp).toLocaleString("en-GB", { timeZone: "Asia/Yangon" })
  : "";

export function renderOrderReceipt({ orders, logo, downloadUrl, saveAsImage, backUrl }) {
  const first = orders[0];
  const orderNumber = first.orderId || first._id;
  const placedAt = receiptPlacedAt(first.createdAt);
  const total = receiptTotal(orders);
  const shops = orders.map((order) => `
    <section class="shop">
      <h2>${escapeHtml(order.shopName || "Shop")}</h2>
      <ul>${(order.items || []).map((item) => `
        <li><span>${escapeHtml(item.name)} × ${escapeHtml(item.quantity)}</span>
        <span>${receiptMoney(item.lineTotal ?? Number(item.quantity) * Number(item.price))}</span></li>`).join("")}</ul>
    </section>`).join("");
  const downloadLabel = saveAsImage ? "Save receipt image" : "Download receipt PDF";
  const header = downloadUrl ? `
    <header><a href="${escapeHtml(backUrl)}" aria-label="Back to orders">←</a>
      <h1>Receipt</h1>
      <a class="download" href="${escapeHtml(downloadUrl)}" aria-label="${downloadLabel}" title="${downloadLabel}">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
      </a>
    </header>` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Manaw Mart · ${escapeHtml(orderNumber)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f7f8f5;color:#182a20;font:15px/1.6 system-ui,sans-serif}
header{display:flex;align-items:center;gap:12px;background:#084734;color:white;padding:12px max(16px,calc((100vw - 36rem)/2))}
header h1{flex:1;margin:0;font-size:1.2rem}
header a{display:grid;place-items:center;min-width:44px;min-height:44px;color:inherit;text-decoration:none;border-radius:9px}
header a:focus-visible{outline:2px solid #a7f3d0;outline-offset:2px}
header .download{background:#fff;color:#084734}
main{max-width:36rem;margin:16px auto;padding:0 12px}
.receipt{border:1px solid #d9e2d9;border-radius:18px;background:white;padding:clamp(16px,5vw,32px)}
.brand{text-align:center}
.mark{height:23px;width:51px;overflow:hidden;margin:0 auto}
.mark img{display:block;width:130px;max-width:none;transform:translate(-42px,-40px)}
.brand p{margin:6px 0 18px;font-size:1.15rem;font-weight:750;color:#084734}
.order{margin:0;font-weight:750}
.date{margin:3px 0 18px;color:#52635a;font-size:.875rem}
.shop{margin-top:13px;break-inside:avoid}
.shop h2{background:#e1f0e4;color:#084734;border-radius:6px;padding:4px 9px;margin:0;font-size:.95rem}
ul{list-style:none;margin:4px 0 0;padding:0 9px}
li,.payment div{display:flex;gap:12px;justify-content:space-between;align-items:baseline}
li span:first-child{overflow-wrap:anywhere}
li span:last-child,.payment dd{text-align:right}
.payment{border-top:1px solid #d9e2d9;margin:16px 0 0;padding-top:9px}
.payment dd{margin:0;font-weight:700}
.total{font-size:1.1rem;font-weight:750}
.paid{display:table;margin:14px auto 0;border-radius:99px;background:#d5f3d9;color:#135633;font-weight:750;padding:3px 15px}
@media print{body{background:white}header{display:none}.receipt{border:0}}
</style>
</head>
<body>
${header}
<main><article class="receipt" aria-label="Order receipt">
  <div class="brand"><div class="mark"><img width="130" height="130" src="${escapeHtml(logo)}" alt=""></div>
  <p>Manaw Mart</p>
  <h2 class="order">Order #${escapeHtml(orderNumber)}</h2>
  ${placedAt ? `<p class="date">Order placed ${escapeHtml(placedAt)} (Myanmar time)</p>` : ""}
  </div>
  ${shops}
  <dl class="payment">
    <div class="total"><dt>Total paid</dt><dd>${receiptMoney(total)}</dd></div>
    <div><dt>Payment method</dt><dd>${escapeHtml(receiptPaymentName(first.paymentProvider))}</dd></div>
  </dl>
  <p class="paid">Paid</p>
</article></main>
</body></html>`;
}
