# Plan: accounts that do something, starting with photos

Drafted 2026-12-26. Status: direction approved by Mike 2026-12-26, nothing built. Builds on [user-accounts-v1.md](user-accounts-v1.md).

**The first release:** someone opens a park with no photos, taps "Add photos", signs in with Google or an emailed link, and uploads. You approve the photo and it appears on the park page with their name on it.

## Where things stand

- **Accounts already exist, but are hidden.** Email and password sign-up, a display name and an account page were built in July. The "Sign in" link was hidden because an account did nothing.
- **Photos are the biggest gap.** 105 of the 148 parks listed on the live homepage have no thumbnail photo (counted 2026-12-26).
- **Email sending is set up.** Account emails already go through Resend, according to the July design doc.
- **Approved photos fit the current content system.** Content changesets add photos to a gallery and never replace the list, so they won't wipe out visitor photos.
- **There is no approval screen.** The admin area has only a login and a read-only data check.

This changes two earlier decisions, approved by Mike on 2026-12-26:

| Earlier decision (July) | This plan |
|---|---|
| Email and password sign-in | Google and email link, no passwords |
| Visitor photo uploads come fourth, after admin editing tools, owner uploads and structured edits | Visitor photos come first. Changesets now cover most of what the admin tools were for |

## Open points

The recommendations below are the working defaults. Items 1 and 4 still need a check before launch.

1. **Minimum age.** Recommended: account holders confirm they are 13 or older, and parents upload for younger kids. US children's privacy law (COPPA) has extra rules for under-13s, so get this checked before launch.
2. **Photo storage.** The project docs estimate about 700 MB of the free 1 GB is used. At that rate there is room for roughly 600 more photos. Recommended: check the real figure in Supabase, launch on the free plan, and upgrade at 800 MB. The docs list the paid plan at $25 a month.
3. **Who approves photos.** The admin area has one shared password. That works for Mike and Christine, but it won't record who approved what. Recommended: keep it for now.
4. **Photo permission wording.** Uploaders need to confirm that they took the photo and that the site may use it. Someone needs to approve the exact words.

## Phase 1: sign-in

- Replace the password form with "Continue with Google" and "Email me a link".
- Put a 6-digit code in the same email. It covers people whose link opens in a different browser.
- Make the emailed link open a page with a "Finish signing in" button. Some email scanners open links automatically, which would use up a one-time link.
- Add a one-time welcome step:
  - **Display name.** Don't prefill the full name from Google, because it will be public on photo credits.
  - **Parent, skater, or both.** Optional. Store it now and use it later for reviews.
  - **Age confirmation**, per decision 1.
- Keep any existing accounts working. The same email address should reach the same account.
- Leave "Sign in" hidden until phase 2 is ready.

**Setup the owner must do:** create Google sign-in credentials, turn on Google in Supabase, update the email template, and check the site address and redirect settings there.

## Phase 2: photo upload and approval

### For the visitor

- "Add photos" on every park page, most prominent on parks with none.
- Up to 5 photos at a time, 10 MB each, with an optional caption.
- Short guidelines: show the park, and no close-ups of other people's children.
- "My photos" on the account page, showing waiting, approved or declined. Visitors can delete their own.

### For the owner

- A new `/admin/photos` page, oldest first, showing the photo, park, uploader and caption.
- Approve, or decline with a reason. Edit the caption, credit and photo description before approving.
- An emailed summary when photos are waiting, at most once a day.
- A way to block an account, and to take down a photo that is already live.

### Safety

- New uploads go to **private** storage. Nothing is public until approved.
- Every photo is re-saved on our server, which removes location data. The original is then deleted.
- Limit of 20 waiting photos per person.
- Every live visitor photo gets a "Report this photo" link.

**Before launch:** update the privacy page. It currently says accounts use a password and that we don't store uploaded photos of you.

## Phase 3: reasons to come back

- **Favorites and wish list:** "Been here" and "Want to go" buttons, with both lists on the account page.
- **Suggested edits linked to accounts:** signed-in people get credit. Anonymous suggestions stay open, because they are already useful.
- **Trusted uploaders:** after 5 approved photos, uploads go live immediately and you check them afterward. Turn this on only if approving becomes a chore.

## Phase 4: reviews and scores

Hold this until there are regular contributors. Mike also wants to sort parks by score and skill level, and no scale has been chosen. Settle that first, so reviews feed one score.

- One review per person per park, labeled parent, skater or both.
- Show parent and skater ratings separately, with a minimum number of reviews before a score appears.

**Later ideas:** supporting proposed parks, alerts when a favorite park changes, a contributor leaderboard, local meetups.

## How we'll know it's working

- Parks without a photo: 105 today. Pick a target for the first three months.
- How many people who start an upload finish it.
- Typical time from upload to approval. Slow approval will discourage people.

## Technical notes for the build

- **Migration `0009`, hand-written:** add `role` and `onboarded_at` to `profiles`; add `photo_submissions` (park, user, private path, caption, status, decline reason, timestamps); add a nullable `submission_id` on `park_photos`. Apply it before deploying, because local development reads the production database.
- **Row level security:** users can read only their own submissions. Inserts, approvals and status changes go through server code. Extend `e2e/rls-audit.spec.ts`.
- **Public credit:** copy the display name into the existing `park_photos.credit` on approval. `profiles` can then stay private. Decide whether a later name change should update old credits.
- **Upload path:** create a private `photo-submissions` bucket and send files straight to it with signed upload URLs. Vercel functions cap request bodies at 4.5 MB, so files can't pass through an API route.
- **Processing:** decode with Sharp, rotate, re-encode, and delete the original. On approval, make the 400/800/1200 JPEGs, copy them to `photos`, and insert the `park_photos` row. Reuse the settings in `scripts/content-photo.ts`. Use a path prefix that can't collide with `photo-NN` or `i<issue>-NN`. Test iPhone HEIC files.
- **Page refresh:** `park_photos` changes are already handled by the revalidate resolver.
- **Google sign-in:** needs a new code-exchange route under `/auth/`, which `src/proxy.ts` already matches. `/auth/confirm` handles only emailed tokens.
- **New Google users:** the profile trigger reads `display_name`, which Google doesn't send, so they start as "Skater" until the welcome step.
- **Admin routes:** check the admin cookie inside each server action as well as in the proxy.
- **Cleanup:** a scheduled job removes abandoned uploads and old declined photos. Deleting an account must also delete its waiting files.

## Suggested build order

1. Google and email link sign-in, plus the welcome step
2. Database table, private storage and access rules
3. Upload form and "My photos"
4. Approval page, takedown and summary email
5. Privacy page, guidelines and report link
6. Test with a few people you know, then show "Sign in" and "Add photos" to everyone

## Not checked

This draft comes from the code, the project docs and the public site. The Supabase, Vercel and Resend dashboards were not checked, so confirm actual storage use, the number of existing accounts and the daily email limit.
