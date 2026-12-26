// Visitor photo rules shared by the browser form and the server.
// Lifecycle: supabase/migrations/0010_visitor_contributions.sql.

export const MAX_PHOTOS_PER_UPLOAD = 5;
export const MAX_CAPTION = 200;
export const MAX_NOTE = 300;
export const MAX_REPORT_NOTE = 500;

/**
 * Pace for new accounts, in photos and notes per 24 hours. At the first number
 * they pass a CAPTCHA to continue; the second is a hard stop.
 */
export const DAILY_BEFORE_CHECK = 20;
export const DAILY_MAX = 100;

/**
 * Approved photos it takes to be trusted. Trusted people have no daily limit, and
 * their photos and notes go live right away. The owner's own choice, if made, wins.
 */
export const TRUSTED_AFTER = 3;

export function isTrusted(ownersChoice: boolean | null, approvedPhotos: number): boolean {
  return ownersChoice ?? approvedPhotos >= TRUSTED_AFTER;
}

export const CONTACT_EMAIL = "mike@paskateparks.com";

export type Allowance = "ok" | "check" | "too_many" | "not_allowed";

export function allowance(person: {
  blocked: boolean;
  trusted: boolean;
  today: number;
  /** Passed a CAPTCHA in the last 24 hours. */
  checked: boolean;
  /** Without CAPTCHA keys, the first number is the hard stop. */
  captchaOn: boolean;
}): Allowance {
  if (person.blocked) return "not_allowed";
  if (person.trusted) return "ok";
  if (person.today < DAILY_BEFORE_CHECK) return "ok";
  if (!person.captchaOn || person.today >= DAILY_MAX) return "too_many";
  return person.checked ? "ok" : "check";
}

/** What someone may pick. The browser shrinks it before sending. */
export const MAX_PICKED_BYTES = 30 * 1024 * 1024;
/** What we accept. Vercel refuses request bodies over 4.5 MB. */
export const MAX_SENT_BYTES = 4 * 1024 * 1024;
/** Longest side sent by the browser and kept while a photo waits. */
export const MAX_SIDE = 2000;

/**
 * Shows "Sign in" in the header and "Add photos" on park pages. Until it's on,
 * the pages work for anyone who has the link, which is how to test them.
 */
export const communityEnabled = process.env.NEXT_PUBLIC_COMMUNITY === "1";

const CONTRIBUTE_PATH = /^\/park\/[a-z0-9-]+\/(?:photos|amenity\/[a-z_]+)$/;

/** Pages for adding photos or notes. The only places sign-in may return to. */
export function isContributePath(path: string | null | undefined): path is string {
  return typeof path === "string" && CONTRIBUTE_PATH.test(path);
}

export function visitorPhotoPath(parkSlug: string, submissionId: string): string {
  return `parks/${parkSlug}/u-${submissionId}`;
}

const VISITOR_PHOTO = /^parks\/[^/]+\/u-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

/** The submission behind an uploaded photo, or null for the site's own photos. */
export function visitorPhotoId(storagePath: string): string | null {
  return VISITOR_PHOTO.exec(storagePath)?.[1] ?? null;
}

/** Trimmed text, or null if empty. Cut to `max` characters. */
export function cleanText(value: FormDataEntryValue | null, max: number): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? Array.from(text).slice(0, max).join("") : null;
}
