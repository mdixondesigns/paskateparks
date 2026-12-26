import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

import { afterSignIn } from "@/app/login/after-sign-in";
import { createClient } from "@/lib/supabase/server";

// Google sign-in returns here with a one-time code to exchange for a session.
// Missing when the person cancelled on Google's screen.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return afterSignIn(supabase);
  }
  redirect("/login?error=google");
}
