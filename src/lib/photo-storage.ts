import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/public-env";

import { PUBLIC_WIDTHS } from "./photo-process";

// Secret-key storage access. Callers must have checked who is asking.

const PRIVATE = "photo-submissions";
const PUBLIC = "photos";

function storage() {
  // Read when used, not at import, so a missing key can't take down the site.
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set. Photo uploads need it.");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false } })
    .storage;
}

const privateFile = (id: string) => `${id}.jpg`;
const publicFiles = (path: string) => PUBLIC_WIDTHS.map((w) => `${path}@${w}w.jpg`);

export async function savePending(id: string, body: Buffer): Promise<void> {
  const { error } = await storage()
    .from(PRIVATE)
    .upload(privateFile(id), body, { contentType: "image/jpeg" });
  if (error) throw error;
}

export async function readPending(id: string): Promise<Buffer> {
  const { data, error } = await storage().from(PRIVATE).download(privateFile(id));
  if (error) throw error;
  return Buffer.from(await data.arrayBuffer());
}

export async function deletePending(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await storage().from(PRIVATE).remove(ids.map(privateFile));
  if (error) throw error;
}

/** Links to private photos that stop working after an hour. */
export async function pendingUrls(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await storage()
    .from(PRIVATE)
    .createSignedUrls(ids.map(privateFile), 60 * 60);
  if (error) throw error;
  return new Map(ids.flatMap((id, i) => (data[i]?.signedUrl ? [[id, data[i].signedUrl]] : [])));
}

export async function savePublic(
  path: string,
  sizes: Array<{ width: number; body: Buffer }>,
): Promise<void> {
  const bucket = storage().from(PUBLIC);
  await Promise.all(
    sizes.map(async ({ width, body }) => {
      const { error } = await bucket.upload(`${path}@${width}w.jpg`, body, {
        contentType: "image/jpeg",
        upsert: true,
      });
      if (error) throw error;
    }),
  );
}

export async function deletePublic(path: string): Promise<void> {
  const { error } = await storage().from(PUBLIC).remove(publicFiles(path));
  if (error) throw error;
}
