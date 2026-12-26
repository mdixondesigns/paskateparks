import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signOutAction } from "@/app/login/actions";
import { DISPLAY_NAME_MAX, FALLBACK_DISPLAY_NAME, parseDisplayName } from "@/lib/display-name";
import { afterSignIn } from "@/app/login/after-sign-in";
import { createClient } from "@/lib/supabase/server";

// One-time step after the first sign-in. /account sends people here until
// profiles.onboarded_at is set. Writes go through the user-scoped client, so
// the own-row RLS policy is the boundary (CM4, docs/designs/user-accounts-v1.md).

export const metadata: Metadata = {
  title: "Welcome | Pennsylvania Skateparks",
  robots: { index: false },
};

const ROLES = [
  { value: "parent", label: "Parent" },
  { value: "skater", label: "Skater" },
  { value: "both", label: "Both" },
] as const;

const ERROR_COPY: Record<string, string> = {
  name: `Display names need to be 1 to ${DISPLAY_NAME_MAX} characters.`,
  age: "Accounts are only for people 13 and older.",
  save: "We couldn't save that. Please try again.",
};

async function welcomeAction(formData: FormData): Promise<void> {
  "use server";

  const displayName = parseDisplayName(formData.get("display_name"));
  if (!displayName) redirect("/welcome?error=name");
  if (formData.get("age_13") !== "yes") redirect("/welcome?error=age");
  const role = ROLES.find((r) => r.value === formData.get("role"))?.value ?? null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: saved, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, role, onboarded_at: new Date().toISOString() })
    .eq("id", data.claims.sub)
    .select("id");
  // No error but no row means RLS matched nothing: still not saved.
  if (error || saved.length === 0) redirect("/welcome?error=save");

  // The header avatar reads the name from the session (NavLinks.tsx).
  await supabase.auth.updateUser({ data: { display_name: displayName } });
  return afterSignIn(supabase);
}

interface WelcomePageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function WelcomePage({ searchParams }: WelcomePageProps) {
  const { error } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, onboarded_at")
    .eq("id", data.claims.sub)
    .single();
  if (profile?.onboarded_at) redirect("/account");

  // Google's full name is deliberately not suggested: this name will be public.
  const name = profile?.display_name;
  const defaultName = name === FALLBACK_DISPLAY_NAME ? "" : (name ?? "");

  return (
    <main id="main" className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight">Welcome</h1>

      {error ? (
        <p
          role="alert"
          className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {ERROR_COPY[error] ?? "Something went wrong. Please try again."}
        </p>
      ) : null}

      <form action={welcomeAction} className="flex flex-col gap-6">
        <div>
          <label htmlFor="display_name" className="mb-1 block text-sm font-bold">
            Display name
          </label>
          <input
            id="display_name"
            name="display_name"
            type="text"
            required
            maxLength={DISPLAY_NAME_MAX}
            defaultValue={defaultName}
            autoComplete="nickname"
            aria-describedby="display_name_hint"
            className="w-full rounded-lg border border-neutral-500 px-3 py-2 text-base focus:outline-2 focus:outline-offset-1"
          />
          <p id="display_name_hint" className="mt-1 text-sm text-neutral-600">
            Other people may see this. A nickname is fine.
          </p>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-bold">
            Are you a parent or a skater?{" "}
            <span className="font-normal text-neutral-600">(optional)</span>
          </legend>
          <div className="flex gap-6">
            {ROLES.map(({ value, label }) => (
              <label key={value} className="flex min-h-11 items-center gap-2">
                <input type="radio" name="role" value={value} className="size-5" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="age_13" value="yes" required className="size-5 shrink-0" />I
          am 13 or older
        </label>

        <button
          type="submit"
          className="min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
        >
          Continue
        </button>
      </form>

      <form action={signOutAction} className="mt-4">
        <button type="submit" className="min-h-11 w-full text-sm underline">
          Sign out
        </button>
      </form>
    </main>
  );
}
