"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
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
    <form onSubmit={apply} className="space-y-2 rounded-xl border border-emerald-100 bg-white p-3">
      <label htmlFor="welcome-code" className="text-sm font-semibold text-gray-900">Apply redeem code</label>
      <div className="flex items-center gap-2">
        <input id="welcome-code" value={code} disabled={busy} maxLength={32} autoComplete="off" onChange={(event) => {
          setCode(event.target.value);
          setWelcomeOffer(null);
          setStatus("");
          setNeedsVerification(false);
        }} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm uppercase" />
        {busy && <LoaderCircle className="size-4 shrink-0 text-emerald-800 motion-safe:animate-spin" aria-label="Checking code" role="status" />}
        <button disabled={busy || !code.trim()} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Apply</button>
      </div>
      <p role="status" className={welcomeOffer ? "text-sm font-semibold text-emerald-800" : "text-sm text-amber-900"}>
        {welcomeOffer ? "You got 2,000 MMK off your first purchase!" : status}
      </p>
      {needsVerification && <Link href="/verify-email" onClick={closeCart} className="text-sm font-semibold text-emerald-800 underline">Verify email or resend link</Link>}
      {welcomeOffer && <button type="button" onClick={() => { setWelcomeOffer(null); setCode(""); }} className="text-sm text-emerald-800 underline">Remove code</button>}
    </form>
  );
}
