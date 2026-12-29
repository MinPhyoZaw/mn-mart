import Image from "next/image";
import Link from "next/link";

const previewStarts = Date.parse("2026-12-30T00:00:00+06:30");
const promotionEnds = Date.parse("2027-01-02T00:00:00+06:30");

export default function NewYearDeliveryBanner() {
  // The server evaluates the campaign window when the homepage is generated.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  if (now < previewStarts || now >= promotionEnds) return null;

  return (
    <section
      aria-labelledby="new-year-delivery-title"
      className="relative isolate mx-auto my-3 max-w-5xl overflow-hidden rounded-3xl bg-[#092b23] text-white sm:w-[94%] md:w-[90%]"
    >
      <div className="absolute inset-0 -z-10">
        <Image
          src="/images/new-year-delivery-banner.webp"
          alt=""
          fill
          sizes="(min-width: 1200px) 1024px, 90vw"
          className="object-cover object-right"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#092b23] via-[#092b23]/95 to-[#092b23]/55 sm:via-[#092b23]/90 sm:to-transparent" />
      </div>
      <div className="px-5 py-7 sm:max-w-[65%] sm:px-8 sm:py-9">
        <h2 id="new-year-delivery-title" className="text-balance text-2xl font-extrabold tracking-tight text-amber-100 sm:text-4xl">
          NewYear Promotion Delivery Free
        </h2>
        <p lang="my" className="mt-3 text-sm leading-[1.95] text-white sm:text-base">
          December 31 ရက်နဲ့ January 1 ရက်နေ့မှာ Manaw Mart ကနေ တစ်ကြိမ်တည်း ကျပ် 30000 ကျော်ဖိုး၀ယ်ယူတဲ့ customer တိုင်းအတွက် ပိုဆောင်ခ &quot;အခမဲ့&quot; ။
        </p>
        <Link
          href="/shopping"
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-amber-100 px-5 text-sm font-semibold text-emerald-950 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Shop now
        </Link>
      </div>
    </section>
  );
}
