"use client";

import type { ComponentProps } from "react";
import Image from "next/image";
import { useState } from "react";
import ProductCarouselClient from "./ProductCarouselClient";

type Collection = {
  ceiling: number;
  products: ComponentProps<typeof ProductCarouselClient>["products"];
};

export default function ShopByBudget({ collections }: { collections: Collection[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const active = collections.find(({ ceiling }) => ceiling === selected);

  if (!collections.length) return null;

  return (
    <section className="mt-5 rounded-3xl border border-amber-100 bg-amber-50 p-4 sm:p-6">
      <h2 className="mb-4 text-xl font-semibold text-amber-950 md:text-2xl">Shop by budget</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {collections.map(({ ceiling, products }) => {
          const photo = products.find((product) => product.image);
          return (
            <button
              key={ceiling}
              type="button"
              aria-expanded={ceiling === selected}
              aria-controls="budget-products"
              onClick={() => setSelected((previous) => previous === ceiling ? null : ceiling)}
              className={`flex min-h-20 items-center justify-between gap-3 overflow-hidden rounded-2xl border bg-white px-4 text-left font-semibold text-amber-950 hover:border-amber-500 ${selected === ceiling ? "border-amber-600" : "border-amber-100"}`}
            >
              Under {ceiling.toLocaleString()} MMK
              {photo?.image && (
                <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                  <Image src={photo.image} alt="" fill sizes="56px" className="object-cover" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div id="budget-products">
        {active && <ProductCarouselClient key={active.ceiling} products={active.products} />}
      </div>
    </section>
  );
}
