import "server-only";

import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";

import { dbPooled as db } from "@/db/pooled";
import { amenityNotes as notes, parks, photoSubmissions, profiles } from "@/db/schema";

import { checkAllowed, isId, QUEUE_PAGE, refresh, type Amenity } from "./photo-submissions";

// One living note per amenity (0010_visitor_contributions.sql). Same rule as
// photo-submissions.ts: callers have already checked who is asking.

export interface CommunityAmenity {
  note?: { body: string; author: string | null; instagram: string | null; updatedAt: Date };
  photo?: { storagePath: string; credit: string | null; instagram: string | null };
}

/** The handle to link credits to, if they asked for that. */
const linkedInstagram = sql<
  string | null
>`CASE WHEN ${profiles.linkInstagram} AND ${profiles.blockedAt} IS NULL THEN ${profiles.instagram} END`;

/** Instagram handles for a park's visitor photos, by submission id. */
export async function photoInstagrams(parkId: number): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: photoSubmissions.id, instagram: linkedInstagram })
    .from(photoSubmissions)
    .innerJoin(profiles, eq(profiles.id, photoSubmissions.userId))
    .where(and(eq(photoSubmissions.parkId, parkId), eq(photoSubmissions.status, "approved")));
  return new Map(rows.flatMap((r) => (r.instagram ? [[r.id, r.instagram] as const] : [])));
}

/** What people have added about each amenity at a park. */
export async function communityAmenities(
  parkId: number,
): Promise<Partial<Record<Amenity, CommunityAmenity>>> {
  const [noteRows, photoRows] = await Promise.all([
    db
      .selectDistinctOn([notes.amenity], {
        amenity: notes.amenity,
        body: notes.body,
        author: profiles.displayName,
        instagram: linkedInstagram,
        decidedAt: notes.decidedAt,
        createdAt: notes.createdAt,
      })
      .from(notes)
      .leftJoin(profiles, eq(profiles.id, notes.userId))
      .where(and(eq(notes.parkId, parkId), eq(notes.status, "approved")))
      .orderBy(notes.amenity, desc(notes.decidedAt)),
    db
      .select({
        amenity: photoSubmissions.amenity,
        storagePath: photoSubmissions.storagePath,
        credit: profiles.displayName,
        instagram: linkedInstagram,
      })
      .from(photoSubmissions)
      .leftJoin(profiles, eq(profiles.id, photoSubmissions.userId))
      .where(
        and(
          eq(photoSubmissions.parkId, parkId),
          eq(photoSubmissions.status, "approved"),
          isNotNull(photoSubmissions.amenity),
        ),
      ),
  ]);

  const result: Partial<Record<Amenity, CommunityAmenity>> = {};
  for (const n of noteRows) {
    result[n.amenity] = {
      note: {
        body: n.body,
        author: n.author,
        instagram: n.instagram,
        updatedAt: n.decidedAt ?? n.createdAt,
      },
    };
  }
  for (const p of photoRows) {
    if (!p.amenity || !p.storagePath) continue;
    result[p.amenity] = {
      ...result[p.amenity],
      photo: { storagePath: p.storagePath, credit: p.credit, instagram: p.instagram },
    };
  }
  return result;
}

/** "live" went straight to the park page; "ok" waits for approval. */
export type NoteResult = "ok" | "live" | "no_park" | "not_allowed" | "too_many";

/**
 * Suggests new wording, or publishes it if we trust the person. Replaces their
 * own waiting suggestion, if any.
 */
export async function submitNote(input: {
  userId: string;
  parkId: number;
  amenity: Amenity;
  body: string;
}): Promise<NoteResult> {
  const { userId, parkId, amenity } = input;
  let slug = "";
  const result = await db.transaction(async (tx): Promise<NoteResult> => {
    const [park] = await tx
      .select({ status: parks.status, slug: parks.slug })
      .from(parks)
      .where(eq(parks.id, parkId));
    if (!park || park.status === "permanently_closed") return "no_park";
    slug = park.slug;

    // Lock first, so two quick saves can't both keep a waiting note.
    const { allowed, trusted } = await checkAllowed(tx, userId, true);
    if (allowed === "not_allowed") return allowed;
    const replaced = await tx
      .delete(notes)
      .where(
        and(
          eq(notes.userId, userId),
          eq(notes.parkId, parkId),
          eq(notes.amenity, amenity),
          eq(notes.status, "pending"),
        ),
      )
      .returning({ id: notes.id });
    // "check" is for photos: a CAPTCHA here would cost them the note they typed.
    if (allowed === "too_many" && replaced.length === 0) return allowed;
    const live = { status: "approved", unchecked: true, decidedAt: new Date() } as const;
    await tx.insert(notes).values(trusted ? { ...input, ...live } : input);
    return trusted ? "live" : "ok";
  });
  if (result === "live") refresh(slug);
  return result;
}

const columns = {
  id: notes.id,
  parkId: notes.parkId,
  amenity: notes.amenity,
  body: notes.body,
  status: notes.status,
  decisionNote: notes.decisionNote,
  createdAt: notes.createdAt,
  decidedAt: notes.decidedAt,
  userId: notes.userId,
  author: profiles.displayName,
  trusted: profiles.trusted,
  instagram: profiles.instagram,
  parkName: parks.name,
  parkSlug: parks.slug,
};

const select = () =>
  db
    .select(columns)
    .from(notes)
    .innerJoin(parks, eq(parks.id, notes.parkId))
    .leftJoin(profiles, eq(profiles.id, notes.userId));

export async function notesByPerson(userId: string) {
  return select().where(eq(notes.userId, userId)).orderBy(desc(notes.createdAt)).limit(100);
}

/**
 * Waiting notes with the wording each would replace, live ones nobody has
 * checked with the wording before each, and recent history.
 */
export async function noteQueue() {
  const [pending, unchecked, recent] = await Promise.all([
    select().where(eq(notes.status, "pending")).orderBy(asc(notes.createdAt)).limit(50),
    select()
      .where(and(eq(notes.status, "approved"), eq(notes.unchecked, true)))
      .orderBy(asc(notes.decidedAt))
      .limit(QUEUE_PAGE),
    select().where(eq(notes.status, "approved")).orderBy(desc(notes.decidedAt)).limit(30),
  ]);
  const parkIds = [...new Set([...pending, ...unchecked].map((n) => n.parkId))];
  const live = parkIds.length
    ? await select()
        .where(and(eq(notes.status, "approved"), inArray(notes.parkId, parkIds)))
        .orderBy(asc(notes.decidedAt))
    : [];
  // Oldest first, so the newest approved version wins.
  const current = new Map(live.map((n) => [`${n.parkId}/${n.amenity}`, n.body]));
  return {
    pending: pending.map((p) => ({
      ...p,
      current: current.get(`${p.parkId}/${p.amenity}`) ?? null,
    })),
    unchecked: unchecked.map((n) => {
      const versions = live.filter((v) => v.parkId === n.parkId && v.amenity === n.amenity);
      const at = versions.findIndex((v) => v.id === n.id);
      return { ...n, previous: versions[at - 1]?.body ?? null };
    }),
    recent,
  };
}

/** The owner looked at these live notes and they're fine. */
export async function markNotesChecked(ids: string[]): Promise<void> {
  const valid = ids.filter(isId);
  if (valid.length === 0) return;
  await db.update(notes).set({ unchecked: false }).where(inArray(notes.id, valid));
}

async function decide(
  id: string,
  from: "pending" | "approved",
  change: {
    status: "approved" | "declined" | "undone";
    body?: string;
    decisionNote?: string | null;
  },
): Promise<void> {
  if (!isId(id)) return;
  const [row] = await db
    .update(notes)
    // Undoing keeps the original date, so the history still reads in order.
    .set(from === "pending" ? { ...change, decidedAt: new Date() } : change)
    .where(and(eq(notes.id, id), eq(notes.status, from)))
    .returning({ parkId: notes.parkId });
  if (!row || change.status === "declined") return;
  const [park] = await db.select({ slug: parks.slug }).from(parks).where(eq(parks.id, row.parkId));
  if (park) refresh(park.slug);
}

export const approveNote = (id: string, body: string) =>
  decide(id, "pending", { status: "approved", body });
export const declineNote = (id: string, decisionNote: string | null) =>
  decide(id, "pending", { status: "declined", decisionNote });
/** Takes a version off the page. The approved one before it shows again. */
export const undoNote = (id: string) => decide(id, "approved", { status: "undone" });
