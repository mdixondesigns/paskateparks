import Link from "next/link";

import { ResponsiveImage } from "./ResponsiveImage";
import { placeholderArt } from "@/lib/placeholder-art";

export interface NearbyCardItem {
  /**
   * Optional park id — opts this card into the synced-map click-sync wiring.
   * When set, the rendered <li> gets `data-park-id={id}`; SyncedMapList's
   * scrollToParkId effect uses `querySelector('[data-park-id="..."]')` to
   * find and scroll/flash the card on marker click. /park/[slug] callers
   * (Nearby Parks + Nearby Shops sidebars) leave this undefined — same
   * component, no sync behavior.
   */
  id?: number;
  name: string;
  city?: string | null;
  state?: string | null;
  /**
   * Distance from the viewer in miles. Optional because phase 6 (D6, D1)
   * renders the same card on the homepage in its no-geo state — where there's
   * no origin to measure from. When undefined, the distance pill is omitted.
   */
  distanceMiles?: number;
  href?: string | null;
  thumbStoragePath?: string | null;
  /**
   * Mark this card as LCP-critical so the thumbnail loads eagerly with
   * fetchpriority="high". Used by the homepage list for the first 3 cards
   * above the fold (D9). Park-profile Nearby sections leave this false.
   */
  priority?: boolean;
}

interface Props {
  item: NearbyCardItem;
  /** Which drawing stands in for a missing photo. Default "park". */
  placeholder?: "park" | "shop";
}

// Shared card row used by:
//   • park profile Nearby Parks (section 15) + Nearby Shops (section 16) — phase 4
//   • homepage HomeParkList — phase 6 (D6 list-first)
//
// Renders thumbnail (when present) + name + location + optional distance pill.
// Distance rounded to 1 decimal (consistent with WP audit "0.1 miles away" pattern).
export function NearbyCard({ item, placeholder = "park" }: Props) {
  const location = [item.city, item.state].filter(Boolean).join(", ");
  const inner = (
    <>
      {item.thumbStoragePath ? (
        <ResponsiveImage
          storagePath={item.thumbStoragePath}
          alt={`${item.name} thumbnail`}
          sizes="72px"
          width={72}
          height={72}
          className="rounded-thumb bg-paper-alt block size-18 shrink-0 object-cover"
          loading={item.priority ? "eager" : "lazy"}
          fetchPriority={item.priority ? "high" : undefined}
        />
      ) : (
        <div
          className={`${placeholderArt(item.name)} ${placeholder === "shop" ? "art-shop" : ""} rounded-thumb size-18 shrink-0`}
          aria-hidden="true"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg leading-snug font-bold">{item.name}</p>
        {location ? <p className="text-ink-70 text-base">{location}</p> : null}
      </div>
      {item.distanceMiles !== undefined ? (
        <p
          className="bg-paper-alt shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums"
          aria-label={`${item.distanceMiles.toFixed(1)} miles away`}
        >
          {`${item.distanceMiles.toFixed(1)} mi`}
        </p>
      ) : null}
    </>
  );

  return (
    <li
      className="row-card"
      {...(item.id !== undefined ? { "data-park-id": String(item.id) } : {})}
    >
      {item.href ? (
        <Link href={item.href} className="flex items-center gap-4 p-2.5 pr-4">
          {inner}
        </Link>
      ) : (
        <div className="flex items-center gap-4 p-2.5 pr-4">{inner}</div>
      )}
    </li>
  );
}
