import { decodeQuickAnswer, QUICK_CREDIT } from "../../src/lib/park-questions";

export interface DigestRow {
  id: number;
  slug: string;
  park: string;
  text: string;
  visit: string | null;
}

/** Empty string when there is nothing to report. Output is public: counts only. */
export function formatDigest(rows: DigestRow[]): string {
  const parks = new Map<string, DigestRow[]>();
  for (const r of rows) parks.set(r.slug, [...(parks.get(r.slug) ?? []), r]);

  const sections: string[] = [];
  for (const [slug, parkRows] of parks) {
    // One answer per visit per question; a later one replaces an earlier one.
    const answers = new Map<string, { prompt: string; multi: boolean; labels: string[] }>();
    let written = 0;
    let credits = 0;
    for (const r of parkRows) {
      const a = decodeQuickAnswer(r.text);
      if (a) {
        answers.set(`${a.question.id}|${r.visit ?? r.id}`, {
          prompt: a.question.prompt,
          multi: a.question.multi ?? false,
          labels: a.labels,
        });
      } else if (r.text === QUICK_CREDIT) credits++;
      else written++;
    }

    const tally = new Map<string, { multi: boolean; counts: Map<string, number> }>();
    for (const { prompt, multi, labels } of answers.values()) {
      const t = tally.get(prompt) ?? { multi, counts: new Map<string, number>() };
      for (const l of labels) t.counts.set(l, (t.counts.get(l) ?? 0) + 1);
      tally.set(prompt, t);
    }

    const lines = [...tally].map(([prompt, { multi, counts }]) => {
      const list = [...counts].sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l} (${n})`);
      const conflict = !multi && counts.size > 1 ? " **People disagree.**" : "";
      return `- [ ] ${prompt} ${list.join(", ")}${conflict}`;
    });
    if (written) lines.push(`- ${written} written suggestion(s) to read in Supabase`);
    if (credits) lines.push(`- ${credits} visitor(s) asked for credit (names are in Supabase)`);
    if (lines.length === 0) continue;
    sections.push(
      `### [${parkRows[0]!.park}](https://paskateparks.com/park/${slug})\n\n${lines.join("\n")}`,
    );
  }
  if (sections.length === 0) return "";
  return [
    "What visitors told us, with the number of visits that said it. Nothing here is live yet.",
    "Tick what looks right. Approved answers go in through a content changeset (`content/README.md`), then set those rows to `applied` or `rejected` in Supabase so they drop off this list.",
    ...sections,
  ].join("\n\n");
}
