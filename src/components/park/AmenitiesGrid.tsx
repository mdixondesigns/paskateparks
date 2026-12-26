import { AmenityRow } from "./AmenityRow";
import type { ParkWithRelations } from "@/lib/park-query";

interface Props {
  amenities: ParkWithRelations["amenities"];
  /** Photos and notes from visitors. Undefined until launch (src/lib/photos.ts). */
  community?: ParkWithRelations["community"];
  /** Set when visitors can add to this park. */
  editSlug?: string;
}

// Section 7 — amenities per D18. Hides silently when no amenity rows.
// Renders rows in a stable canonical order so the same park always shows the
// same order across pages.
//
// With `community`, all seven rows show, even ones we know nothing about, so
// people can fill the gaps.
const ORDER = [
  "bathroom",
  "drinking_water",
  "lights",
  "parking",
  "spectator_area",
  "onsite_shop",
  "equipment_rentals",
] as const;

export function AmenitiesGrid({ amenities, community, editSlug }: Props) {
  const rows = ORDER.flatMap((type) => {
    const amenity = amenities.find((a) => a.type === type);
    const extra = community?.[type];
    return amenity || extra || (community && editSlug) ? [{ type, amenity, extra }] : [];
  });
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="amenities-heading" className="px-4 py-4">
      <h2 id="amenities-heading" className="text-xs font-bold tracking-wider uppercase">
        Amenities
      </h2>
      <ul role="list" className="mt-2">
        {rows.map(({ type, amenity, extra }) => (
          <AmenityRow
            key={type}
            type={type}
            amenity={amenity}
            community={extra}
            editHref={community && editSlug ? `/park/${editSlug}/amenity/${type}` : undefined}
          />
        ))}
      </ul>
    </section>
  );
}
