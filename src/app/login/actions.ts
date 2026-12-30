"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { isContributePath } from "@/lib/photos";

import { afterSignIn } from "./after-sign-in";
import { EMAIL_COOKIE, NEXT_COOKIE, TOKEN_COOKIE } from "./cookies";

// Passwordless sign-in (docs/designs/accounts-and-photos-v2.md, phase 1).
// Supabase Auth does all of it; nothing here handles a credential itself.
// Errors travel as query params so the pages stay server components.
//
//   Google ──▶ /auth/callback ────────────────────────────┐
//   email  ──▶ link ──▶ /auth/confirm ──▶ /auth/finish ───┼──▶ afterSignIn ──▶ /welcome,
//          └─▶ code typed on /login?sent=1 ───────────────┘    where they were going, or /account

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
} as const;

/** "Sign in to add photos": remembers the page to come back to. */
export async function signInToContributeAction(formData: FormData): Promise<void> {
  const next = String(formData.get("next") ?? "");
  if (isContributePath(next)) {
    (await cookies()).set(NEXT_COOKIE, next, { ...cookieBase, path: "/", maxAge: 60 * 60 });
  }
  redirect("/login");
}

export async function googleSignInAction(): Promise<void> {
  // From the request, so localhost, previews and production each return to
  // themselves. Supabase's redirect allowlist is the enforcement layer.
  const origin = (await headers()).get("origin") ?? "";

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

const EMAIL_ERRORS: Record<string, string> = {
  over_email_send_rate_limit: "wait",
  captcha_failed: "captcha",
};

export async function emailSignInAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim();
  // Supabase checks this when its CAPTCHA protection is on. See EmailSubmit.tsx.
  const captchaToken = String(formData.get("captcha") ?? "") || undefined;

  const supabase = await createClient();
  // Creates the account if there isn't one. New and returning people get the
  // same response, so this never reveals who has an account.
  const { error } = await supabase.auth.signInWithOtp({ email, options: { captchaToken } });
  if (error) redirect(`/login?error=${EMAIL_ERRORS[error.code ?? ""] ?? "email"}`);

  // Remembered for the code form. A cookie, not the URL: page URLs go to
  // Google Analytics.
  (await cookies()).set(EMAIL_COOKIE, email, { ...cookieBase, path: "/login", maxAge: 60 * 60 });
  redirect("/login?sent=1");
}

export async function codeSignInAction(formData: FormData): Promise<void> {
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  const jar = await cookies();
  const email = jar.get(EMAIL_COOKIE)?.value;
  if (!email) redirect("/login?error=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) redirect("/login?sent=1&error=code");

  jar.delete({ name: EMAIL_COOKIE, path: "/login" });
  return afterSignIn(supabase);
}

export async function linkSignInAction(): Promise<void> {
  const jar = await cookies();
  const tokenHash = jar.get(TOKEN_COOKIE)?.value;
  jar.delete({ name: TOKEN_COOKIE, path: "/auth" });
  if (!tokenHash) redirect("/login?error=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  if (error) redirect("/login?error=expired");
  return afterSignIn(supabase);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
