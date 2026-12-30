import "server-only";

// Cloudflare Turnstile: the CAPTCHA new accounts see at a high upload pace.

export const captchaOn = () =>
  Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);

/** Asks Cloudflare whether a token from the browser is real. Tokens work once. */
export async function verifyCaptcha(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token) return false;
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return false;
  return ((await res.json()) as { success?: boolean }).success === true;
}
