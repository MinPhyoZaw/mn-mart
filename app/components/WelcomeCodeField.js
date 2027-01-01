"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Ticket } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

export default function WelcomeCodeField() {
  const { cartItems, totalPrice, setWelcomeOffer, welcomeOffer, closeCart } = useCart();
  const { user } = useAuth();
  const pending = useRef(false);
  const [code, setCode] = useState(welcomeOffer?.code || "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  async function apply(event) {
    event.preventDefault();
    if (pending.current || !code.trim()) return;
    if (!user) {
      setStatus("Sign in to use your welcome code.");
      return;
    }

    pending.current = true;
    setBusy(true);
    setStatus("");
    setNeedsVerification(false);
    setWelcomeOffer(null);
    const delay = new Promise((resolve) => setTimeout(resolve, 3000));
    try {
      const response = await fetch("/api/checkout/welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, cartItems: cartItems.map(({ _id, quantity }) => ({ _id, quantity })) }),
      });
      const result = await response.json();
      await delay;
      if (response.ok && result.subtotal === totalPrice) setWelcomeOffer({ ...result, code });
      else if (response.ok) setStatus("A product price changed. Update the items in your cart before applying this code.");
      else {
        setStatus(result.message || "Could not apply the code.");
        setNeedsVerification(response.status === 403 && user.role === "customer");
      }
    } catch {
      await delay;
      setStatus("Could not check the redeem code. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={apply} className="space-y-2">
      <label htmlFor="welcome-code" className="flex items-center gap-2 text-base font-bold text-[#181816]"><Ticket size={19} aria-hidden="true" /> Redeem / Promo Code</label>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Ticket size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input id="welcome-code" placeholder="Enter redeem code" value={code} disabled={busy} maxLength={32} autoComplete="off" onChange={(event) => {
          setCode(event.target.value);
          setWelcomeOffer(null);
          setStatus("");
          setNeedsVerification(false);
        }} className="h-11 w-full rounded-xl border border-[#d9d6cc] bg-white pl-9 pr-3 text-sm uppercase placeholder:normal-case" />
        </div>
        {busy && <LoaderCircle className="size-4 shrink-0 text-emerald-800 motion-safe:animate-spin" aria-label="Checking code" role="status" />}
        <button disabled={busy || !code.trim()} className="min-h-11 rounded-xl border border-[#af7d21] bg-[#fbf7ea] px-4 text-sm font-bold text-[#80570f] hover:bg-amber-100 disabled:opacity-60">Apply</button>
      </div>
      <p className="text-sm text-[#625e53]">Have a voucher, gift card, or promo code?</p>
      <p role="status" className={welcomeOffer ? "text-sm font-semibold text-emerald-800" : "text-sm text-amber-900"}>
        {welcomeOffer ? "You got 2,000 MMK off your first purchase!" : status}
      </p>
      {needsVerification && <Link href="/verify-email" onClick={closeCart} className="text-sm font-semibold text-emerald-800 underline">Verify email or resend link</Link>}
      {welcomeOffer && <button type="button" onClick={() => { setWelcomeOffer(null); setCode(""); }} className="text-sm text-emerald-800 underline">Remove code</button>}
    </form>
  );
}
