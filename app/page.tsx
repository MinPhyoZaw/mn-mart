import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Categories from "./components/Categories";
import IOSInstallGuide from "./components/IOSInstallGuide";
import ProductColumn, { fetchProductsByTag } from "./components/ProductColumn";
import ProductCarouselClient from "./components/ProductCarouselClient";
import ShopByBudget from "./components/ShopByBudget";
import PromoBanner from "./components/PromoBanner";
import ShoppingCategoryShowcase from "./components/ShoppingCategoryShowcase";
import TicketAdsSection from "./components/TicketAdsSection";

export const revalidate = 60;

export default async function HomePage() {
  const [latestProducts, featured, underFive, underTen, wholesale] = await Promise.all([
    fetchProductsByTag(undefined, 8),
    fetchProductsByTag("TopPicks", 6),
    fetchProductsByTag(undefined, 6, { maxPrice: 5_000 }),
    fetchProductsByTag(undefined, 6, { maxPrice: 10_000 }),
    fetchProductsByTag(undefined, 6, { wholesale: true }),
  ]);
  const heroProduct = latestProducts.find((product) => product.image);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6">
      <section className={`grid overflow-hidden rounded-3xl bg-emerald-950 text-white ${heroProduct ? "sm:grid-cols-2" : ""}`}>
        <div className="flex flex-col items-start justify-center p-6 sm:p-9 lg:p-12">
          <h1 className="max-w-md text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
            Shop local in Myitkyina
          </h1>
          <p className="mt-3 text-sm leading-6 text-emerald-100 sm:text-base">
            Find everyday essentials, gifts, and new arrivals from local shops.
          </p>
          <a
            href="#shop-products"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-emerald-950 hover:bg-emerald-100"
          >
            Browse products <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>

        {heroProduct?.image && (
          <div className="relative min-h-40 overflow-hidden bg-emerald-900 sm:min-h-72">
            <Image
              src={heroProduct.image}
              alt={heroProduct.name}
              fill
              sizes="(max-width: 639px) 100vw, 50vw"
              priority
              className="object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-5 pb-4 pt-10">
              <p className="truncate font-semibold">{heroProduct.name}</p>
              <p className="mt-1 text-sm">{heroProduct.price.toLocaleString()} MMK</p>
            </div>
          </div>
        )}
      </section>

      <div className="mt-5">
        <ProductCarouselClient products={featured} heading="Featured this week" theme="featured" />
      </div>
      <div id="shop-products" className="scroll-mt-24">
        <ShoppingCategoryShowcase initialProducts={latestProducts} />
      </div>
      <ShopByBudget collections={[
        { ceiling: 5_000, products: underFive },
        { ceiling: 10_000, products: underTen },
      ].filter(({ products }) => products.length > 0)} />
      <div className="mt-5">
        <ProductCarouselClient products={wholesale} heading="Wholesale offers" theme="offers" />
      </div>
      <ProductColumn tagName="RecomendedForYou" title="Recommended products" limit={6} />

      <div className="mt-4 flex justify-center">
        <Link href="/shops" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-200 bg-white px-5 font-semibold text-emerald-900 hover:bg-emerald-50">
          Browse local shops <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>

      <Categories includeShopping={false} />
      <TicketAdsSection />
      <PromoBanner />
      <div className="mx-auto w-[96%] py-8">
        <IOSInstallGuide />
      </div>
    </div>
  );
}
