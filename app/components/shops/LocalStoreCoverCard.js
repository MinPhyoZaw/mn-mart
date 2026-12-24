import Image from "next/image";
import Link from "next/link";
import { getItemRoute } from "../../lib/getItemRoute";

function getCoverSource(image) {
  const source = image?.trim();
  return source && (/^\/(?!\/)/.test(source) || /^https:\/\//i.test(source)) ? source : null;
}

export default function LocalStoreCoverCard({ shop }) {
  const cover = getCoverSource(shop.image);

  return (
    <Link
      href={getItemRoute(shop)}
      prefetch={false}
      className="group relative isolate flex aspect-[4/3] min-w-0 items-end overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-800 to-emerald-950 p-4 text-white outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-emerald-200 sm:p-5"
    >
      {cover && (
        <Image
          src={cover}
          alt=""
          fill
          unoptimized={!cover.startsWith("/")}
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 42vw, 72vw"
          className="-z-20 object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
        />
      )}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
      <span className="line-clamp-3 break-words text-lg font-bold leading-snug sm:text-xl">{shop.name}</span>
    </Link>
  );
}
