import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { LimitMessage } from "@/components/site/LimitMessage";
import { SignInFirst } from "@/components/site/SignInFirst";
import { dbPooled } from "@/db/pooled";
import { amenityType, parks } from "@/db/schema";
import { communityAmenities, submitNote } from "@/lib/amenity-notes";
import { contributorId } from "@/lib/contributor";
import { amenityLabel } from "@/lib/labels";
import { cleanText, MAX_NOTE } from "@/lib/photos";

import { UploadForm } from "../../photos/UploadForm";

export const metadata: Metadata = {
  title: "Add a photo or note | Pennsylvania Skateparks",
  robots: { index: false },
};

interface PageProps {
  params: Promise<{ slug: string; type: string }>;
  searchParams: Promise<{ note?: string }>;
}

const NOTE_COPY: Record<string, string> = {
  ok: "Thanks! We'll check your note before it goes on the park page.",
  live: "Thanks! Your note is on the park page now.",
  empty: "Write a note first.",
  no_park: "This park can't take notes right now.",
};

async function find(slug: string, type: string) {
  const amenity = amenityType.enumValues.find((a) => a === type);
  if (!amenity) return null;
  const [park] = await dbPooled
    .select({ id: parks.id, name: parks.name, status: parks.status })
    .from(parks)
    .where(eq(parks.slug, slug))
    .limit(1);
  return park && park.status !== "permanently_closed" ? { park, amenity } : null;
}

async function noteAction(formData: FormData): Promise<void> {
  "use server";
  const slug = String(formData.get("slug"));
  const found = await find(slug, String(formData.get("type")));
  if (!found) notFound();
  const userId = await contributorId();
  if (!userId) redirect("/login");
  const body = cleanText(formData.get("body"), MAX_NOTE);
  const result = body
    ? await submitNote({ userId, parkId: found.park.id, amenity: found.amenity, body })
    : "empty";
  redirect(`/park/${encodeURIComponent(slug)}/amenity/${found.amenity}?note=${result}`);
}

export default async function AmenityPage({ params, searchParams }: PageProps) {
  const { slug, type } = await params;
  const { note: noteResult } = await searchParams;
  const found = await find(slug, type);
  if (!found) notFound();
  const { park, amenity } = found;
  const label = amenityLabel[amenity];
  const signedIn = (await contributorId()) !== null;
  const current = signedIn ? (await communityAmenities(park.id))[amenity]?.note?.body : undefined;
  const message =
    noteResult === "too_many" || noteResult === "not_allowed" ? (
      <LimitMessage reason={noteResult} />
    ) : (
      NOTE_COPY[noteResult ?? ""]
    );

  return (
    <main id="main" className="mx-auto w-full max-w-md px-4 py-10">
      <a href={`/park/${slug}`} className="text-sm underline">
        Back to {park.name}
      </a>
      <h1 className="mt-4 mb-6 text-2xl font-extrabold tracking-tight">
        {label} at {park.name}
      </h1>
      {!signedIn ? (
        <SignInFirst
          next={`/park/${slug}/amenity/${amenity}`}
          label="Sign in to add a photo or note"
        />
      ) : (
        <>
          <section aria-labelledby="note-heading">
            <h2 id="note-heading" className="mb-2 text-lg font-bold">
              Community note
            </h2>
            {message ? (
              <p
                role={noteResult === "ok" || noteResult === "live" ? "status" : "alert"}
                className="mb-3 font-medium"
              >
                {message}
              </p>
            ) : null}
            <form action={noteAction} className="flex flex-col gap-3">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="type" value={amenity} />
              <div>
                <label htmlFor="body" className="mb-1 block text-sm">
                  {current
                    ? "This is on the park page now. Fix or add to it."
                    : "What would you tell someone visiting for the first time?"}
                </label>
                <textarea
                  id="body"
                  name="body"
                  rows={4}
                  required
                  maxLength={MAX_NOTE}
                  defaultValue={current}
                  className="w-full rounded-lg border border-neutral-500 px-3 py-2 text-base"
                />
              </div>
              <button
                type="submit"
                className="min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
              >
                Send note
              </button>
            </form>
          </section>
          <section aria-labelledby="photo-heading" className="mt-10">
            <h2 id="photo-heading" className="mb-2 text-lg font-bold">
              Photo
            </h2>
            <p className="mb-3 text-sm text-neutral-600">
              {amenity === "bathroom"
                ? "Show the outside of the building only. Never take photos inside a bathroom."
                : "It shows next to this amenity, not in the main gallery."}
            </p>
            <UploadForm parkId={park.id} amenity={amenity} />
          </section>
        </>
      )}
    </main>
  );
}
