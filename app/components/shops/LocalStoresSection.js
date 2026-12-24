import Link from "next/link";
import { getFeaturedLocalStores } from "../../lib/localStores";
import LocalStoreCoverCard from "./LocalStoreCoverCard";

export default async function LocalStoresSection() {
  let stores;
  try {
    stores = await getFeaturedLocalStores();
  } catch (error) {
    console.error("Unable to load featured local stores:", error.message);
    return null;
  }
  if (!stores.length) return null;

  return (
    <section
      aria-labelledby="local-stores-title"
      className="mx-auto mb-5 max-w-5xl rounded-3xl bg-emerald-50 px-3 pb-3 pt-4 sm:w-[94%] sm:px-6 sm:pb-4 sm:pt-6 md:w-[90%]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
        <h2 id="local-stores-title" className="text-xl font-bold tracking-tight text-emerald-950 sm:text-3xl">
          Shop Local Stores
        </h2>
        <Link
          href="/shops/stores"
          className="rounded-full border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700 sm:px-4"
        >
          View all stores
        </Link>
      </div>
      <ul
        aria-label="Featured local shops"
        tabIndex={0}
        className="grid snap-x snap-mandatory auto-cols-[80%] grid-flow-col gap-3 overflow-x-auto overscroll-x-contain rounded-xl pb-2 [scrollbar-color:#7ba991_transparent] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-emerald-700 sm:auto-cols-[calc((100%-0.75rem)/2)] lg:auto-cols-[calc((100%-1.5rem)/3)]"
      >
        {stores.map((shop) => (
          <li key={String(shop._id)} className="min-w-0 snap-start">
            <LocalStoreCoverCard shop={shop} />
          </li>
        ))}
      </ul>
    </section>
  );
}
