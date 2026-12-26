import "server-only";

import { and, asc, desc, eq, isNotNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { dbPooled as db } from "@/db/pooled";
import {
  amenityNotes,
  parkAmenities,
  parkPhotos,
  parks,
  photoSubmissions as subs,
  profiles,
} from "@/db/schema";

import { cleanPhoto, publicSizes } from "./photo-process";
import {
  deletePending,
  deletePublic,
  pendingUrls,
  readPending,
  savePending,
  savePublic,
} from "./photo-storage";
import { allowance, visitorPhotoPath, type Allowance } from "./photos";
import { captchaOn } from "./turnstile";

// Everything that changes a visitor photo. These functions use the secret-key
// clients and do NOT check who is asking: callers pass a verified user id, or
// call requireAdmin() first.
//
// Order of work: the database decides, inside a transaction, and files follow.
// A crash in between can leave a stray private file (the daily job removes
// those), but no unapproved photo is ever listed on the site.

export type Amenity = (typeof parkAmenities.type.enumValues)[number];
export type Db = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Postgres throws on a malformed uuid, so check what comes from a form. */
export const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

export function refresh(slug: string) {
  // Production also refreshes through the park_photos webhook.
  revalidatePath(`/park/${slug}`);
  revalidatePath("/");
}

// ── Uploader ─────────────────────────────────────────────────────────────────

export type SubmitResult = Allowance | "not_image" | "no_park";

/** Whether someone may add another photo or note right now. */
export async function checkAllowed(tx: Db, userId: string, lock: boolean): Promise<Allowance> {
  // Locking the person's row makes simultaneous requests count one at a time.
  const query = tx.select().from(profiles).where(eq(profiles.id, userId));
  const [person] = await (lock ? query.for("update") : query);
  if (!person?.onboardedAt) return "not_allowed";

  const tally = async (table: typeof subs | typeof amenityNotes) => {
    const [row] = await tx
      .select({
        today: sql<number>`(count(*) FILTER (WHERE ${table.createdAt} > now() - interval '1 day'))::int`,
        approved: sql<number>`(count(*) FILTER (WHERE ${table.status} IN ('approved', 'replaced')))::int`,
      })
      .from(table)
      .where(eq(table.userId, userId));
    return row ?? { today: 0, approved: 0 };
  };
  const photos = await tally(subs);
  const notes = await tally(amenityNotes);
  return allowance({
    blocked: person.blockedAt !== null,
    trusted: person.trustedAt !== null,
    approved: photos.approved + notes.approved,
    today: photos.today + notes.today,
    checked: Date.now() - (person.humanCheckedAt?.getTime() ?? 0) < 24 * 60 * 60 * 1000,
    captchaOn: captchaOn(),
  });
}

export async function submitPhoto(input: {
  userId: string;
  parkId: number;
  amenity: Amenity | null;
  caption: string | null;
  file: Buffer;
}): Promise<SubmitResult> {
  const { userId, parkId, amenity, caption } = input;

  // Cheap checks before the expensive image work.
  const early = await checkAllowed(db, userId, false);
  if (early !== "ok") return early;
  const [park] = await db
    .select({ status: parks.status })
    .from(parks)
    .where(eq(parks.id, parkId))
    .limit(1);
  if (!park || park.status === "permanently_closed") return "no_park";

  const clean = await cleanPhoto(input.file);
  if (!clean) return "not_image";

  const id = crypto.randomUUID();
  await savePending(id, clean);
  let result: SubmitResult | undefined;
  try {
    result = await db.transaction(async (tx) => {
      const allowed = await checkAllowed(tx, userId, true);
      if (allowed === "ok") await tx.insert(subs).values({ id, userId, parkId, amenity, caption });
      return allowed;
    });
    return result;
  } finally {
    if (result !== "ok") await deletePending([id]);
  }
}

const listColumns = {
  id: subs.id,
  status: subs.status,
  caption: subs.caption,
  amenity: subs.amenity,
  storagePath: subs.storagePath,
  decisionNote: subs.decisionNote,
  createdAt: subs.createdAt,
  reportedAt: subs.reportedAt,
  reportNote: subs.reportNote,
  userId: subs.userId,
  parkName: parks.name,
  parkSlug: parks.slug,
};

async function withPendingUrls<T extends { id: string; status: string }>(rows: T[]) {
  const urls = await pendingUrls(rows.filter((r) => r.status === "pending").map((r) => r.id));
  return rows.map((r) => ({ ...r, pendingUrl: urls.get(r.id) ?? null }));
}

export async function photosByPerson(userId: string) {
  const rows = await db
    .select(listColumns)
    .from(subs)
    .innerJoin(parks, eq(parks.id, subs.parkId))
    .where(eq(subs.userId, userId))
    .orderBy(desc(subs.createdAt))
    .limit(100);
  return withPendingUrls(rows);
}

/** Someone deleting their own photo, waiting or live. */
export async function deleteOwnPhoto(userId: string, id: string): Promise<void> {
  if (!isId(id)) return;
  const deleted = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ status: subs.status, storagePath: subs.storagePath, slug: parks.slug })
      .from(subs)
      .innerJoin(parks, eq(parks.id, subs.parkId))
      .where(and(eq(subs.id, id), eq(subs.userId, userId)))
      .for("update", { of: subs });
    if (!row || (row.status !== "pending" && row.status !== "approved")) return null;
    if (row.storagePath) await unpublish(tx, row.storagePath);
    await tx.delete(subs).where(eq(subs.id, id));
    // Before the commit: if the files can't be deleted, nothing changes and they can retry.
    if (row.storagePath) await deletePublic(row.storagePath);
    return row;
  });
  if (!deleted) return;
  if (deleted.storagePath) refresh(deleted.slug);
  else await deletePending([id]);
}

async function unpublish(tx: Db, storagePath: string) {
  await tx.delete(parkPhotos).where(eq(parkPhotos.storagePath, storagePath));
  await tx.update(parks).set({ heroPhotoPath: null }).where(eq(parks.heroPhotoPath, storagePath));
}

// ── Anyone ───────────────────────────────────────────────────────────────────

/** Flags a live visitor photo for the owner. Unknown ids are ignored. */
export async function reportPhoto(id: string, note: string | null): Promise<void> {
  if (!isId(id)) return;
  await db
    .update(subs)
    .set({
      reportedAt: sql`coalesce(${subs.reportedAt}, now())`,
      reportNote: note ?? sql`${subs.reportNote}`,
    })
    .where(and(eq(subs.id, id), eq(subs.status, "approved")));
}

// ── Owner ────────────────────────────────────────────────────────────────────

/** How many waiting photos the approval page shows at once, oldest first. */
export const QUEUE_PAGE = 50;

export async function reviewQueue() {
  const base = () =>
    db
      .select({ ...listColumns, uploader: profiles.displayName, trustedAt: profiles.trustedAt })
      .from(subs)
      .innerJoin(parks, eq(parks.id, subs.parkId))
      .leftJoin(profiles, eq(profiles.id, subs.userId));
  const [pending, reported, blocked] = await Promise.all([
    base().where(eq(subs.status, "pending")).orderBy(asc(subs.createdAt)).limit(QUEUE_PAGE),
    base()
      .where(and(eq(subs.status, "approved"), isNotNull(subs.reportedAt)))
      .orderBy(asc(subs.reportedAt)),
    db
      .select({ id: profiles.id, name: profiles.displayName })
      .from(profiles)
      .where(isNotNull(profiles.blockedAt)),
  ]);
  return { pending: await withPendingUrls(pending), reported, blocked };
}

export async function approvePhoto(
  id: string,
  edits: { caption: string | null; credit: string | null; altText: string | null },
): Promise<void> {
  const [row] = await db
    .select({ slug: parks.slug })
    .from(subs)
    .innerJoin(parks, eq(parks.id, subs.parkId))
    .where(and(eq(subs.id, id), eq(subs.status, "pending")));
  if (!row) return; // already handled, or the uploader deleted it

  const path = visitorPhotoPath(row.slug, id);
  await savePublic(path, await publicSizes(await readPending(id)));

  const approved = await db.transaction(async (tx) => {
    const [sub] = await tx
      .update(subs)
      .set({
        status: "approved",
        storagePath: path,
        caption: edits.caption,
        decidedAt: new Date(),
      })
      .where(and(eq(subs.id, id), eq(subs.status, "pending")))
      .returning({ parkId: subs.parkId, amenity: subs.amenity });
    if (!sub) return null;
    if (sub.amenity) return replaceOlder(tx, id, sub.parkId, sub.amenity);
    await tx.insert(parkPhotos).values({
      parkId: sub.parkId,
      storagePath: path,
      ...edits,
      sortOrder: sql`(SELECT coalesce(max(sort_order), -1) + 1 FROM park_photos WHERE park_id = ${sub.parkId})`,
    });
    return [];
  });

  if (approved) {
    refresh(row.slug);
    await deletePending([id]);
    for (const old of approved) await deletePublic(old);
    return;
  }
  // Someone else got there first. Keep the files only if it was an approval.
  const [now] = await db.select({ status: subs.status }).from(subs).where(eq(subs.id, id));
  if (now?.status !== "approved") await deletePublic(path);
}

/** One photo per amenity: retires the earlier one. Returns files to delete. */
async function replaceOlder(tx: Db, id: string, parkId: number, amenity: Amenity) {
  const older = and(
    eq(subs.parkId, parkId),
    eq(subs.amenity, amenity),
    eq(subs.status, "approved"),
    ne(subs.id, id),
  );
  const rows = await tx.select({ path: subs.storagePath }).from(subs).where(older).for("update");
  await tx
    .update(subs)
    .set({ status: "replaced", storagePath: null, reportedAt: null, reportNote: null })
    .where(older);
  return rows.flatMap((r) => r.path ?? []);
}

export async function declinePhoto(id: string, note: string | null): Promise<void> {
  const declined = await db
    .update(subs)
    .set({ status: "declined", decisionNote: note, decidedAt: new Date() })
    .where(and(eq(subs.id, id), eq(subs.status, "pending")))
    .returning({ id: subs.id });
  await deletePending(declined.map((d) => d.id));
}

export async function takeDownPhoto(id: string, note: string | null): Promise<void> {
  const removed = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ path: subs.storagePath, slug: parks.slug })
      .from(subs)
      .innerJoin(parks, eq(parks.id, subs.parkId))
      .where(and(eq(subs.id, id), eq(subs.status, "approved")))
      .for("update", { of: subs });
    if (!row?.path) return null;
    await unpublish(tx, row.path);
    await tx
      .update(subs)
      .set({ status: "removed", decisionNote: note, storagePath: null, decidedAt: new Date() })
      .where(eq(subs.id, id));
    await deletePublic(row.path); // before the commit, as in deleteOwnPhoto
    return row.slug;
  });
  if (removed) refresh(removed);
}

/** The owner looked at a reported photo and it's fine. */
export async function dismissReport(id: string): Promise<void> {
  await db.update(subs).set({ reportedAt: null, reportNote: null }).where(eq(subs.id, id));
}

/** Stops someone adding anything, and declines whatever they have waiting. */
export async function blockPerson(userId: string): Promise<void> {
  const declined = await db.transaction(async (tx) => {
    await tx
      .update(profiles)
      .set({ blockedAt: new Date(), trustedAt: null })
      .where(eq(profiles.id, userId));
    await tx
      .update(amenityNotes)
      .set({ status: "declined", decidedAt: new Date() })
      .where(and(eq(amenityNotes.userId, userId), eq(amenityNotes.status, "pending")));
    return tx
      .update(subs)
      .set({ status: "declined", decidedAt: new Date() })
      .where(and(eq(subs.userId, userId), eq(subs.status, "pending")))
      .returning({ id: subs.id });
  });
  await deletePending(declined.map((d) => d.id));
}

export async function unblockPerson(userId: string): Promise<void> {
  await db.update(profiles).set({ blockedAt: null }).where(eq(profiles.id, userId));
}

/** Lifts the daily limits. Their photos and notes still wait for approval. */
export async function trustPerson(userId: string): Promise<void> {
  await db.update(profiles).set({ trustedAt: new Date() }).where(eq(profiles.id, userId));
}

/** Live visitor photos, newest first, so any of them can be taken down. */
export async function recentlyApproved() {
  return db
    .select({ ...listColumns, uploader: profiles.displayName, trustedAt: profiles.trustedAt })
    .from(subs)
    .innerJoin(parks, eq(parks.id, subs.parkId))
    .leftJoin(profiles, eq(profiles.id, subs.userId))
    .where(eq(subs.status, "approved"))
    .orderBy(desc(subs.decidedAt))
    .limit(30);
}
