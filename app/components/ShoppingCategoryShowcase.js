"use client";

import { useEffect, useState } from "react";
import ProductCarouselClient from "./ProductCarouselClient";
import { SHOPPING_PRODUCT_CATEGORIES } from "../lib/shoppingCategories";

const LATEST = "latest";

export default function ShoppingCategoryShowcase({ initialProducts }) {
  const [selectedCategory, setSelectedCategory] = useState(LATEST);
  const [selection, setSelection] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (selectedCategory === LATEST) return;

    const controller = new AbortController();
    async function loadProducts() {
      try {
        const res = await fetch(
          `/api/items?type=product&category=${encodeURIComponent(selectedCategory)}&limit=12`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error("Could not load products");
        if (!controller.signal.aborted) {
          setSelection({
            category: selectedCategory,
            attempt,
            products: (data.data || [])
              .filter((item) => item.isAvailable !== false && item.shop?._id)
              .map((item) => ({ ...item, shopId: item.shop._id })),
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setSelection({ category: selectedCategory, attempt, error: true });
        }
      }
    }

    void loadProducts();
    return () => controller.abort();
  }, [selectedCategory, attempt]);

  const current = selection?.category === selectedCategory && selection.attempt === attempt ? selection : null;
  const products = selectedCategory === LATEST ? initialProducts : current?.products;
  const selectedLabel = selectedCategory === LATEST
    ? "New arrivals"
    : SHOPPING_PRODUCT_CATEGORIES.find((item) => item.value === selectedCategory)?.label || "Category";

  return (
    <section className="mx-auto pt-6 sm:pt-8" aria-label="Shop by category">
      <div className="mb-4 flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCategory(LATEST)}
          aria-pressed={selectedCategory === LATEST}
          className={`whitespace-nowrap rounded-full border px-3 py-2 text-sm transition ${
            selectedCategory === LATEST
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-gray-200 bg-white text-gray-700 hover:border-emerald-400"
          }`}
        >
          New arrivals
        </button>

        {SHOPPING_PRODUCT_CATEGORIES.map((category) => (
          <button
            key={category.value}
            type="button"
            onClick={() => setSelectedCategory(category.value)}
            aria-pressed={selectedCategory === category.value}
            className={`whitespace-nowrap rounded-full border px-3 py-2 text-sm transition ${
              selectedCategory === category.value
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-emerald-400"
            }`}
          >
            {category.label}
          </button>
        ))}
      </div>

      {current?.error ? (
        <div role="alert" className="rounded-xl border border-gray-200 p-4 text-sm text-gray-700">
          Could not load products.{" "}
          <button type="button" className="font-semibold text-emerald-800 underline" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : !products ? (
        <div role="status" className="rounded-xl border border-gray-200 p-4 text-sm text-gray-600">
          Loading products…
        </div>
      ) : products.length ? (
        <ProductCarouselClient products={products} heading={selectedLabel} category={selectedCategory === LATEST ? undefined : selectedCategory} />
      ) : (
        <p role="status" className="rounded-xl border border-gray-200 p-4 text-sm text-gray-600">
          No products available in {selectedLabel.toLowerCase()}.
        </p>
      )}
    </section>
  );
}
