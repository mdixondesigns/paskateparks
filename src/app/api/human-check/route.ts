import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { dbPooled } from "@/db/pooled";
import { profiles } from "@/db/schema";
import { createClient } from "@/lib/supabase/server";
import { verifyCaptcha } from "@/lib/turnstile";

/** Records that the signed-in person passed the CAPTCHA. Good for 24 hours. */
export async function POST(request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const { token } = (await request.json()) as { token?: unknown };
    if (typeof token !== "string" || !(await verifyCaptcha(token))) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }
    await dbPooled
      .update(profiles)
      .set({ humanCheckedAt: new Date() })
      .where(eq(profiles.id, data.claims.sub));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`[human-check] ${err instanceof Error ? err.message : String(err)}`);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
