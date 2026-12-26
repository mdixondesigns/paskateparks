import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { InitialsAvatar } from "@/components/site/InitialsAvatar";
import { DISPLAY_NAME_MAX, FALLBACK_DISPLAY_NAME, parseDisplayName } from "@/lib/display-name";
import { parseInstagram } from "@/lib/instagram";
import { refreshCredits } from "@/lib/photo-submissions";
import { createClient } from "@/lib/supabase/server";

import { signOutAction } from "../login/actions";
import { MyNotes } from "./MyNotes";
import { MyPhotos } from "./MyPhotos";

// /account — display-name edit + sign out. The proxy already redirects
// signed-out visitors to /login (src/proxy.ts branch 4); the getClaims()
// check here is belt-and-suspenders for direct renders.
//
// Writes go through the user-scoped @supabase/ssr client so the
// `auth.uid() = id` RLS policy is the enforcement boundary (CM4) — NOT the
// Drizzle secret-key clients, which bypass RLS.

export const metadata: Metadata = {
  title: "Your account — Pennsylvania Skateparks",
  robots: { index: false },
};

async function updateProfileAction(formData: FormData): Promise<void> {
  "use server";

  const displayName = parseDisplayName(formData.get("display_name"));
  if (!displayName) {
    redirect("/account?error=name");
  }
  const instagram = parseInstagram(formData.get("instagram"));
  if (instagram === undefined) redirect("/account?error=instagram");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    redirect("/login");
  }

  // RLS allows this UPDATE only on the caller's own row.
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName,
      instagram,
      link_instagram: formData.get("link_instagram") === "on",
    })
    .eq("id", data.claims.sub);

  if (error) {
    redirect("/account?error=save");
  }

  // Keep the JWT's copy in sync so the header avatar shows the new name
  // without waiting for a token refresh.
  await supabase.auth.updateUser({ data: { display_name: displayName } });
  await refreshCredits(data.claims.sub);

  redirect("/account?saved=1");
}

interface AccountPageProps {
  searchParams: Promise<{ error?: string; saved?: string }>;
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const params = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    redirect("/login");
  }
  const userId = String(data.claims.sub);

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, onboarded_at, instagram, link_instagram")
    .eq("id", userId)
    .single();

  // First sign-in: choose a name and confirm age before anything else.
  if (profile && !profile.onboarded_at) redirect("/welcome");

  // Profile row is trigger-created at signup; missing means something is
  // genuinely wrong (see failure-mode table in the design doc) — fall back
  // to the JWT metadata rather than crashing.
  const displayName =
    profile?.display_name ??
    (typeof data.claims.user_metadata?.display_name === "string"
      ? data.claims.user_metadata.display_name
      : FALLBACK_DISPLAY_NAME);

  return (
    <main id="main" className="mx-auto w-full max-w-sm px-4 py-16">
      <div className="mb-6 flex items-center gap-4">
        <InitialsAvatar userId={userId} displayName={displayName} size={56} />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{displayName}</h1>
          <p className="text-sm text-neutral-600">Your account</p>
        </div>
      </div>

      {params.error === "name" ? (
        <p
          role="alert"
          className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          Display names need to be 1–50 characters.
        </p>
      ) : null}
      {params.error === "instagram" ? (
        <p
          role="alert"
          className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          That doesn&apos;t look like an Instagram name. Try it without spaces, like @yourname.
        </p>
      ) : null}
      {params.error === "save" ? (
        <p
          role="alert"
          className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          We couldn&apos;t save that — your session may have expired. Try signing in again.
        </p>
      ) : null}
      {params.saved ? (
        <p
          role="status"
          className="mb-4 rounded border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800"
        >
          Saved.
        </p>
      ) : null}

      <form action={updateProfileAction} className="flex flex-col gap-4">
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
            defaultValue={displayName}
            autoComplete="nickname"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-base focus:outline-2 focus:outline-offset-1"
          />
        </div>
        <div>
          <label htmlFor="instagram" className="mb-1 block text-sm font-bold">
            Instagram <span className="font-normal text-neutral-600">(optional)</span>
          </label>
          <input
            id="instagram"
            name="instagram"
            type="text"
            maxLength={200}
            placeholder="@yourname"
            defaultValue={profile?.instagram ? `@${profile.instagram}` : ""}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-lg border border-neutral-500 px-3 py-2 text-base focus:outline-2 focus:outline-offset-1"
          />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="link_instagram"
            defaultChecked={profile?.link_instagram ?? false}
            className="mt-0.5 size-5 shrink-0"
          />
          Link my name to my Instagram when I&apos;m credited for a photo or note
        </label>
        <button
          type="submit"
          className="w-full cursor-pointer rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
        >
          Save
        </button>
      </form>

      <MyPhotos userId={userId} />
      <MyNotes userId={userId} />

      <form action={signOutAction} className="mt-8 border-t border-neutral-200 pt-6">
        <button
          type="submit"
          className="w-full cursor-pointer rounded-lg border border-neutral-300 px-4 py-2.5 font-semibold hover:bg-neutral-50"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
