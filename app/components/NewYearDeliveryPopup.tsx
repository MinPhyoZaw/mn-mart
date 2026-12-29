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
      className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-3xl overflow-hidden rounded-2xl border border-white/70 bg-white p-0 shadow-2xl backdrop:bg-black/35"
    >
      <h2 id="new-year-popup-title" className="sr-only">NewYear Promotion Delivery Free</h2>
      <p id="new-year-popup-offer" lang="my" className="sr-only">{offer}</p>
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
      <Link
        href="/shopping"
        aria-label="Shop now"
        onClick={() => dialogRef.current?.close()}
        className="block focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-emerald-800"
      >
        <Image src={artwork} alt="" width={1650} height={751} sizes="(min-width: 800px) 768px, calc(100vw - 32px)" className="h-auto w-full" />
      </Link>
    </dialog>
  );
}
