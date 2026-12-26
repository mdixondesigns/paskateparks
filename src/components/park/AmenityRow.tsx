import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { CreditName } from "./CreditName";
import { ResponsiveImage } from "./ResponsiveImage";
import { amenityLabel } from "@/lib/labels";
import type { CommunityAmenity } from "@/lib/amenity-notes";
import { visitorPhotoId } from "@/lib/photos";
import type { ParkWithRelations } from "@/lib/park-query";

type Amenity = ParkWithRelations["amenities"][number];

interface Props {
  type: Amenity["type"];
  /** Missing when we have no record either way. */
  amenity?: Amenity;
  community?: CommunityAmenity;
  /** Where visitors add a photo or note. */
  editHref?: string;
}

// Shared row-header grid — chevron | label | status icon — used whether or
// not a row is expandable, so the status icon always lines up down the list.
const HEADER_GRID = "grid grid-cols-[20px_1fr_28px] items-center gap-2";

// Success/danger colors per VISUAL-DESIGN.md §3 (--lime / --red tokens) —
// hardcoded hex since the CSS custom-property system described there isn't
// wired up yet. Shape (check vs. slashed circle), not just color, carries
// the status per §17 "color is never the only signal".
function StatusIcon({ present, label }: { present: boolean | null; label: string }) {
  if (present === null) {
    return (
      <span role="img" aria-label={`${label}: Not known yet`} className="text-center font-bold">
        ?
      </span>
    );
  }
  // role="img" is load-bearing: a bare <span> has an implicit ARIA role of
  // "generic", which prohibits accessible-name attributes like aria-label
  // (axe-core: "aria-prohibited-attr"). role="img" explicitly allows naming.
  return present ? (
    <span role="img" aria-label={`${label}: Available`}>
      <MaterialIcon name="check" className="size-5 text-[#92C44F]" />
    </span>
  ) : (
    <span role="img" aria-label={`${label}: Not available`}>
      <MaterialIcon name="block" className="size-5 text-[#D9402B]" />
    </span>
  );
}

// D18 amenity row — present (Y/N) + Notes + Photo. All three optional independently:
// e.g. "no onsite shop, but there's a great one nearby — here's a photo" is a valid
// row state per TEST-PLAN.md edge cases.
//
// Rows with notes and/or a photo render as a native <details> accordion —
// collapsed by default, showing just the label + status icon. Rows with
// neither render as a plain static line with no disclosure affordance, since
// there's nothing to disclose. <details>/<summary> needs no JS, so this stays
// a server component.
//
// Visitors' photo and note come from `community`. Their photo wins over ours,
// and counts as proof that the amenity is there.
export function AmenityRow({ type, amenity, community, editHref }: Props) {
  const label = amenityLabel[type];
  const notes = amenity?.notes?.trim();
  const { note, photo } = community ?? {};
  const photoPath = photo?.storagePath ?? amenity?.photoPath?.trim();
  const present = photo ? true : (amenity?.present ?? null);
  const reportId = photo ? visitorPhotoId(photo.storagePath) : null;

  if (!notes && !photoPath && !note && !editHref) {
    return (
      <li className="border-t py-3 first:border-t-0">
        <div className={HEADER_GRID}>
          <span aria-hidden="true" />
          <span className="font-semibold">{label}</span>
          <StatusIcon present={present} label={label} />
        </div>
      </li>
    );
  }

  return (
    <li className="border-t py-3 first:border-t-0">
      <details className="group">
        <summary
          className={`${HEADER_GRID} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
        >
          <MaterialIcon
            name="chevron_right"
            className="size-4 shrink-0 transition-transform group-open:rotate-90"
          />
          <span className="font-semibold">{label}</span>
          <StatusIcon present={present} label={label} />
        </summary>
        {/* Photo + notes render side by side when both are present; either
            one alone spans the full row. */}
        <div className="mt-2 flex gap-3 pl-[28px]">
          {photoPath ? (
            <div className="w-[120px] shrink-0 text-xs text-neutral-600">
              <ResponsiveImage
                storagePath={photoPath}
                alt={`${label} at this park`}
                sizes="120px"
                width={120}
                height={90}
                className="block h-[90px] w-[120px] object-cover"
              />
              {photo?.credit ? (
                <p className="mt-1 break-words">
                  Photo by <CreditName name={photo.credit} instagram={photo.instagram} />
                </p>
              ) : null}
              {reportId ? (
                <a
                  href={`/photos/report/${reportId}`}
                  className="inline-flex min-h-11 items-center underline"
                >
                  Report photo
                </a>
              ) : null}
            </div>
          ) : null}
          <div className="min-w-0 space-y-2 text-sm">
            {notes ? <p className="italic">{notes}</p> : null}
            {note ? (
              <div>
                <p className="break-words whitespace-pre-line">{note.body}</p>
                <p className="mt-1 text-xs text-neutral-600">
                  Updated
                  {note.author ? (
                    <>
                      {" "}
                      by <CreditName name={note.author} instagram={note.instagram} />
                    </>
                  ) : null}
                  ,{" "}
                  {note.updatedAt.toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                    timeZone: "America/New_York",
                  })}
                </p>
              </div>
            ) : null}
            {editHref ? (
              <a href={editHref} className="inline-flex min-h-11 items-center underline">
                {note ? "Update the note or photo" : "Add a photo or note"}
              </a>
            ) : null}
          </div>
        </div>
      </details>
    </li>
  );
}
