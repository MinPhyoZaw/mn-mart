"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SHOPPING_PRODUCT_CATEGORIES } from "../lib/shoppingCategories";

const BANNER_DETAILS = {
  fashion: { color: "#f3c8b8", headline: "Discover new styles" },
  "beauty-personal-care": { color: "#e9d4e9", headline: "Refresh your beauty routine" },
  electronics: { color: "#c7ddef", headline: "Discover everyday tech" },
  "home-appliances": { color: "#b7edf0", headline: "Upgrade your home" },
  "fresh-food": { color: "#cfe4bf", headline: "Pick something fresh" },
  groceries: { color: "#ffe3bc", headline: "Stock up on essentials" },
  "snacks-beverages": { color: "#ffd6c2", headline: "Find your next favorite snack" },
  "baby-kids": { color: "#d1ebf5", headline: "Little essentials for big days" },
  "books-stationery": { color: "#ffe4b6", headline: "Make room for new ideas" },
  "health-pharmacy": { color: "#c9eddb", headline: "Find everyday care essentials" },
  "gifts-party-supplies": { color: "#f9c6d1", headline: "Make their day special" },
};

const slides = Object.entries(BANNER_DETAILS).flatMap(([value, details]) => {
  const category = SHOPPING_PRODUCT_CATEGORIES.find((item) => item.value === value);
  return category ? [{ ...category, ...details }] : [];
});

const SLIDE_INTERVAL_MS = 6000;

export default function HomeCategoryCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const [engaged, setEngaged] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const goTo = useCallback((position: number, behavior: ScrollBehavior = "auto") => {
    const track = trackRef.current;
    const slide = track?.children[position];
    if (track && slide instanceof HTMLElement) {
      track.scrollTo({ left: slide.offsetLeft, behavior });
    }
  }, []);

  useEffect(() => {
    if (engaged) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = window.matchMedia("(hover: hover)");
    const timer = window.setInterval(() => {
      const section = sectionRef.current;
      if (motion.matches || document.hidden || section?.matches(":focus-within")) return;
      if (canHover.matches && section?.matches(":hover")) return;
      const next = (index + 1) % slides.length;
      goTo(next, next === 0 ? "instant" : "smooth");
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [index, engaged, goTo]);


  return (
    <section
      ref={sectionRef}
      aria-label="Shop by category"
      aria-roledescription="carousel"
      className="mx-auto max-w-5xl py-3 sm:w-[94%] md:w-[90%]"
    >
      <div
        ref={trackRef}
        className="relative flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl scroll-smooth motion-reduce:scroll-auto sm:rounded-3xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={() => setEngaged(true)}
        onPointerUp={() => setEngaged(false)}
        onPointerCancel={() => setEngaged(false)}
        onPointerLeave={() => setEngaged(false)}
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth) {
            setIndex(Math.max(0, Math.min(slides.length - 1, Math.round(scrollLeft / clientWidth))));
          }
        }}
      >
        {slides.map((slide, position) => (
          <Link
            key={slide.value}
            href={`/shopping?category=${encodeURIComponent(slide.value)}`}
            prefetch={false}
            aria-label={`${slide.headline} — Shop ${slide.label}`}
            className="relative isolate flex aspect-[3/2] w-full shrink-0 snap-start items-center overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-emerald-700 sm:aspect-[5/2]"
            style={{ backgroundColor: slide.color }}
          >
            <div className="absolute inset-0 sm:left-[24%]">
              <Image
                src={`/images/category-banners/${slide.value}.webp`}
                alt=""
                fill
                priority={position === 0}
                sizes="(max-width: 639px) 90vw, (max-width: 1200px) 65vw, 780px"
                className="object-cover object-right"
              />
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ backgroundImage: `linear-gradient(to right, ${slide.color} 10%, ${slide.color}e8 27%, transparent 68%)` }}
            />
            <div className="relative z-10 w-[53%] min-w-0 px-4 sm:px-9 lg:px-12">
              <h2 className="break-words text-xl font-bold leading-tight text-gray-950 min-[390px]:text-2xl sm:text-3xl lg:text-5xl">
                {slide.headline}
              </h2>
              <span className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-2xl bg-emerald-800 px-3 py-2 text-xs font-semibold text-white sm:mt-5 sm:px-5 sm:text-sm">
                Shop {slide.label} <ArrowRight size={15} className="shrink-0" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-1 flex items-center justify-center" aria-label="Choose a category banner">
        {slides.map(({ value, label }, position) => (
          <button
            key={value}
            type="button"
            aria-label={`Show ${label} banner`}
            aria-current={position === index ? "true" : undefined}
            onClick={() => goTo(position)}
            className="group grid h-11 w-full max-w-10 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <span aria-hidden="true" className={`h-2 rounded-full transition-all motion-reduce:transition-none ${position === index ? "w-5 bg-emerald-700" : "w-2 bg-gray-300 group-hover:bg-emerald-500"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
