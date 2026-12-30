export const DISPLAY_NAME_MAX = 50;

/** What the signup trigger (0007_profiles.sql) stores when no name was given. */
export const FALLBACK_DISPLAY_NAME = "Skater";

/** Trimmed display name, or null if it wouldn't pass the database check. */
export function parseDisplayName(value: FormDataEntryValue | null): string | null {
  const name = typeof value === "string" ? value.trim() : "";
  // Count code points like Postgres char_length does, so emoji aren't doubled.
  const length = Array.from(name).length;
  return length >= 1 && length <= DISPLAY_NAME_MAX ? name : null;
}
