-- Trusted people's notes go live right away, like their photos
-- (docs/designs/accounts-and-photos-v2.md, phase 2). Same meaning as
-- photo_submissions.unchecked: it's live, and the owner hasn't looked yet.
ALTER TABLE "amenity_notes" ADD COLUMN "unchecked" boolean NOT NULL DEFAULT false;
