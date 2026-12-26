# Plan: accounts that do something, starting with photos

Drafted 2026-12-26. Status: direction approved by Mike 2026-12-26, phases 1 (sign-in) and 2 (photos and amenity notes) built on branches, not live. Builds on [user-accounts-v1.md](user-accounts-v1.md).

**The first release:** someone opens a park with no photos, taps "Add photos", signs in with Google or an emailed link, and uploads. You approve the photo and it appears on the park page with their name on it.

**Where it's heading:** each park page belongs to the people who skate there. See [The bigger idea](#the-bigger-idea-locals-run-their-park).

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

The recommendations below are the working defaults. Item 1 still needs a check before launch.

1. **Minimum age.** Recommended: account holders confirm they are 13 or older, and parents upload for younger kids. US children's privacy law (COPPA) has extra rules for under-13s, so get this checked before launch.
2. **Photo storage.** The project docs estimate about 700 MB of the free 1 GB is used. At that rate there is room for roughly 600 more photos. Recommended: check the real figure in Supabase, launch on the free plan, and upgrade at 800 MB. The docs list the paid plan at $25 a month.
3. **Who approves photos.** The admin area has one shared password. That works for Mike and Christine, but it won't record who approved what. Recommended: keep it for now.
4. **Photo permission wording.** Decided 2026-12-26, not reviewed by a lawyer: "I took these photos or have permission from the person who did. Anyone easy to recognize is OK with being shown. Pennsylvania Skateparks can show the photos on its website and social media with my display name."

## Phase 1: sign-in

**Status 2026-12-26: built, not live.** "Sign in" stays hidden in the header until phase 2 is ready.

- "Continue with Google" and "Email me a link" replace the password form.
- The email has a link and a code. The code covers people whose link opens in a different browser.
- The link opens a page with a "Finish signing in" button. Some email scanners open links automatically, which would otherwise use up a one-time link.
- A Cloudflare Turnstile CAPTCHA guards "Email me a link". Bots used the old sign-up, and each fake account can mean an email to a stranger. Supabase checks the CAPTCHA, so skipping the page doesn't help them.
- A one-time welcome step asks for a display name, parent / skater / both (optional), and confirmation that they are 13 or older. It doesn't suggest the full name from Google, because display names will be public.
- Accounts from July still work: signing in with the same email reaches the same account. They see the welcome step once.

**Reused from July:** the profiles table and its access rules, the account page, the header avatar, session handling and email delivery. **Removed:** the password forms, their errors, and the old confirmation email.

### Setup before this goes live

Do these in order. Steps 1 to 4 and step 6 must be done before the code is merged.

1. **Database:** run `pnpm db:migrate` against staging and production (adds `0009_profile_onboarding.sql`).
2. **Google Cloud:** create an OAuth client of type "Web application". Its authorized redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`.
3. **Supabase, Authentication, Providers:** turn on Google and paste in the client ID and secret. Keep "Confirm email" on.
4. **Supabase, Authentication, URL configuration:** the Site URL must be `https://paskateparks.com`. Add `https://paskateparks.com/auth/callback` to the redirect URLs.
5. **Supabase, Authentication, Email templates:** paste `supabase/templates/sign-in.html` into both "Confirm signup" and "Magic link". Subject: "Your Pennsylvania Skateparks sign-in link". Do this right after merging, because the live site still uses the old confirmation email until then.
6. **Cloudflare Turnstile (free):** before merging, add a widget for `paskateparks.com`. Put its keys in Vercel as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`, for Production only.
7. **Supabase, Authentication, Attack Protection:** after deploying, turn on CAPTCHA protection, choose Turnstile and paste the same secret key. Until this is on, the box shows but nothing checks it. If "Allow new users to sign up" was turned off to stop the bots, turn it back on only after this.
8. **Test on the live site:** sign in at `/login` with Google, with an emailed link, and with a code.

Emailed links always open the Site URL. On a Vercel preview, use the code.

## Phase 2: photos and amenity notes

**Status 2026-12-26: built, not live.** Mike added amenity photos, community notes and the limits for new accounts on 2026-12-26.

### For the visitor

- **Park photos:** "Add photos" on every park page, most prominent on parks with none. Up to 5 at a time, with optional captions. Signed-out visitors sign in first and come straight back.
- **Amenity photos:** a photo of the bathroom, parking, seating and so on. It shows beside that amenity, not in the gallery. One photo per amenity: a newer approved one replaces it. An approved photo also marks the amenity as available.
- **Community notes:** one note per amenity that people keep up to date, such as where the free parking is. It shows who updated it and when. The site's own note stays next to it.
- **My photos and My notes** on the account page, with the status and any reason for a decline. People can delete their own photos.
- Every live visitor photo has a "Report" link. No account needed.

### For the owner

- `/admin/photos`: approve, or decline with a reason. Edit captions, credits, descriptions and notes first.
- Take down a live photo. Undo a note, which brings back the one before it.
- Trust a person, or block them. Blocking also declines everything they have waiting.
- Once a day, a GitHub issue if anything needs a look. GitHub emails you about it. It has counts only, because this repository is public.

### Limits for new accounts

The numbers are `[proposed]` and live in `src/lib/photos.ts`.

| | Photos and notes in 24 hours |
|---|---|
| New account | 20, then a CAPTCHA to continue |
| New account after the CAPTCHA | 100, then a stop until tomorrow |
| Trusted: 3 approved photos, or the owner's "Trust" button | No limit |

- The stop says it's a security measure and gives an email address to have it lifted.
- Without CAPTCHA keys, new accounts stop at 20.

### Trusted people (Mike, 2026-12-26)

- Their photos and notes go live right away, including amenity photos.
- `/admin/photos` lists them under "Photos live, not checked yet" and "Notes live, not checked yet". Each list has a button to clear it all at once.
- Undoing a note brings back the one before it. Notes have no "Report" link, so the daily reminder counts unchecked notes too.
- Only photos earn trust. Approved notes don't count toward it.
- Photos that went live this way don't count toward trust until the owner has checked them.
- "Review their photos and notes first" turns trust off for one person. Blocking does too.

### Instagram credits (Mike, 2026-12-26)

- People can add their Instagram name on the account page. A checkbox, off by default, links it from their name on photos and notes.
- Turning it off removes the link everywhere. Blocking someone hides it too.
- We don't check that the account is theirs. The approval page shows the name as "not verified".

### Not built

Discussed, but not part of this phase: cropping, obstacle tags, report reasons, and hiding a photo automatically after reports.

### Setup before this goes live

Do these after the sign-in setup steps in phase 1.

1. **Database:** run `pnpm db:migrate` against staging and production before merging (adds `0010_visitor_contributions.sql` and `0011_trusted_notes.sql`).
2. **Vercel:** check that `SUPABASE_SECRET_KEY` is set for Production.
3. **Cloudflare Turnstile:** uses the same keys as sign-in (phase 1, step 6). The real CAPTCHA hasn't been tested on uploads yet, only a stand-in.
4. **GitHub, Settings, Secrets and variables, Actions, Variables:** set `PHOTO_UPLOADS` to `on`. This starts the daily job.
5. **Test on the live site** with the direct link, `/park/<slug>/photos`, including from an iPhone.
6. **Launch:** set `NEXT_PUBLIC_COMMUNITY` to `1` in Vercel and redeploy. This shows "Sign in", "Add photos" and the amenity links to everyone.

## Phase 3: reasons to come back

- **Favorites and wish list:** "Been here" and "Want to go" buttons, with both lists on the account page.
- **Suggested edits linked to accounts:** signed-in people get credit. Anonymous suggestions stay open, because they are already useful.

## Phase 4: reviews and scores

Hold this until there are regular contributors. Mike also wants to sort parks by score and skill level, and no scale has been chosen. Settle that first, so reviews feed one score.

- One review per person per park, labeled parent, skater or both.
- Show parent and skater ratings separately, with a minimum number of reviews before a score appears.

## The bigger idea: locals run their park

Added 2026-12-26 from a conversation with Mike. This is direction, not a build spec. It comes after photo uploads.

### What Mike wants

- **Hand the space over.** Uploading photos shouldn't feel like free labor for the site. The local scene decides what its park page shows, in the spirit of Wikipedia.
- **Pride in a home park.** People can choose to say publicly "this is where I skate" and get recognition for it.
- **Prove it by being there.** To represent a park, you check in from your phone while you're at it.
- **Earn trust, like Reddit karma.** People who contribute and follow the rules unlock badges and more control.
- **Open to every park from day one.** No pilot parks and no hand-picked owners. A tiny park with 12 regulars may care more than a famous one.
- **No formal crews in the system.** Big parks have many groups, and the site shouldn't choose between them.
- **Built to grow.** If it works in Pennsylvania, other states could use it.

### How it could work `[proposed]`

| Level | How you get there | What you can do |
|---|---|---|
| New | Create an account | Upload photos and suggest edits, all reviewed first |
| Trusted | Several approved contributions | Photos go live right away |
| Local at a park | Trusted, plus check-ins at that park on a few different days | Edit that park's page, choose its lead photo, review newcomers' photos |

- **Local status is per park**, and any number of people can have it.
- **Every change is recorded and can be undone.** Open editing depends on this.
- **The owner can always step in:** undo a change, lock a page or remove someone's local status.
- **Karma comes from accepted contributions**, not from the number submitted, so spam earns nothing.

### Check-ins `[proposed]`

- The phone shares its location once, when someone taps "Check in". The site compares it with the park's map pin.
- Save only the person, park and date. Never save the coordinates.
- Location can be faked. Needing several different days makes that harder, but not impossible.
- **Teen safety:** never show who is at a park now, or when someone usually goes. Home park and badges stay private unless the person makes them public.
- The privacy page promises that location never leaves the browser. It must change before check-ins launch.
- Check the map pins first, especially at large parks. A wrong pin would block real locals.

### More ideas to explore

- A park feed with recent clips, session photos and news such as "the lights are broken"
- Footage from a park's Instagram account
- Trick competitions and challenges hosted by locals
- Check-in leaderboards, designed around the teen safety rule above
- Local shops sponsoring a park page
- Page design choices for locals
- A note to the owner when a quiet park suddenly gets active

### What has to be solved first

1. **Two ways of editing would collide.** Park details are now changed through content changesets that start from the staging copy. An edit made by a local on the live site could be overwritten. Community editing needs one source of truth.
2. **Disagreements.** Decide what happens when locals undo each other's changes.
3. **The numbers.** How many contributions and check-ins each level needs, and how close counts as "at the park".

### What this means for photo uploads

Build phase 2 as planned. Approval by the owner is the starting point, not the permanent setup. Keep a record of who submitted each photo and whether it was approved, so early contributors get credit when karma arrives.

**Other later ideas:** supporting proposed parks, alerts when a favorite park changes, local meetups.

## How we'll know it's working

- Parks without a photo: 105 today. Pick a target for the first three months.
- How many people who start an upload finish it.
- Typical time from upload to approval. Slow approval will discourage people.

## Technical notes

- **Sizes:** the browser shrinks each photo to 2000 px before sending, so the original and its location never leave the phone, and requests stay under Vercel's 4.5 MB cap. The server re-encodes it anyway.
- **Paths:** visitor photos are `parks/<slug>/u-<submission id>`. That id links a live photo to its submission, so `park_photos` needed no new column.
- **Kept apart from changesets:** amenity photos and notes have their own tables. A changeset rewrites `park_amenities`, so anything stored there would be lost.
- **Waiting photos take storage too:** about 0.5 to 1 MB each until reviewed `[estimate]`. Approving or declining frees that space.
- **Taken-down photos** can stay in caches for up to about an hour.
- **Deleting an account** removes what's waiting. Approved photos and notes stay, without the name.

## Suggested build order

1. ~~Google and email link sign-in, plus the welcome step~~ (built 2026-12-26)
2. ~~Photos, amenity notes, approval page, limits, reports and privacy page~~ (built 2026-12-26)
3. Test with a few people you know, then show "Sign in" and "Add photos" to everyone

## Not checked

This draft comes from the code, the project docs and the public site. The Supabase, Vercel and Resend dashboards were not checked, so confirm actual storage use, the number of existing accounts and the daily email limit.
