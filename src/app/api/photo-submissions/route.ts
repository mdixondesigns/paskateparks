import { NextResponse } from "next/server";

import { amenityType } from "@/db/schema";
import { submitPhoto } from "@/lib/photo-submissions";
import { cleanText, MAX_CAPTION, MAX_SENT_BYTES } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

// One photo per request, so one bad photo can't sink the rest.
// Cross-site posts arrive without the session cookie (SameSite=Lax) and get 401.

export const runtime = "nodejs";
export const maxDuration = 30;

const STATUS = {
  ok: 200,
  live: 200,
  check: 403,
  not_image: 415,
  no_park: 404,
  not_allowed: 403,
  too_many: 429,
};

export async function POST(request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.json({ result: "signed_out" }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ result: "bad_request" }, { status: 400 });
  }
  const photo = form.get("photo");
  const parkId = Number(form.get("parkId"));
  // The form requires this box; checked here too because it's the permission.
  if (!(photo instanceof File) || !Number.isInteger(parkId) || form.get("permission") !== "yes") {
    return NextResponse.json({ result: "bad_request" }, { status: 400 });
  }
  const about = form.get("amenity");
  const amenity = amenityType.enumValues.find((a) => a === about) ?? null;
  if (about && !amenity) return NextResponse.json({ result: "bad_request" }, { status: 400 });
  if (photo.size > MAX_SENT_BYTES) {
    return NextResponse.json({ result: "too_big" }, { status: 413 });
  }

  try {
    const result = await submitPhoto({
      userId: data.claims.sub,
      parkId,
      amenity,
      caption: cleanText(form.get("caption"), MAX_CAPTION),
      file: Buffer.from(await photo.arrayBuffer()),
    });
    return NextResponse.json({ result }, { status: STATUS[result] });
  } catch (err) {
    console.error(`[photos] upload failed: ${err instanceof Error ? err.message : String(err)}`);
    return NextResponse.json({ result: "error" }, { status: 500 });
  }
}
