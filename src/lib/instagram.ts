/**
 * The handle from "@jess", "jess" or a pasted profile link. Null when left empty,
 * undefined when it can't be a handle.
 */
export function parseInstagram(value: FormDataEntryValue | null): string | null | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;
  const handle = text
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?].*$/, "")
    .toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : undefined;
}
