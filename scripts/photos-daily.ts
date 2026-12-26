/**
 * Daily photo housekeeping. Run by .github/workflows/photos-daily.yml.
 *
 *   DIRECT_URL=… NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… pnpm photos:daily
 *
 *   1. Deletes private files with no waiting photo behind them: leftovers from a
 *      failed upload or a deleted account.
 *   2. Prints a reminder as Markdown if photos or notes need a look.
 *
 * This repo is public, so the reminder has counts only: no names or captions.
 */

import postgres from "postgres";

const BUCKET = "photo-submissions";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function main() {
  const sql = postgres(required("DIRECT_URL"), { max: 1 });
  const url = required("NEXT_PUBLIC_SUPABASE_URL");
  const key = required("SUPABASE_SECRET_KEY");
  try {
    // An hour's grace: files are saved just before their row.
    const strays = await sql<{ name: string }[]>`
      SELECT o.name FROM storage.objects o
      WHERE o.bucket_id = ${BUCKET} AND o.created_at < now() - interval '1 hour'
        AND NOT EXISTS (
          SELECT 1 FROM photo_submissions s
          WHERE s.status = 'pending' AND s.id::text || '.jpg' = o.name
        )
      LIMIT 1000`;
    if (strays.length > 0) {
      const res = await fetch(`${url}/storage/v1/object/${BUCKET}`, {
        method: "DELETE",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefixes: strays.map((s) => s.name) }),
      });
      if (!res.ok) throw new Error(`cleanup: HTTP ${res.status} ${await res.text()}`);
      console.error(`Deleted ${strays.length} leftover private file(s).`);
    }

    const [n] = await sql<
      {
        waiting: number;
        reported: number;
        unchecked: number;
        notes: number;
        uncheckedNotes: number;
      }[]
    >`
      SELECT count(*) FILTER (WHERE status = 'pending')::int AS waiting,
             count(*) FILTER (WHERE status = 'approved' AND reported_at IS NOT NULL)::int AS reported,
             count(*) FILTER (WHERE status = 'approved' AND unchecked)::int AS unchecked,
             (SELECT count(*)::int FROM amenity_notes WHERE status = 'pending') AS notes,
             (SELECT count(*)::int FROM amenity_notes
              WHERE status = 'approved' AND unchecked) AS "uncheckedNotes"
      FROM photo_submissions`;
    if (n && n.waiting + n.reported + n.unchecked + n.notes + n.uncheckedNotes > 0) {
      console.log(
        `- Photos waiting: ${n.waiting}\n- Notes waiting: ${n.notes}\n- Photos live but not checked: ${n.unchecked}\n- Notes live but not checked: ${n.uncheckedNotes}\n- Photos reported: ${n.reported}\n`,
      );
      console.log("Review them at https://paskateparks.com/admin/photos, then close this issue.");
    }
  } finally {
    await sql.end();
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
