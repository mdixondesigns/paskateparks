// Homepage list sorts. "nearest" is handled by HomeParkList (it needs an
// origin); the others order by a fact about the park.
//
// Skill level and overall score belong here once the parks table has them:
// add an option below and a case in sortParks.

export const SORT_OPTIONS = [
  { id: "nearest", label: "Nearest" },
  { id: "size", label: "Largest" },
  { id: "updated", label: "Recently updated" },
] as const;

export type ParkSort = (typeof SORT_OPTIONS)[number]["id"];

interface Sortable {
  squareFootage: number | null;
  /** ISO timestamp. */
  updatedAt: string;
}

/** Stable: ties, and parks with no recorded size (last), keep input order. */
export function sortParks<T extends Sortable>(
  parks: readonly T[],
  sort: Exclude<ParkSort, "nearest">,
): T[] {
  return [...parks].sort((a, b) =>
    sort === "size"
      ? (b.squareFootage ?? 0) - (a.squareFootage ?? 0)
      : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
}
