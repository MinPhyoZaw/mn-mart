"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ProductDetailsModal from "./ProductDetailsModal";
import { SHOPPING_PRODUCT_CATEGORIES } from "../lib/shoppingCategories";
import { useCart } from "../context/CartContext";
import { getProductPrice, normalizeWholesaleTiers } from "../lib/pricing";
import { normalizeDescription } from "../lib/productDisplay";

type ProductType = {
  _id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  shopName?: string;
  shopId?: string;
  vendorId?: string;
  wholesaleTiers?: {
    minQty: number;
    price: number;
  }[];
  category?: string;
};

function getCategoryLabel(category?: string) {
  if (!category) return "";

  const match = SHOPPING_PRODUCT_CATEGORIES.find(
    (item) => item.value === category
  );

  return match?.label || category;
}

function ProductCard({
  product,
  onOpenDetails,
  onAddToCart,
  cartQuantity,
}: {
  product: ProductType;
  onOpenDetails: (product: ProductType) => void;
  onAddToCart: (product: ProductType) => void;
  cartQuantity: number;
}) {
  const description = normalizeDescription(product.description);
  const wholesaleTier = normalizeWholesaleTiers(product.wholesaleTiers)[0];
  return (
    <article className="group flex h-full min-w-0 flex-col rounded-2xl border border-gray-100 bg-white p-2 shadow-sm transition-shadow hover:shadow-md sm:p-3">
      <button
        type="button"
        onClick={() => onOpenDetails(product)}
        className="relative block aspect-[1/1] w-full overflow-hidden rounded-xl bg-gray-100"
      >
        <Image
          src={product.image || "/images/placeholder.png"}
          alt={product.name}
          fill
          sizes="
            (max-width: 639px) 50vw,
            (max-width: 1023px) 33vw,
            16vw
          "
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </button>

      <div className="flex flex-1 flex-col pt-2">
        <button
          type="button"
          onClick={() => onOpenDetails(product)}
          className="text-left"
        >
          <h3 className="line-clamp-2 min-h-[38px] text-xs font-medium leading-[19px] text-gray-800 transition-colors hover:text-orange-600 md:text-sm">
            {product.name}
          </h3>
        </button>

        <p className="mt-1 truncate text-[10px] text-gray-400 md:text-xs">
          {product.shopName || "MN Mart Shop"}
        </p>

        {description ? (
          <p className="mt-1 line-clamp-2 text-[10px] leading-[15px] text-gray-500 md:text-xs">
            {description}
          </p>
        ) : null}

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="mr-1 text-[10px] font-semibold text-orange-600">
              MMK
            </span>

            <span className="text-base font-bold text-orange-600 md:text-lg">
              {Number(product.price || 0).toLocaleString()}
            </span>
            {wholesaleTier ? (
              <div className="mt-1 text-[10px] leading-4 text-green-700 md:text-xs">
                <p>လက်ကား {wholesaleTier.price.toLocaleString()} MMK မှစ</p>
                <p>{wholesaleTier.minQty} ခုနှင့်အထက်</p>
              </div>
            ) : null}
          </div>

          {product.category ? (
            <span className="max-w-[45%] truncate rounded bg-orange-50 px-1.5 py-0.5 text-[9px] text-orange-600">
              {getCategoryLabel(product.category)}
            </span>
          ) : null}
        </div>

        <div className="mt-auto pt-3">
          <button
            type="button"
            onClick={() => {
              if (!product.shopId) {
                onOpenDetails(product);
                return;
              }
              onAddToCart(product);
            }}
            aria-label={`${product.shopId ? "Add to cart:" : "See details:"} ${product.name}`}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-700 px-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {product.shopId ? (cartQuantity ? `Add another (${cartQuantity} in cart)` : "Add to cart") : "See details"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function ProductCarouselClient({
  products,
  heading,
  category,
  theme = "grid",
}: {
  products: ProductType[];
  heading?: string;
  category?: string;
  theme?: "grid" | "featured" | "offers";
}) {
  const { addToCart, cartItems } = (useCart as unknown as () => {
    addToCart: (item: unknown) => void;
    cartItems: { _id: string; shopId: string; quantity: number }[];
  })();
  const [added, setAdded] = useState({ name: "", count: 0 });
  const [selectedProduct, setSelectedProduct] = useState<ProductType | null>(null);

  if (!products.length) return null;

  function addProduct(product: ProductType) {
    const price = getProductPrice(product);
    addToCart({
      ...product,
      price,
      basePrice: price,
      quantity: 1,
      vendorId: product.vendorId || product.shopId,
    });
    setAdded((previous) => ({ name: product.name, count: previous.count + 1 }));
  }

  const featured = theme === "featured";
  const shelfClass = featured
    ? "rounded-3xl border border-orange-100 bg-orange-50 px-4 sm:px-6"
    : theme === "offers"
      ? "rounded-3xl border border-rose-100 bg-rose-50 px-4 sm:px-6"
      : "";

  return (
    <>
      <section className={`mx-auto py-5 md:py-8 ${shelfClass}`}>
        {heading ? (
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800 md:text-2xl">
              {heading}
            </h2>

            {theme === "grid" && <Link
              href={`/shopping?category=${encodeURIComponent(category || "guess-you-like")}`}
              className="text-xs font-medium text-orange-600 hover:underline md:text-sm"
            >
              View all
            </Link>}
          </div>
        ) : null}

        <div
          tabIndex={featured ? 0 : undefined}
          aria-label={featured ? "Swipe through featured products" : undefined}
          className={featured
            ? "grid snap-x auto-cols-[74%] grid-flow-col gap-4 overflow-x-auto pb-3 sm:auto-cols-[32%] lg:auto-cols-[23%] [&>article]:snap-start"
            : "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"}
        >
          {products.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              onOpenDetails={setSelectedProduct}
              onAddToCart={addProduct}
              cartQuantity={cartItems.find((item) => item._id === product._id && item.shopId === product.shopId)?.quantity || 0}
            />
          ))}
        </div>
        <p aria-live="polite" className="sr-only">
          {added.name && <span key={added.count}>{added.name} added to cart.</span>}
        </p>
      </section>

      <ProductDetailsModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
