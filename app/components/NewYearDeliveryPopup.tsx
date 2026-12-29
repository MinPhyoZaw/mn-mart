"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

const seenKey = "mn-mart:new-year-delivery-2027:seen";

export default function NewYearDeliveryPopup({ artwork, offer }: { artwork: string; offer: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shownRef = useRef(false);

  useEffect(() => {
    function showPromotion() {
      const dialog = dialogRef.current;
      if (!dialog || shownRef.current || document.querySelector(".splash-screen")) return;
      try {
        if (sessionStorage.getItem(seenKey)) return;
      } catch {
        // The popup can still open if browser storage is unavailable.
      }

      dialog.showModal();
      shownRef.current = true;

      try {
        sessionStorage.setItem(seenKey, "1");
      } catch {
        // The component still prevents repeat openings while mounted.
      }
    }

    window.addEventListener("mn-mart:splash-dismissed", showPromotion);
    showPromotion();
    return () => window.removeEventListener("mn-mart:splash-dismissed", showPromotion);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="new-year-popup-title"
      aria-describedby="new-year-popup-offer"
      className="fixed inset-0 m-auto max-h-[calc(100dvh_-_1.25rem)] w-[calc(100%_-_1.25rem)] max-w-3xl overflow-hidden md:w-[calc(100%_-_2rem)] rounded-2xl border border-white/70 bg-white p-0 shadow-2xl backdrop:bg-black/35"
    >
      <form method="dialog">
        <button
          type="submit"
          aria-label="Close promotion"
          autoFocus
          className="absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-full bg-white text-2xl leading-none text-emerald-950 shadow-md hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          <span aria-hidden="true">×</span>
        </button>
      </form>
      <div className="max-h-[calc(100dvh_-_1.25rem)] overflow-y-auto overscroll-contain">
        <div className="relative aspect-[3/2] overflow-hidden bg-[#f8f5f6] md:hidden">
          <Image
            src={artwork}
            alt=""
            width={1650}
            height={751}
            sizes="(min-width: 768px) 1px, 200vw"
            className="absolute right-0 h-full w-[200%] max-w-none object-cover object-[right_26%]"
          />
        </div>
        <div className="bg-[#fffaf8] px-5 py-4 md:sr-only">
          <h2 id="new-year-popup-title" className="font-serif text-2xl font-bold leading-tight text-red-800">
            NewYear Promotion <em className="block text-4xl text-emerald-950">Delivery Free</em>
          </h2>
          <p id="new-year-popup-offer" lang="my" className="mt-3 text-base leading-[1.8] text-neutral-800">{offer}</p>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 rounded-lg border border-amber-500 bg-amber-50 px-3 py-2 text-xs font-bold text-emerald-950">
            <span>DEC 31 – JAN 1</span>
            <span>ORDERS OVER 30,000 MMK</span>
          </div>
        </div>
        <Link
          href="/shopping"
          aria-label="Shop now"
          onClick={() => dialogRef.current?.close()}
          className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-800"
        >
          <span className="mx-5 mb-5 flex min-h-12 items-center justify-center rounded-xl bg-emerald-900 px-5 font-bold text-white md:hidden">
            Shop now
          </span>
          <Image
            src={artwork}
            alt=""
            width={1650}
            height={751}
            sizes="(min-width: 800px) 768px, (min-width: 768px) calc(100vw - 32px), 1px"
            className="hidden h-auto w-full md:block"
          />
        </Link>
      </div>
    </dialog>
  );
}
