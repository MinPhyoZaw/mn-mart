import Link from "next/link";
import LocalStoreCoverCard from "../../components/shops/LocalStoreCoverCard";
import { getLocalStoreDirectory } from "../../lib/localStores";

export const metadata = { title: "Local Stores | Manaw Mart" };

export default async function LocalStoreDirectory({ searchParams }) {
  const params = await searchParams;
  const search = typeof params?.q === "string" ? params.q.trim().slice(0, 80) : "";
  const requestedPage = Number(params?.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  let directory;
  try {
    directory = await getLocalStoreDirectory({ search, page });
  } catch (error) {
    console.error("Unable to load local store directory:", error.message);
  }

  function pageHref(number) {
    const query = new URLSearchParams({ page: String(number) });
    if (search) query.set("q", search);
    return `/shops/stores?${query}`;
  }

  return (
    <section aria-labelledby="stores-title" className="mx-auto max-w-5xl px-4 py-7 sm:px-6">
      <h1 id="stores-title" className="mb-4 text-3xl font-bold tracking-tight text-emerald-950">Local Stores</h1>
      <form action="/shops/stores" className="mb-6 flex max-w-lg gap-2">
        <label htmlFor="store-search" className="sr-only">Search by shop name</label>
        <input
          key={search}
          id="store-search"
          type="search"
          name="q"
          defaultValue={search}
          maxLength={80}
          placeholder="Search by shop name"
          className="min-w-0 flex-1 rounded-xl border border-emerald-200 px-3 py-2 text-base"
        />
        <button className="rounded-xl bg-emerald-800 px-4 py-2 font-semibold text-white hover:bg-emerald-900">Search</button>
      </form>
      {!directory ? (
        <p>We couldn’t load the stores. Please try again.</p>
      ) : !directory.stores.length ? (
        <p>{search ? "No stores match your search." : "No local stores are available yet."}</p>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {directory.stores.map((shop) => (
              <li key={String(shop._id)} className="min-w-0">
                <LocalStoreCoverCard shop={shop} />
              </li>
            ))}
          </ul>
          {directory.totalPages > 1 && (
            <nav aria-label="Store directory pages" className="mt-6 flex flex-wrap items-center gap-4 text-sm">
              {directory.currentPage > 1 && <Link href={pageHref(directory.currentPage - 1)} className="font-semibold text-emerald-800 underline">Previous</Link>}
              <span>Page {directory.currentPage} of {directory.totalPages}</span>
              {directory.currentPage < directory.totalPages && <Link href={pageHref(directory.currentPage + 1)} className="font-semibold text-emerald-800 underline">Next</Link>}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
