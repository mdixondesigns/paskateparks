import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SignInFirst } from "@/components/site/SignInFirst";
import { dbPooled } from "@/db/pooled";
import { parks } from "@/db/schema";
import { contributorId } from "@/lib/contributor";

import { UploadForm } from "./UploadForm";

export const metadata: Metadata = {
  title: "Add photos | Pennsylvania Skateparks",
  robots: { index: false },
};

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function AddPhotosPage({ params }: PageProps) {
  const { slug } = await params;
  const [park] = await dbPooled
    .select({ id: parks.id, name: parks.name, status: parks.status })
    .from(parks)
    .where(eq(parks.slug, slug))
    .limit(1);
  if (!park || park.status === "permanently_closed") notFound();

  const signedIn = (await contributorId()) !== null;

  return (
    <main id="main" className="mx-auto w-full max-w-md px-4 py-10">
      <a href={`/park/${slug}`} className="text-sm underline">
        Back to {park.name}
      </a>
      <h1 className="mt-4 mb-2 text-2xl font-extrabold tracking-tight">
        Add photos of {park.name}
      </h1>
      <ul className="mb-6 list-disc pl-5 text-sm text-neutral-600">
        <li>Show the park: ramps, rails, the whole layout.</li>
        <li>No close-ups of other people&apos;s children.</li>
        <li>
          Your display name goes with your photos. If you&apos;re new, we check them before they go
          on the site.
        </li>
      </ul>
      {signedIn ? (
        <UploadForm parkId={park.id} />
      ) : (
        <SignInFirst next={`/park/${slug}/photos`} label="Sign in to add photos" />
      )}
    </main>
  );
}
