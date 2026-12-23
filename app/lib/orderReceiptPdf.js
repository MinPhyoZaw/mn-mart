import PDFDocument from "pdfkit";
import { receiptMoney, receiptPaymentName, receiptPlacedAt, receiptTotal } from "./orderReceipt.js";

const myanmarRun = /([\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff]+)/u;
const green = "#084734";
const textColor = "#182a20";

function writeItemName(doc, name, x, y, width) {
  const runs = name.split(myanmarRun).filter(Boolean);
  runs.forEach((run, index) => {
    doc.font(myanmarRun.test(run) ? "Myanmar" : "Helvetica");
    const options = { width, continued: index < runs.length - 1, lineGap: 2 };
    if (index === 0) doc.text(run, x, y, options);
    else doc.text(run, options);
  });
}

export function renderOrderReceiptPdf({ orders, logo, myanmarFont }) {
  const first = orders[0];
  const orderNumber = first.orderId || first._id;
  const doc = new PDFDocument({
    size: "A5",
    margin: 34,
    info: { Title: `Manaw Mart - ${orderNumber}`, Author: "Manaw Mart" },
  });
  doc.registerFont("Myanmar", myanmarFont);

  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.once("end", () => resolve(Buffer.concat(chunks)));
    doc.once("error", reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const center = left + width / 2;
    const amountWidth = 100;
    const itemWidth = width - amountWidth - 12;

    function ensureSpace(height) {
      if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
    }

    // Clip the emblem out of the existing icon so the wordmark is not repeated.
    doc.save().rect(center - 24, doc.y, 48, 21).clip();
    doc.image(logo, center - 56, doc.y - 35, { width: 112 });
    doc.restore();
    doc.y += 26;
    doc.font("Helvetica-Bold").fontSize(17).fillColor(green).text("Manaw Mart", left, doc.y, { width, align: "center" });
    doc.moveDown(0.65).fontSize(12).fillColor(textColor).text(`Order #${orderNumber}`, { width, align: "center" });
    const placedAt = receiptPlacedAt(first.createdAt);
    if (placedAt) {
      doc.font("Helvetica").fontSize(9).fillColor("#52635a").text(`Order placed ${placedAt} (Myanmar time)`, { width, align: "center" });
    }
    doc.moveDown(1.2);

    for (const order of orders) {
      ensureSpace(62);
      const shopTop = doc.y;
      doc.roundedRect(left, shopTop, width, 23, 5).fill("#e1f0e4");
      doc.fontSize(10).fillColor(green);
      writeItemName(doc, order.shopName || "Shop", left + 8, shopTop + 5, width - 16);
      doc.y = Math.max(doc.y + 5, shopTop + 28);

      for (const item of order.items || []) {
        ensureSpace(35);
        const y = doc.y;
        const page = doc.page;
        doc.fontSize(10).fillColor(textColor);
        writeItemName(doc, String(item.name || "Item"), left + 8, y, itemWidth);
        doc.font("Helvetica").fontSize(9).fillColor("#52635a").text(`Qty ${item.quantity ?? 0}`, left + 8, doc.y, { width: itemWidth });
        const endY = doc.y;
        const amount = item.lineTotal ?? Number(item.quantity) * Number(item.price);
        doc.fontSize(10).fillColor(textColor).text(
          receiptMoney(amount),
          left + width - amountWidth,
          doc.page === page ? y : endY,
          { width: amountWidth - 8, align: "right" },
        );
        doc.y = Math.max(endY, doc.y) + 5;
      }
      doc.moveDown(0.5);
    }

    ensureSpace(100);
    const top = doc.y;
    doc.moveTo(left, top).lineTo(left + width, top).strokeColor("#d9e2d9").stroke();
    const totalY = top + 12;
    doc.font("Helvetica-Bold").fontSize(13).fillColor(textColor)
      .text("Total paid", left, totalY, { width: width / 2 });
    doc.text(receiptMoney(receiptTotal(orders)), center, totalY, { width: width / 2, align: "right" });
    const methodY = doc.y + 8;
    doc.font("Helvetica").fontSize(10).text("Payment method", left, methodY, { width: width / 2 });
    doc.font("Helvetica-Bold").text(receiptPaymentName(first.paymentProvider), center, methodY, { width: width / 2, align: "right" });
    const paidY = doc.y + 11;
    doc.roundedRect(center - 23, paidY, 46, 23, 9).fill("#d5f3d9");
    doc.fillColor(green).text("Paid", center - 23, paidY + 5, { width: 46, align: "center" });
    doc.end();
  });
}
