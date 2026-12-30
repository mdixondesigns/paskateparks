import { communityEnabled } from "@/lib/photos";

interface Props {
  parkSlug: string;
  status: string;
  photoCount: number;
}

// Louder on parks with no photos, which is most of them.
// Plain link: a client-side navigation would leave the park modal open on top.
export function AddPhotosLink({ parkSlug, status, photoCount }: Props) {
  if (!communityEnabled || status === "permanently_closed") return null;
  const href = `/park/${parkSlug}/photos`;

  if (photoCount > 0) {
    return (
      <p className="px-4 pb-4">
        <a href={href} className="inline-flex min-h-11 items-center font-medium underline">
          Add photos
        </a>
      </p>
    );
  }
  return (
    <section aria-labelledby="add-photos-heading" className="px-4 py-4">
      <h2 id="add-photos-heading" className="text-lg font-bold">
        No photos of this park yet
      </h2>
      <a
        href={href}
        className="mt-3 flex min-h-11 items-center justify-center rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
      >
        Add the first photo
      </a>
    </section>
  );
}
