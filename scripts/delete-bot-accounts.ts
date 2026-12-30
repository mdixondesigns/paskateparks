/**
 * Delete accounts that bots made through the old password sign-up.
 *
 *   pnpm accounts:clean                   # staging, preview only
 *   pnpm accounts:clean --delete          # staging, delete after you confirm
 *   pnpm accounts:clean --prod            # production, preview only
 *   pnpm accounts:clean --prod --delete   # production, delete after you confirm
 *
 * A bot account has a display name of 14 or more random mixed-case letters.
 * It is kept anyway if its owner finished the welcome step or has any photo or
 * note, whatever its status.
 *
 * Deleting an auth.users row also deletes its sign-in methods, sessions and
 * profile (ON DELETE CASCADE). There is no undo. forget_contributor (0010) runs
 * too, but has nothing to do here: accounts with photos or notes are kept.
 *
 * Connection details come only from .env.local or .env.production.local, never
 * from the shell, so a leftover variable can't change the target.
 */

import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { parse } from "dotenv";
import postgres from "postgres";

const PROD_REF = "djhuxetdljryleztkdrp";
const STAGING_REF = "muxnketuxyvejmodrnum";

interface Account {
  id: string;
  name: string | null;
  email: string | null;
  joined: string;
  welcomed: boolean;
  contributed: boolean;
  botName: boolean;
}

const isBot = (a: Account) => a.botName && !a.welcomed && !a.contributed;

/** Every account, or only `ids`. */
const readAccounts = (sql: postgres.ISql, ids: string[] | null = null) => sql<Account[]>`
  SELECT u.id, p.display_name AS name, u.email, u.created_at::date::text AS joined,
         p.onboarded_at IS NOT NULL AS welcomed,
         EXISTS (SELECT 1 FROM public.photo_submissions s WHERE s.user_id = u.id)
           OR EXISTS (SELECT 1 FROM public.amenity_notes n WHERE n.user_id = u.id) AS contributed,
         coalesce(p.display_name ~ '^[A-Za-z]{14,}$' AND p.display_name ~ '[a-z][A-Z]', false)
           AS "botName"
  FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
  WHERE ${ids}::uuid[] IS NULL OR u.id = ANY(${ids}::uuid[])
  ORDER BY u.created_at`;

const maskEmail = (email: string | null) => email?.replace(/^(.).*@/, "$1***@") ?? "(none)";
const capitals = (a: Account) => a.name?.match(/[A-Z]/g)?.length ?? 0;

function keepReason(a: Account): string {
  const reasons = [
    a.welcomed && "finished welcome",
    a.contributed && "has a photo or note",
    !a.botName && "name doesn't look like a bot's",
  ];
  return reasons.filter(Boolean).join(", ");
}

function connect(prod: boolean) {
  const file = prod ? ".env.production.local" : ".env.local";
  const url = parse(readFileSync(file)).DIRECT_URL;
  if (!url) throw new Error(`DIRECT_URL is not set in ${file}`);
  // Supabase pooler usernames are postgres.<project ref>.
  const ref = new URL(url).username.split(".")[1];
  const expected = prod ? PROD_REF : STAGING_REF;
  if (ref !== expected) throw new Error(`${file} points at "${ref}", expected "${expected}"`);
  console.log(`Project: ${prod ? "PRODUCTION (paskateparks-prod)" : "staging"}, ${ref}\n`);
  return postgres(url, { max: 1, prepare: false });
}

async function confirm(phrase: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  // If input ends without an answer, readline would otherwise wait forever.
  const closed = new Promise<string>((resolve) => rl.once("close", () => resolve("")));
  const answer = await Promise.race([
    rl.question(`\nThis can't be undone. Type "${phrase}" to go ahead: `),
    closed,
  ]);
  rl.close();
  return answer.trim() === phrase;
}

async function main() {
  const { values: flags } = parseArgs({
    options: { prod: { type: "boolean" }, delete: { type: "boolean" } },
  });
  const prod = flags.prod ?? false;
  const sql = connect(prod);
  try {
    const accounts = await sql.begin("read only", async (tx) => {
      const [row] = await tx`SHOW transaction_read_only`;
      if (row?.transaction_read_only !== "on") throw new Error("The preview isn't read-only");
      return readAccounts(tx);
    });
    const bots = accounts.filter(isBot);
    const kept = accounts.filter((a) => !isBot(a));

    console.log(`Accounts: ${accounts.length}`);
    console.log(`  To delete: ${bots.length}`);
    console.log(`  To keep:   ${kept.length}`);
    if (kept.length > 0) {
      console.log("\nAccounts to keep:");
      console.table(
        kept.map((a) => ({
          name: a.name,
          email: maskEmail(a.email),
          joined: a.joined,
          why: keepReason(a),
        })),
      );
    }
    if (bots.length === 0) return console.log("\nNothing to delete.");

    // A real "FirstnameLastname" also fits the rule. It would have few capitals.
    const closest = bots.toSorted((a, b) => capitals(a) - capitals(b)).slice(0, 20);
    console.log("\nNames to delete that are most likely to be real. Check them:");
    for (const a of closest) console.log(`  ${a.name}`);

    if (!flags.delete) {
      return console.log("\nPreview only. Nothing was deleted. Add --delete to delete.");
    }
    if (!(await confirm(`delete ${bots.length} from ${prod ? "production" : "staging"}`))) {
      process.exitCode = 1;
      return console.log("\nThat didn't match. Nothing was deleted.");
    }

    const deleted = await sql.begin(async (tx) => {
      // Someone may have finished the welcome step or added a photo since the
      // preview. Lock the profiles, which blocks both, then check again.
      const ids = bots.map((a) => a.id);
      await tx`SELECT 1 FROM public.profiles WHERE id = ANY(${ids}::uuid[]) FOR UPDATE`;
      const still = (await readAccounts(tx, ids)).filter(isBot).map((a) => a.id);
      const { count } = await tx`DELETE FROM auth.users WHERE id = ANY(${still}::uuid[])`;
      return count;
    });
    const left = await readAccounts(sql);
    console.log(`\nDeleted ${deleted} accounts. ${left.length} left.`);
    if (deleted < bots.length) {
      console.log(`${bots.length - deleted} no longer matched, so they were not deleted.`);
    }
  } finally {
    await sql.end();
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
