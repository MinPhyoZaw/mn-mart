import Image from "next/image";
import Link from "next/link";
import NewYearDeliveryPopup from "./NewYearDeliveryPopup";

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
          sizes="(min-width: 1423px) 632px, (min-width: 1024px) 45vw, (min-width: 768px) 81vw, (min-width: 640px) 85vw, 90vw"
          className="h-auto w-full"
        />
      </Link>
      <NewYearDeliveryPopup artwork={artwork} offer={offer} />
    </section>
  );
}
