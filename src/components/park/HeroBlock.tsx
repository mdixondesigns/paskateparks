import { ResponsiveImage } from "./ResponsiveImage";
import { placeholderArt } from "@/lib/placeholder-art";
import type { ParkWithRelations } from "@/lib/park-query";

interface Props {
  park: ParkWithRelations;
}

// Section 1 — hero. Photo (first park_photos by sort_order) + city/state eyebrow
// + park name (H1, the only one on the page) + EST year pill + renovated tag.
// Per D9 the hero contains photo + city/state + name + established year only.
// Parks without a photo get a short drawn band instead (VISUAL-DESIGN.md §11).
export function HeroBlock({ park }: Props) {
  // Prefer a purpose-shot panorama (parks.hero_photo_path); fall back to the
  // first gallery photo, which is also the map marker/popup thumbnail. When a
  // dedicated panorama is set it carries no caption/credit of its own, so the
  // alt is the generic hero label; the fallback keeps the gallery photo's alt.
  const galleryLead = park.photos[0];
  const heroStoragePath = park.heroPhotoPath ?? galleryLead?.storagePath ?? null;
  const heroAlt = park.heroPhotoPath
    ? `${park.name} hero photo`
    : (galleryLead?.altText ?? galleryLead?.caption ?? `${park.name} hero photo`);
  const renovationYears = park.renovations.map((r) => r.year);

  return (
    <header className="px-4 pt-4 pb-3">
      {heroStoragePath ? (
        <div className="rounded-card bg-paper-alt relative mb-6 overflow-hidden">
          <ResponsiveImage
            storagePath={heroStoragePath}
            alt={heroAlt}
            sizes="(max-width: 768px) 100vw, 720px"
            loading="eager"
            fetchPriority="high"
            // Lock the hero to a fixed landscape box so a portrait source can't
            // blow the height out and push the profile down: 3:2 on mobile, 16:9
            // (1920x1080) on desktop. object-cover crops the source to fit.
            className="block aspect-[3/2] w-full object-cover md:aspect-video"
          />
          <div className="ply absolute inset-x-0 bottom-0" aria-hidden="true" />
        </div>
      ) : (
        <div
          className={`${placeholderArt(park.name)} art-scene rounded-card mb-6 h-44 sm:h-56`}
          aria-hidden="true"
        >
          <div className="ply absolute inset-x-0 bottom-0" />
        </div>
      )}
      <p className="eyebrow">
        {park.city}, {park.state}
      </p>
      <h1 className="page-title mt-1">{park.name}</h1>
      {park.alias ? <p className="text-ink-70 mt-2">Also known as {park.alias}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
        {park.establishedYear ? (
          <span aria-label={`Established ${park.establishedYear}`} className="chip gap-2 font-bold">
            <span className="wheel text-cyan" aria-hidden="true" />
            EST. {park.establishedYear}
          </span>
        ) : null}
        {renovationYears.length > 0 ? (
          <span
            aria-label={`Renovated in ${renovationYears.join(", ")}`}
            className="chip gap-2 font-bold"
          >
            <span className="wheel text-pink" aria-hidden="true" />
            Renovated {renovationYears.join(", ")}
          </span>
        ) : null}
      </div>
    </header>
  );
}
