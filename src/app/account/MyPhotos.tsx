import { redirect } from "next/navigation";

import { buildPhotoUrl } from "@/components/park/ResponsiveImage";
import { amenityLabel } from "@/lib/labels";
import { deleteOwnPhoto, photosByPerson } from "@/lib/photo-submissions";
import { createClient } from "@/lib/supabase/server";

const STATUS = {
  pending: "Waiting for approval",
  approved: "On the site",
  declined: "Not used",
  removed: "Taken down",
  replaced: "Replaced by a newer photo",
} as const;

async function deleteAction(formData: FormData): Promise<void> {
  "use server";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  await deleteOwnPhoto(data.claims.sub, String(formData.get("id")));
  redirect("/account");
}

export async function MyPhotos({ userId }: { userId: string }) {
  const photos = await photosByPerson(userId);
  if (photos.length === 0) return null;

  return (
    <section aria-labelledby="my-photos" className="mt-8 border-t border-neutral-200 pt-6">
      <h2 id="my-photos" className="mb-4 text-lg font-bold">
        My photos
      </h2>
      <ul role="list" className="flex flex-col gap-4">
        {photos.map((photo) => {
          const src =
            photo.status === "approved" && photo.storagePath
              ? buildPhotoUrl(photo.storagePath, 400)
              : photo.pendingUrl;
          return (
            <li key={photo.id} className="flex gap-3">
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- same reason as ResponsiveImage
                <img
                  src={src}
                  alt={photo.caption ?? `Your photo of ${photo.parkName}`}
                  className="size-20 shrink-0 rounded object-cover"
                />
              ) : null}
              <div className="min-w-0 text-sm">
                <a href={`/park/${photo.parkSlug}`} className="font-semibold underline">
                  {photo.parkName}
                </a>
                {photo.amenity ? <p>{amenityLabel[photo.amenity]}</p> : null}
                <p>{STATUS[photo.status]}</p>
                {photo.decisionNote ? (
                  <p className="text-neutral-600">{photo.decisionNote}</p>
                ) : null}
                {src ? (
                  <form action={deleteAction}>
                    <input type="hidden" name="id" value={photo.id} />
                    <button
                      type="submit"
                      aria-label={`Delete photo of ${photo.parkName}`}
                      className="min-h-11 underline"
                    >
                      Delete
                    </button>
                  </form>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
