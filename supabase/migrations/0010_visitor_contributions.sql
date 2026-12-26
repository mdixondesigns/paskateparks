-- Visitor photos and amenity notes (docs/designs/accounts-and-photos-v2.md, phase 2).
--
--   upload ──▶ pending ──approve──▶ approved ──take down──▶ removed
--                 └────decline────▶ declined        └─newer amenity photo─▶ replaced
--
-- A pending photo is one file in the PRIVATE photo-submissions bucket, named
-- <id>.jpg. Approving copies it to the public bucket at storage_path
-- (parks/<slug>/u-<id>) and deletes the private file. Gallery photos also get a
-- park_photos row. Amenity photos don't: they show beside that amenity only.
--
-- park_photos has no column pointing back here. The path carries the id, so
-- park pages keep working if this migration is late, and staging (which copies
-- park_photos but not submissions) keeps working too.

CREATE TABLE "photo_submissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "park_id" integer NOT NULL REFERENCES "parks" ("id") ON DELETE CASCADE,
  "user_id" uuid REFERENCES "profiles" ("id") ON DELETE SET NULL,
  "amenity" amenity_type,
  "status" text NOT NULL DEFAULT 'pending'
    CHECK ("status" IN ('pending', 'approved', 'declined', 'removed', 'replaced')),
  "caption" text CHECK (char_length("caption") <= 200),
  "storage_path" text UNIQUE,
  "decision_note" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "decided_at" timestamptz,
  -- Went live because the uploader is trusted; the owner hasn't looked yet.
  "unchecked" boolean NOT NULL DEFAULT false,
  "reported_at" timestamptz,
  "report_note" text CHECK (char_length("report_note") <= 500)
);

CREATE INDEX "photo_submissions_user_idx" ON "photo_submissions" ("user_id", "created_at");
CREATE INDEX "photo_submissions_status_idx" ON "photo_submissions" ("status", "created_at");

CREATE INDEX "photo_submissions_amenity_idx" ON "photo_submissions" ("park_id", "amenity")
  WHERE "amenity" IS NOT NULL;

-- One community note per amenity, kept up to date by whoever knows best. Every
-- version is a row and the newest approved one shows, so undoing a version
-- brings back the one before it. Kept apart from park_amenities.notes because
-- content changesets delete and rewrite those rows.
CREATE TABLE "amenity_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "park_id" integer NOT NULL REFERENCES "parks" ("id") ON DELETE CASCADE,
  "amenity" amenity_type NOT NULL,
  "user_id" uuid REFERENCES "profiles" ("id") ON DELETE SET NULL,
  "body" text NOT NULL CHECK (char_length("body") BETWEEN 1 AND 300),
  "status" text NOT NULL DEFAULT 'pending'
    CHECK ("status" IN ('pending', 'approved', 'declined', 'undone')),
  "decision_note" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "decided_at" timestamptz
);

CREATE INDEX "amenity_notes_park_idx" ON "amenity_notes" ("park_id", "amenity", "decided_at");
CREATE INDEX "amenity_notes_user_idx" ON "amenity_notes" ("user_id");
CREATE INDEX "amenity_notes_status_idx" ON "amenity_notes" ("status", "created_at");

-- Deny-all: only server code reads or writes these (0001_rls.sql posture).
ALTER TABLE "photo_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "amenity_notes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "photo_submissions", "amenity_notes" FROM anon, authenticated;

-- trusted: NULL means earned by approved photos; true or false is the owner's
-- choice and wins. Set by the owner (blocked, trusted) or after a CAPTCHA (human_checked). Not in
-- the UPDATE grants, so people can't change their own. src/lib/photos.ts has the
-- limits these control.
ALTER TABLE "profiles"
  ADD COLUMN "blocked_at" timestamptz,
  ADD COLUMN "trusted" boolean,
  ADD COLUMN "human_checked_at" timestamptz;

-- People can set these on their own row. The handle isn't verified. Off by
-- default: a public link to someone's Instagram is their choice.
ALTER TABLE "profiles"
  ADD COLUMN "instagram" text CHECK ("instagram" ~ '^[a-z0-9._]{1,30}$'),
  ADD COLUMN "link_instagram" boolean NOT NULL DEFAULT false;
GRANT UPDATE ("instagram", "link_instagram") ON "profiles" TO authenticated;

-- When an account is deleted, what was approved stays without the name and the
-- rest goes, as the privacy page promises. Runs before the foreign keys above
-- set user_id to NULL.
CREATE FUNCTION public.forget_contributor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE public.park_photos SET credit = NULL WHERE storage_path IN (
    SELECT storage_path FROM public.photo_submissions WHERE user_id = OLD.id
  );
  DELETE FROM public.photo_submissions WHERE user_id = OLD.id AND status <> 'approved';
  DELETE FROM public.amenity_notes WHERE user_id = OLD.id AND status <> 'approved';
  RETURN OLD;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.forget_contributor() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_profile_deleted
  BEFORE DELETE ON "profiles"
  FOR EACH ROW EXECUTE FUNCTION public.forget_contributor();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('photo-submissions', 'photo-submissions', FALSE, 10485760, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;
