import Image from "next/image";
import Link from "next/link";

const previewStarts = Date.parse("2026-12-30T00:00:00+06:30");
const promotionEnds = Date.parse("2027-01-02T00:00:00+06:30");
const artwork = "/images/new-year-delivery-banner.webp";
const offer = 'December 31 ရက်နဲ့ January 1 ရက်နေ့မှာ Manaw Mart ကနေ တစ်ကြိမ်တည်း ကျပ် 30000 ကျော်ဖိုး၀ယ်ယူတဲ့ customer တိုင်းအတွက် ပို့ဆောင်ခ "အခမဲ့" ။';

export default function NewYearDeliveryBanner() {
  // The server evaluates the campaign window when the homepage is generated.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  if (now < previewStarts || now >= promotionEnds) return null;

  return (
    <section
      aria-labelledby="new-year-delivery-title"
      className="mx-auto my-3 max-w-5xl overflow-hidden rounded-3xl border border-emerald-100 bg-[#fbf8f7] text-neutral-950 sm:w-[94%] md:w-[90%]"
    >
      <h2 id="new-year-delivery-title" className="sr-only">NewYear Promotion Delivery Free</h2>

      <div className="hidden md:block">
        <p id="new-year-delivery-offer" lang="my" className="sr-only">{offer}</p>
        <Link
          href="/shopping"
          aria-label="Shop now"
          aria-describedby="new-year-delivery-title new-year-delivery-offer"
          className="block focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-emerald-800"
        >
          <Image
            src={artwork}
            alt=""
            width={1650}
            height={751}
            sizes="(min-width: 1265px) 1024px, 81vw"
            className="h-auto w-full"
          />
        </Link>
      </div>

      <div className="md:hidden">
        <div className="relative aspect-[11/10]">
          <Image
            src={artwork}
            alt=""
            fill
            sizes="90vw"
            className="object-cover object-right"
          />
        </div>
        <div className="px-5 pb-6 pt-4">
          <div className="mb-3 flex items-center gap-1.5 font-bold text-emerald-950">
            <Image src="/images/sp-image.png" alt="" width={42} height={34} className="object-contain" />
            Manaw Mart
          </div>
          <p aria-hidden="true" className="font-serif text-2xl font-bold leading-tight text-red-800">
            NewYear Promotion
            <span className="block text-4xl font-bold italic text-emerald-950">Delivery Free</span>
          </p>
          <p lang="my" className="mt-3 text-sm leading-[1.95]">{offer}</p>
          <div className="mt-4 flex w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-amber-500 bg-amber-50 px-3 py-2 text-xs font-bold text-emerald-950">
            <span>DEC 31 – JAN 1</span>
            <span>ORDERS OVER 30,000 MMK</span>
          </div>
          <Link
            href="/shopping"
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-900"
          >
            Shop now
          </Link>
        </div>
      </div>
    </section>
  );
}
