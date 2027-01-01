"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import WelcomeCodeField from "./WelcomeCodeField";

const money = (amount) => `${Number(amount).toLocaleString("en-US")} MMK`;

export default function CartDrawer() {
  const {
    cartItems, isCartOpen, closeCart, incrementItem, decrementItem,
    removeItem, clearCart, totalPrice, welcomeOffer,
  } = useCart();
  const itemCount = cartItems.reduce((count, item) => count + item.quantity, 0);
  const total = welcomeOffer?.total ?? totalPrice;

  return (
    <AnimatePresence>
      {isCartOpen && (
        <motion.aside
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          aria-label="Shopping cart"
          className="fixed inset-y-0 right-0 z-[60] flex h-dvh w-full flex-col border-l border-[#e4e1d8] bg-[#f8f6ef] text-[#181816] shadow-2xl sm:max-w-[540px]"
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e4e1d8] bg-white px-5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-7">
            <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
              Your Cart
              <span className="rounded-full bg-[#eeece6] px-2.5 py-0.5 text-sm font-medium text-[#5e5b52]">({itemCount})</span>
            </h2>
            <div className="flex items-center gap-1 sm:gap-3">
              {cartItems.length > 0 && (
                <button type="button" onClick={clearCart} className="inline-flex min-h-11 items-center gap-1.5 px-1.5 text-sm text-[#625e53] hover:text-red-700">
                  <Trash2 size={17} aria-hidden="true" /> Clear All
                </button>
              )}
              <button type="button" onClick={closeCart} aria-label="Close cart" className="grid size-11 place-items-center rounded-full text-[#56534d] hover:bg-stone-100">
                <X size={22} />
              </button>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-5">
            {cartItems.length === 0 ? (
              <div className="rounded-2xl border border-[#e4e1d8] bg-white p-8 text-center text-[#625e53]">
                <ShoppingBag aria-hidden="true" className="mx-auto mb-2" />
                Your cart is empty.
              </div>
            ) : (
              <div className="space-y-4">
                <ul className="space-y-3.5">
                  {cartItems.map((item) => (
                    <li key={`${item.shopId}:${item._id}`} className="flex gap-3 rounded-2xl border border-[#e4e1d8] bg-white p-3.5 shadow-[0_4px_12px_#463a2414] sm:gap-4 sm:p-4">
                      <div className="relative size-[70px] shrink-0 overflow-hidden rounded-xl border border-[#eeece6] bg-[#f2f0eb] sm:size-[88px]">
                        {item.image ? <Image src={item.image} alt="" fill sizes="(min-width: 640px) 88px, 70px" className="object-cover" /> : <ShoppingBag aria-hidden="true" className="absolute inset-0 m-auto text-stone-400" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1">
                          <h3 className="min-w-0 break-words pt-1 text-base font-bold leading-relaxed">{item.name}</h3>
                          <button type="button" onClick={() => removeItem(item._id, item.shopId)} aria-label={`Remove ${item.name}`} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg text-[#a34c4c] hover:bg-red-50">
                            <Trash2 size={19} />
                          </button>
                        </div>
                        {item.description && <p className="line-clamp-2 text-sm leading-relaxed text-[#625e53]">{item.description}</p>}
                        <p className="mt-1 text-sm text-[#625e53]">{money(item.price)} / item</p>
                        {item.selectedWholesaleTier && <p className="mt-1 text-xs text-emerald-800">လက်ကားဈေး · {item.selectedWholesaleTier.minQty}+</p>}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#145d3f] sm:text-base">{money(item.price * item.quantity)}</span>
                          <div className="inline-flex shrink-0 items-center rounded-full border border-[#dedbd1] bg-[#f6f5f0]">
                            <button type="button" onClick={() => decrementItem(item._id, item.shopId)} aria-label={`Decrease quantity for ${item.name}`} className="grid size-9 place-items-center rounded-full hover:bg-stone-200"><Minus size={16} /></button>
                            <span className="min-w-5 text-center text-sm font-bold tabular-nums">{item.quantity}</span>
                            <button type="button" onClick={() => incrementItem(item._id, item.shopId)} aria-label={`Increase quantity for ${item.name}`} className="grid size-9 place-items-center rounded-full hover:bg-stone-200"><Plus size={16} /></button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <WelcomeCodeField />

                <div className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_12px_#463a2414]">
                  <dl className="space-y-2.5 px-4 py-4 text-sm sm:px-5">
                    <div className="flex justify-between gap-2"><dt className="text-[#625e53]">Subtotal:</dt><dd>{money(totalPrice)}</dd></div>
                    {welcomeOffer && <div className="flex justify-between gap-2 text-emerald-800"><dt>Welcome discount:</dt><dd>−{money(welcomeOffer.discount)}</dd></div>}
                    <div className="flex justify-between gap-2"><dt className="text-[#625e53]">Delivery:</dt><dd className="text-right">Arranged separately</dd></div>
                    <div className="flex justify-between gap-2 border-t border-[#e4e1d8] pt-3 text-lg font-bold"><dt>Total:</dt><dd>{money(total)}</dd></div>
                  </dl>
                  <Link href="/checkout" onClick={closeCart} className="flex min-h-14 flex-wrap items-center justify-between gap-x-2 rounded-xl bg-[#f3ad09] px-4 py-3 text-sm font-bold text-[#221800] transition hover:bg-[#e8a204] focus-visible:outline-2 focus-visible:outline-offset-[-4px] sm:px-5 sm:text-base">
                    <span>Checkout ({itemCount} {itemCount === 1 ? "item" : "items"})</span>
                    <span className="inline-flex items-center gap-2">{money(total)} <ArrowRight size={18} aria-hidden="true" /></span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
