"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { SHOPPING_PRODUCT_CATEGORIES } from "../lib/shoppingCategories";

const BANNER_COLORS = {
  fashion: "#f3c8b8",
  "beauty-personal-care": "#e9d4e9",
  electronics: "#c7ddef",
  "home-appliances": "#b7edf0",
  "fresh-food": "#cfe4bf",
  groceries: "#ffe3bc",
  "snacks-beverages": "#ffd6c2",
  "baby-kids": "#d1ebf5",
  "books-stationery": "#ffe4b6",
  "health-pharmacy": "#c9eddb",
  "gifts-party-supplies": "#f9c6d1",
};

const slides = Object.entries(BANNER_COLORS).flatMap(([value, color]) => {
  const category = SHOPPING_PRODUCT_CATEGORIES.find((item) => item.value === value);
  return category ? [{ ...category, color }] : [];
});

const SLIDE_INTERVAL_MS = 6000;

export default function HomeCategoryCarousel() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const slide = slides[index];

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const respectPreference = () => {
      if (preference.matches) setPlaying(false);
    };

    respectPreference();
    preference.addEventListener("change", respectPreference);
    return () => preference.removeEventListener("change", respectPreference);
  }, []);

  useEffect(() => {
    if (!playing || hovered) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playing, hovered]);

  function goTo(next: number) {
    setPlaying(false);
    setIndex((next + slides.length) % slides.length);
  }

  const controlClass = "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

  return (
    <section
      aria-label="Shop by category"
      aria-roledescription="carousel"
      className="mx-auto max-w-5xl py-3 sm:w-[94%] md:w-[90%]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (!(event.target as HTMLElement).closest("[data-playback-control]")) setPlaying(false);
      }}
    >
      <Link
        key={slide.value}
        href={`/shopping?category=${encodeURIComponent(slide.value)}`}
        prefetch={false}
        aria-label={`Shop ${slide.label}`}
        className="relative isolate flex aspect-[3/2] items-center overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:aspect-[5/2] sm:rounded-3xl"
        style={{ backgroundColor: slide.color }}
      >
        <div className="absolute inset-0 sm:left-[24%]">
          <Image
            src={`/images/category-banners/${slide.value}.webp`}
            alt=""
            fill
            priority={index === 0}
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
            {slide.label}
          </h2>
          <span className="mt-3 inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-800 px-3 text-xs font-semibold text-white sm:mt-5 sm:px-5 sm:text-sm">
            Shop now <ArrowRight size={15} aria-hidden="true" />
          </span>
        </div>
      </Link>

      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" aria-label="Previous category" className={controlClass} onClick={() => goTo(index - 1)}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center">
          {slides.map(({ value, label }, position) => (
            <button
              key={value}
              type="button"
              aria-label={`Show ${label} banner`}
              aria-current={position === index ? "true" : undefined}
              onClick={() => goTo(position)}
              className="group grid h-11 w-full max-w-8 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${position === index ? "bg-emerald-700" : "bg-gray-300 group-hover:bg-emerald-500"}`} />
            </button>
          ))}
        </div>
        <button type="button" aria-label="Next category" className={controlClass} onClick={() => goTo(index + 1)}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
        <button type="button" data-playback-control aria-label={playing ? "Pause slideshow" : "Play slideshow"} className={controlClass} onClick={() => setPlaying((value) => !value)}>
          {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}
