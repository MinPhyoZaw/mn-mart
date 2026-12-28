"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SHOPPING_PRODUCT_CATEGORIES } from "../lib/shoppingCategories";

const BANNER_DETAILS = {
  fashion: { color: "#f3c8b8", accent: "#7b3829", headline: "Discover new styles" },
  "beauty-personal-care": { color: "#e9d4e9", accent: "#643863", headline: "Refresh your beauty routine" },
  electronics: { color: "#c7ddef", accent: "#234d75", headline: "Discover everyday tech" },
  "home-appliances": { color: "#b7edf0", accent: "#12565f", headline: "Upgrade your home" },
  "fresh-food": { color: "#cfe4bf", accent: "#286044", headline: "Discover Fresh Food" },
  groceries: { color: "#ffe3bc", accent: "#764513", headline: "Stock up on essentials" },
  "snacks-beverages": { color: "#ffd6c2", accent: "#853d27", headline: "Find your next favorite snack" },
  "baby-kids": { color: "#d1ebf5", accent: "#235874", headline: "Little essentials for big days" },
  "books-stationery": { color: "#ffe4b6", accent: "#775014", headline: "Make room for new ideas" },
  "health-pharmacy": { color: "#c9eddb", accent: "#20634f", headline: "Find everyday care essentials" },
  "gifts-party-supplies": { color: "#f9c6d1", accent: "#823550", headline: "Make their day special" },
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
      className="relative mx-auto max-w-3xl py-3 sm:w-[94%] md:w-[90%]"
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
            aria-label={`${slide.headline} — View More in ${slide.label}`}
            className="relative isolate aspect-[4/3] min-h-[230px] w-full shrink-0 snap-start overflow-hidden text-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-emerald-700 sm:aspect-[16/9]"
            style={{ backgroundColor: slide.color }}
          >
            <div className="absolute inset-0 [clip-path:ellipse(112%_83%_at_63%_109%)]">
              <Image
                src={`/images/category-banners/${slide.value}.webp`}
                alt=""
                fill
                priority={position === 0}
                sizes="(max-width: 639px) 90vw, (max-width: 900px) 80vw, 768px"
                className="object-cover object-right"
              />
            </div>
            <h2
              className="absolute inset-x-3 top-[6%] text-balance text-xl font-extrabold leading-tight min-[390px]:text-2xl sm:inset-x-8 sm:top-[7%] sm:text-3xl lg:text-4xl"
              style={{ color: slide.accent }}
            >
              {slide.headline}
            </h2>
            <span
              className="absolute inset-x-0 bottom-10 mx-auto inline-flex min-h-10 w-fit items-center justify-center rounded-full px-9 text-sm font-bold text-white shadow-md sm:bottom-12 sm:min-h-11 sm:px-14 sm:text-base"
              style={{ backgroundColor: slide.accent }}
            >
              View More
            </span>
          </Link>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-2 bottom-3 flex items-center justify-center" aria-label="Choose a category banner">
        {slides.map(({ value, label }, position) => (
          <button
            key={value}
            type="button"
            aria-label={`Show ${label} banner`}
            aria-current={position === index ? "true" : undefined}
            onClick={() => goTo(position)}
            className="group pointer-events-auto grid h-9 w-full max-w-7 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white sm:h-11 sm:max-w-9"
          >
            <span aria-hidden="true" className={`h-2 rounded-full transition-all motion-reduce:transition-none ${position === index ? "w-4 bg-white shadow-[0_0_0_1px_#0005]" : "w-2 bg-white/65 shadow-[0_0_0_1px_#0005] group-hover:bg-white"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
