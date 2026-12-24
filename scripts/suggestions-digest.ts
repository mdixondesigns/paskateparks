/**
 * Weekly summary of what visitors told us, as Markdown on stdout.
 * Run by .github/workflows/suggestions-digest.yml, which opens it as an issue.
 *
 *   DIRECT_URL=… pnpm suggestions:digest      prints nothing if the week was quiet
 *
 * This repo is public, so the output is public. It contains only counts and our
 * own question wording: never names, emails, IPs or anything a visitor typed.
 * Reads the database, never writes to it.
 */

import postgres from "postgres";

import { formatDigest, type DigestRow } from "./suggestions/digest";

async function main() {
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("DIRECT_URL is not set");
  const sql = postgres(url, { max: 1, connection: { default_transaction_read_only: true } });
  try {
    // Every unhandled row for any park that heard something this week, so slow
    // parks build up agreement over time.
    const rows = await sql<DigestRow[]>`
      SELECT s.id, p.slug, p.name AS park, s.change_description AS text, s.reason AS visit
      FROM suggestions s JOIN parks p ON p.id = s.park_id
      WHERE s.status = 'new' AND s.park_id IN (
        SELECT park_id FROM suggestions
        WHERE status = 'new' AND created_at > now() - interval '7 days'
      )
      ORDER BY p.name, s.id`;
    const digest = formatDigest(rows);
    if (digest) console.log(digest);
  } finally {
    await sql.end();
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
