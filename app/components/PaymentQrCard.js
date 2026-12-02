'use client';

import Image from "next/image";
import { useState } from "react";

const PAYMENT_QR = {
  label: "KBZPay",
  src: "/images/payment/kbzpay-2.jpg",
  width: 853,
  height: 1280,
};

export default function PaymentQrCard({ amount, kbzPayNumber, className = "" }) {
  const [copyStatus, setCopyStatus] = useState("");

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(kbzPayNumber);
      setCopyStatus("Number copied.");
    } catch {
      setCopyStatus("Could not copy. Select and copy the number manually.");
    }
  }

  return (
    <div className={`mx-auto w-full max-w-sm ${className}`}>
      {typeof amount === "number" ? (
        <div className="mb-4 rounded-2xl bg-emerald-700 px-4 py-3 text-center text-white">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-100">
            Payment amount
          </p>
          <p className="mt-1 text-xl font-bold">
            {amount.toLocaleString()} MMK
          </p>
        </div>
      ) : null}

      <figure className="overflow-hidden rounded-3xl border border-emerald-200 bg-emerald-50/60 p-3 shadow-sm sm:p-4">
        <div className="rounded-2xl bg-white p-2 ring-1 ring-emerald-100 sm:p-3">
          <Image
            src={PAYMENT_QR.src}
            alt={`${PAYMENT_QR.label} payment QR code`}
            width={PAYMENT_QR.width}
            height={PAYMENT_QR.height}
            sizes="(max-width: 640px) calc(100vw - 72px), 352px"
            priority
            className="h-auto w-full"
          />
        </div>
        <figcaption className="px-2 pb-1 pt-3 text-center">
          <span className="block font-semibold text-emerald-900">
            Pay with {PAYMENT_QR.label}
          </span>
          <span className="mt-1 block text-xs leading-5 text-emerald-700">
            {kbzPayNumber
              ? "Scan the QR code or pay using the KBZ Pay number, then upload your receipt."
              : "Scan the QR code, then upload your payment receipt."}
          </span>
        </figcaption>
      </figure>

      {kbzPayNumber && (
        <div className="mt-3 rounded-2xl border border-emerald-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-gray-600">KBZ Pay number</p>
              <p className="select-all font-semibold text-gray-900">{kbzPayNumber}</p>
            </div>
            <button
              type="button"
              onClick={copyNumber}
              className="min-h-11 rounded-xl border border-emerald-200 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              Copy number
            </button>
          </div>
          <p role="status" className="text-sm text-gray-700">{copyStatus}</p>
          <a
            href={PAYMENT_QR.src}
            download="mn-mart-kbzpay-qr.jpg"
            className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Download QR code
          </a>
        </div>
      )}
    </div>
  );
}
