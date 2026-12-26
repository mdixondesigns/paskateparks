-- Welcome step for passwordless accounts (docs/designs/accounts-and-photos-v2.md).
--
--   role          parent / skater / both. Optional; will label reviews later.
--   onboarded_at  set when someone finishes /welcome, which includes confirming
--                 they are 13 or older. NULL sends them back to /welcome.
--
-- Existing accounts get NULL for both, so they see /welcome once.
-- Apply BEFORE deploying the code: /account and /welcome read these columns.

ALTER TABLE "profiles"
  ADD COLUMN "role" text CHECK ("role" IN ('parent', 'skater', 'both')),
  ADD COLUMN "onboarded_at" timestamptz;

-- UPDATE is granted per column (0007). The "users update own profile" policy
-- still limits both to the caller's own row.
GRANT UPDATE ("role", "onboarded_at") ON "profiles" TO authenticated;
