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
      className="mx-auto my-3 grid max-w-5xl overflow-hidden rounded-3xl border border-emerald-100 bg-[#f9fbf6] text-neutral-950 sm:w-[94%] sm:grid-cols-[3fr_2fr] md:w-[90%]"
    >
      <div className="relative aspect-[3/2] bg-red-800 sm:order-2 sm:aspect-auto sm:min-h-[360px]">
        <Image
          src="/images/new-year-delivery-banner.webp"
          alt=""
          fill
          sizes="(min-width: 1200px) 410px, (min-width: 640px) 38vw, 90vw"
          className="object-cover object-[center_22%] sm:object-center"
        />
      </div>
      <div className="self-center px-5 py-6 sm:px-8 sm:py-9 lg:px-10">
        <h2 id="new-year-delivery-title" className="text-[clamp(1.8rem,5vw,3.65rem)] font-black leading-[0.98] tracking-tight">
          NewYear Promotion <span className="block text-red-800">Delivery Free</span>
        </h2>
        <p lang="my" className="mt-4 max-w-prose text-sm leading-[1.95] text-neutral-800 sm:text-base">
          December 31 ရက်နဲ့ January 1 ရက်နေ့မှာ Manaw Mart ကနေ တစ်ကြိမ်တည်း ကျပ် 30000 ကျော်ဖိုး၀ယ်ယူတဲ့ customer တိုင်းအတွက် ပိုဆောင်ခ &quot;အခမဲ့&quot; ။
        </p>
        <Link
          href="/shopping"
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-900"
        >
          Shop now
        </Link>
      </div>
    </section>
  );
}
