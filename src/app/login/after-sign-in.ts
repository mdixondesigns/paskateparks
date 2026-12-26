import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { isContributePath } from "@/lib/photos";
import type { createClient } from "@/lib/supabase/server";

import { NEXT_COOKIE } from "./cookies";

/**
 * Where every sign-in and the welcome step end: /welcome if that's unfinished,
 * then the park page they were adding to, or /account. A function and not a
 * route, because a form action can't redirect through a route.
 */
export async function afterSignIn(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<never> {
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", data.claims.sub)
    .single();
  if (profile && !profile.onboarded_at) redirect("/welcome");

  const jar = await cookies();
  const next = jar.get(NEXT_COOKIE)?.value;
  jar.delete(NEXT_COOKIE);
  redirect(isContributePath(next) ? next : "/account");
}
