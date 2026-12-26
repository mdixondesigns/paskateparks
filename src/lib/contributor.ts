import "server-only";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/** The signed-in person's id, or null. Sends them to /welcome if it's unfinished. */
export async function contributorId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", data.claims.sub)
    .single();
  if (profile && !profile.onboarded_at) redirect("/welcome");
  return data.claims.sub;
}
