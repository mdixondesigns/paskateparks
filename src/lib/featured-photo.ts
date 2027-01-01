interface ParkPhotoInput {
  name: string;
  heroPhotoPath: string | null;
  photos: readonly { storagePath: string; altText: string | null; caption: string | null }[];
}

/**
 * The one photo that stands for a park: the top of its page, its card and map
 * thumbnails, and the image shown when someone shares the link.
 * parks.hero_photo_path if set, else the first gallery photo.
 */
export function featuredPhoto(park: ParkPhotoInput): { storagePath: string; alt: string } | null {
  const storagePath = park.heroPhotoPath ?? park.photos[0]?.storagePath;
  if (!storagePath) return null;
  const inGallery = park.photos.find((p) => p.storagePath === storagePath);
  return {
    storagePath,
    alt: inGallery?.altText ?? inGallery?.caption ?? `${park.name} hero photo`,
  };
}
