import { test, expect, type Page } from "@playwright/test";
import postgres from "postgres";
import sharp from "sharp";

// Visitor photo uploads, end to end (docs/designs/accounts-and-photos-v2.md).
// Local Supabase only: see e2e/auth.spec.ts for how to run. The dev server also
// needs SUPABASE_SECRET_KEY (local), ADMIN_PASSWORD and NEXT_PUBLIC_COMMUNITY=1.

const LOCAL_AUTH = process.env.E2E_LOCAL_AUTH === "1";
const API = process.env.SUPABASE_LOCAL_URL ?? "http://127.0.0.1:54321";
const DB =
  process.env.SUPABASE_LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

test.describe("Visitor photos", () => {
  test.skip(!LOCAL_AUTH, "E2E_LOCAL_AUTH=1 + local Supabase stack required");
  test.beforeEach(({}, testInfo) => {
    testInfo.skip(testInfo.project.name !== "desktop-chromium", "One browser is enough.");
  });

  const run = Date.now().toString(36);
  let sql: postgres.Sql;
  let counter = 0;

  test.beforeAll(() => {
    sql = postgres(DB, { max: 2 });
  });
  test.afterAll(() => sql.end());

  async function newPark() {
    const slug = `e2e-${run}-${test.info().workerIndex}-${counter++}`;
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO parks (slug, name, city) VALUES (${slug}, ${`Park ${slug}`}, 'Erie') RETURNING id`;
    return { id: row!.id, slug, name: `Park ${slug}` };
  }

  const photo = async (name = "ramp.jpg") => ({
    name,
    mimeType: "image/jpeg",
    buffer: await sharp({
      create: { width: 2600, height: 1500, channels: 3, background: "#3FB3B3" },
    })
      .withExif({ IFD3: { GPSLatitude: "40/1 2/1 3/1", GPSLatitudeRef: "N" } })
      .jpeg()
      .toBuffer(),
  });

  /** From the upload page, through sign-in and welcome, back to the upload page. */
  async function signIn(page: Page, slug: string, name: string) {
    const email = `${name.toLowerCase().replace(/\W/g, "")}-${run}-${counter++}@e2e.local`;
    await page.goto(`/park/${slug}/photos`);
    await page.getByRole("button", { name: "Sign in to add photos" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect(page.getByLabel("Code")).toBeVisible();
    let code: string | undefined;
    await expect(async () => {
      const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${email}`)).json();
      const message = await (
        await fetch(`${MAILPIT}/api/v1/message/${list.messages[0].ID}`)
      ).json();
      code = message.HTML.match(/<strong>(\d+)<\/strong>/)?.[1];
      expect(code).toBeTruthy();
    }).toPass({ timeout: 10_000 });
    await page.getByLabel("Code").fill(code!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByLabel("Display name").fill(name);
    await page.getByLabel("I am 13 or older").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(new RegExp(`/park/${slug}/photos$`));
    const [user] = await sql<{ id: string }[]>`SELECT id FROM auth.users WHERE email = ${email}`;
    return user!.id;
  }

  async function upload(page: Page, caption = "") {
    await page.getByLabel("Choose photos").setInputFiles(await photo());
    await page.getByLabel(/Caption for photo 1/).fill(caption);
    await page.getByLabel(/I took these photos/).check();
    await page.getByRole("button", { name: "Send photo" }).click();
    await expect(page.getByRole("heading", { name: /Thanks! We got your photo/ })).toBeVisible();
  }

  async function openAdmin(page: Page) {
    await page.goto("/admin/login");
    await page.getByLabel("Password").fill(process.env.ADMIN_PASSWORD ?? "local-test-pw");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin\/lint/, { timeout: 15_000 });
    await page.goto("/admin/photos");
  }
  const card = (page: Page, text: string) => page.getByRole("article").filter({ hasText: text });
  const publicFile = (path: string) => `${API}/storage/v1/object/public/photos/${path}@400w.jpg`;

  test("upload → approve → live with credit → report → take down", async ({ page, browser }) => {
    const park = await newPark();
    await page.goto(`/park/${park.slug}`);
    await page.getByRole("link", { name: "Add the first photo" }).click();
    const userId = await signIn(page, park.slug, "Riley R");
    await upload(page, "New ledge");

    const [sub] = await sql<
      { id: string }[]
    >`SELECT id FROM photo_submissions WHERE user_id = ${userId}`;
    // Waiting: listed for the uploader, absent from the park, and not fetchable.
    await page.goto("/account");
    await expect(page.getByText("Waiting for approval")).toBeVisible();
    for (const access of ["public/", ""]) {
      const res = await fetch(`${API}/storage/v1/object/${access}photo-submissions/${sub!.id}.jpg`);
      expect(res.ok).toBe(false);
    }

    const owner = await (await browser.newContext()).newPage();
    await openAdmin(owner);
    const waiting = card(owner, park.name);
    await expect(waiting.getByLabel("Credit")).toHaveValue("Riley R");
    await waiting.getByLabel(/Description for people/).fill("A concrete ledge");
    await waiting.getByRole("button", { name: "Approve" }).click();
    await expect(card(owner, park.name)).toHaveCount(0);

    const path = `parks/${park.slug}/u-${sub!.id}`;
    const file = await fetch(publicFile(path));
    expect(file.ok).toBe(true);
    const meta = await sharp(Buffer.from(await file.arrayBuffer())).metadata();
    expect(meta).toMatchObject({ width: 400, format: "jpeg" });
    expect(meta.exif).toBeUndefined();

    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(`/park/${park.slug}`);
    await visitor.getByRole("button", { name: "View photo 1 of 1" }).click();
    await expect(visitor.getByRole("img", { name: "A concrete ledge" }).last()).toBeVisible();
    await expect(visitor.getByText("Riley R")).toBeVisible();
    await visitor.getByRole("link", { name: "Report this photo" }).click();
    await visitor.getByLabel(/What's wrong/).fill("My kid is in this");
    await visitor.getByRole("button", { name: "Send report" }).click();
    await expect(visitor.getByRole("heading", { name: "Thanks for telling us" })).toBeVisible();

    await owner.reload();
    const reported = card(owner, "My kid is in this");
    await reported.getByLabel(/Reason/).fill("Someone asked us to remove it");
    await reported.getByRole("button", { name: "Take down" }).click();
    await expect(card(owner, "My kid is in this")).toHaveCount(0);
    expect(await sql`SELECT 1 FROM park_photos WHERE storage_path = ${path}`).toHaveLength(0);
    await page.goto("/account");
    await expect(page.getByText("Taken down")).toBeVisible();
    await expect(page.getByText("Someone asked us to remove it")).toBeVisible();
  });

  test("decline tells the uploader why; block stops new uploads", async ({ page, browser }) => {
    const park = await newPark();
    const userId = await signIn(page, park.slug, "Sam Spam");
    await upload(page);
    const owner = await (await browser.newContext()).newPage();
    await openAdmin(owner);
    await card(owner, park.name)
      .getByLabel(/Reason/)
      .fill("Too blurry");
    await card(owner, park.name).getByRole("button", { name: "Decline", exact: true }).click();
    await expect(card(owner, park.name)).toHaveCount(0);
    await page.goto("/account");
    await expect(page.getByText("Too blurry")).toBeVisible();

    await page.goto(`/park/${park.slug}/photos`);
    await upload(page);
    await owner.reload();
    await card(owner, park.name)
      .getByRole("button", { name: /^Block Sam Spam/ })
      .click();
    await expect(card(owner, park.name)).toHaveCount(0);

    await page.goto(`/park/${park.slug}/photos`);
    await page.getByLabel("Choose photos").setInputFiles(await photo());
    await page.getByLabel(/I took these photos/).check();
    await page.getByRole("button", { name: "Send photo" }).click();
    await expect(page.getByText(/paused on this account for security/)).toBeVisible();
    const files = await sql`
      SELECT 1 FROM storage.objects o JOIN photo_submissions s ON o.name = s.id::text || '.jpg'
      WHERE s.user_id = ${userId}`;
    expect(files).toHaveLength(0);
  });

  test("people can delete their own photo, but not someone else's", async ({ page, browser }) => {
    const park = await newPark();
    const mine = await signIn(page, park.slug, "Owner One");
    await upload(page);
    const other = await (await browser.newContext()).newPage();
    await signIn(other, park.slug, "Owner Two");
    await upload(other);
    const [target] = await sql<
      { id: string }[]
    >`SELECT id FROM photo_submissions WHERE user_id = ${mine}`;

    // Point the other person's delete button at my photo.
    await other.goto("/account");
    await other.locator("input[name=id]").evaluate((el, id) => {
      (el as HTMLInputElement).value = id;
    }, target!.id);
    await other.getByRole("button", { name: /Delete photo/ }).click();
    await other.waitForLoadState("networkidle");
    expect(await sql`SELECT 1 FROM photo_submissions WHERE id = ${target!.id}`).toHaveLength(1);

    await page.goto("/account");
    await page.getByRole("button", { name: /Delete photo/ }).click();
    await expect(page.getByRole("heading", { name: "My photos" })).toHaveCount(0);
    expect(await sql`SELECT 1 FROM photo_submissions WHERE id = ${target!.id}`).toHaveLength(0);
  });

  test("the server enforces the limit, even for simultaneous uploads", async ({ page }) => {
    const park = await newPark();
    const userId = await signIn(page, park.slug, "Busy Bee");
    await sql`INSERT INTO photo_submissions (park_id, user_id, status)
      SELECT ${park.id}, ${userId}, 'declined' FROM generate_series(1, 98)`;
    await sql`UPDATE profiles SET human_checked_at = now() WHERE id = ${userId}`;
    const { buffer } = await photo();
    const statuses = await Promise.all(
      [1, 2, 3, 4].map(async () =>
        (
          await page.request.post("/api/photo-submissions", {
            multipart: {
              parkId: String(park.id),
              permission: "yes",
              photo: { name: "a.jpg", mimeType: "image/jpeg", buffer },
            },
          })
        ).status(),
      ),
    );
    expect(statuses.sort()).toEqual([200, 200, 429, 429]);
  });

  test("a busy new account gets a CAPTCHA, then a clear limit, until it's trusted", async ({
    page,
    browser,
  }) => {
    const park = await newPark();
    const userId = await signIn(page, park.slug, "Super Fan");
    const fill = (n: number) => sql`INSERT INTO photo_submissions (park_id, user_id, status)
      SELECT ${park.id}, ${userId}, 'declined' FROM generate_series(1, ${n}::int)`;
    await fill(20);

    // Stand-ins for Cloudflare, which tests can't reach. verifyCaptcha has unit tests.
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.turnstile = { remove() {}, render(el, o) {
          const b = document.createElement("button");
          b.type = "button"; b.textContent = "I am human"; b.onclick = () => o.callback("t");
          el.append(b); return "w"; } };`,
      }),
    );
    await page.route("**/api/human-check", async (route) => {
      await sql`UPDATE profiles SET human_checked_at = now() WHERE id = ${userId}`;
      await route.fulfill({ json: { ok: true } });
    });
    const trySend = async () => {
      await page.goto(`/park/${park.slug}/photos`);
      await page.getByLabel("Choose photos").setInputFiles(await photo());
      await page.getByLabel(/I took these photos/).check();
      await page.getByRole("button", { name: "Send photo" }).click();
    };

    await trySend();
    await page.getByRole("button", { name: "I am human" }).click();
    await expect(page.getByText(/Thanks! We got your photo/)).toBeVisible();

    await fill(80);
    await trySend();
    await expect(page.getByText(/reached today's limit for new accounts/)).toBeVisible();
    await expect(page.getByRole("link", { name: "mike@paskateparks.com" }).first()).toBeVisible();

    const owner = await (await browser.newContext()).newPage();
    await openAdmin(owner);
    await card(owner, park.name)
      .getByRole("button", { name: /^Trust Super Fan/ })
      .click();
    await expect(card(owner, park.name).getByRole("button", { name: /^Trust/ })).toHaveCount(0);
    await trySend();
    await expect(page.getByText(/on the park page now/)).toBeVisible();

    // Trusted, so it's live without approval, and the owner gets to check it.
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(`/park/${park.slug}`);
    await expect(visitor.getByRole("button", { name: "View photo 1 of 1" })).toBeVisible();
    await owner.reload();
    const live = card(owner, park.name).filter({ hasText: "first from now on" });
    await live.getByRole("button", { name: /^Review Super Fan/ }).click();
    await expect(live).toHaveCount(0);
    await trySend();
    await expect(page.getByText(/reached today's limit/)).toBeVisible();
  });

  test("credits link to Instagram only while the person wants that", async ({ page, browser }) => {
    const park = await newPark();
    const userId = await signIn(page, park.slug, "Insta Jess");
    await sql`UPDATE profiles SET trusted = true WHERE id = ${userId}`;
    await upload(page);

    const visitor = await (await browser.newContext()).newPage();
    const link = visitor.getByRole("link", { name: /Insta Jess/ });
    const openPhoto = async () => {
      await visitor.goto(`/park/${park.slug}`);
      await visitor.getByRole("button", { name: "View photo 1 of 1" }).click();
      await expect(visitor.getByText("Insta Jess")).toBeVisible();
    };
    const save = async () => {
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByText("Saved.")).toBeVisible();
    };

    await page.goto("/account");
    await page.getByLabel(/^Instagram/).fill("two words");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/doesn't look like an Instagram name/)).toBeVisible();
    await page.getByLabel(/^Instagram/).fill("@Insta.Jess");
    await save();
    await openPhoto();
    await expect(link).toHaveCount(0);

    await page.goto("/account");
    await page.getByLabel(/Link my name/).check();
    await save();
    await openPhoto();
    await expect(link).toHaveAttribute("href", "https://www.instagram.com/insta.jess/");

    await page.goto("/account");
    await page.getByLabel(/Link my name/).uncheck();
    await save();
    await openPhoto();
    await expect(link).toHaveCount(0);
  });

  test("the server refuses strangers, non-photos and missing permission", async ({
    page,
    request,
  }) => {
    const park = await newPark();
    const file = { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") };
    const multipart = { parkId: String(park.id), permission: "yes", photo: file };
    expect((await request.post("/api/photo-submissions", { multipart })).status()).toBe(401);
    await signIn(page, park.slug, "Odd File");
    const post = (m: typeof multipart) =>
      page.request.post("/api/photo-submissions", { multipart: m });
    expect((await post(multipart)).status()).toBe(415);
    expect((await post({ ...multipart, permission: "" })).status()).toBe(400);
    expect((await post({ ...multipart, parkId: "999999" })).status()).toBe(404);
  });

  test("amenity: note and photo show beside it, and undo brings back the old note", async ({
    page,
    browser,
  }) => {
    const park = await newPark();
    await signIn(page, park.slug, "Jess");
    const owner = await (await browser.newContext()).newPage();
    await openAdmin(owner);
    const visitor = await (await browser.newContext()).newPage();
    const parking = visitor.locator("details").filter({ hasText: "Parking" });
    const openParking = async () => {
      await visitor.goto(`/park/${park.slug}`);
      await parking.locator("summary").click();
    };

    const sendNote = async (body: string) => {
      await page.goto(`/park/${park.slug}/amenity/parking`);
      await page.getByRole("textbox").fill(body);
      await page.getByRole("button", { name: "Send note" }).click();
      await expect(page.getByText(/We'll check your note/)).toBeVisible();
      await owner.goto("/admin/photos");
      await card(owner, park.name).getByRole("button", { name: "Approve note" }).click();
      await expect(card(owner, park.name)).toHaveCount(0);
    };

    await openParking();
    await expect(visitor.getByLabel("Parking: Not known yet")).toBeVisible();
    await sendNote("Paid lot across the street");
    await openParking();
    await expect(parking.getByText("Paid lot across the street")).toBeVisible();
    await expect(parking.getByText(/^Updated by Jess, /)).toBeVisible();

    await sendNote("Free spots in the corner of the paid lot");
    await openParking();
    await expect(parking.getByText("Free spots in the corner")).toBeVisible();
    await expect(parking.getByText("Paid lot across the street")).toHaveCount(0);

    await owner
      .getByRole("listitem")
      .filter({ hasText: "Free spots" })
      .filter({ hasText: park.name })
      .getByRole("button", { name: "Undo" })
      .click();
    await expect(
      owner.getByRole("listitem").filter({ hasText: "Free spots" }).filter({ hasText: park.name }),
    ).toHaveCount(0);
    await openParking();
    await expect(parking.getByText("Paid lot across the street")).toBeVisible();

    // Two photos in turn: the second replaces the first, and neither joins the gallery.
    for (let i = 0; i < 2; i++) {
      await page.goto(`/park/${park.slug}/amenity/parking`);
      await page.getByLabel("Choose a photo").setInputFiles(await photo());
      await page.getByLabel(/I took these photos/).check();
      await page.getByRole("button", { name: "Send photo" }).click();
      await expect(page.getByText(/Thanks! We got your photo/)).toBeVisible();
      await owner.goto("/admin/photos");
      await card(owner, park.name).getByRole("button", { name: "Approve" }).click();
      await expect(card(owner, park.name)).toHaveCount(0);
    }
    await openParking();
    await expect(visitor.getByLabel("Parking: Available")).toBeVisible();
    await expect(parking.getByText("Photo by Jess")).toBeVisible();
    await expect(visitor.getByRole("region", { name: /photo gallery/ })).toHaveCount(0);
    const rows = await sql<{ status: string; stored: boolean }[]>`
      SELECT status, storage_path IS NOT NULL AS stored FROM photo_submissions
      WHERE park_id = ${park.id} ORDER BY created_at`;
    expect(rows).toEqual([
      { status: "replaced", stored: false },
      { status: "approved", stored: true },
    ]);
    const files = await sql`SELECT 1 FROM storage.objects
      WHERE bucket_id = 'photos' AND name LIKE ${`parks/${park.slug}/%`}`;
    expect(files).toHaveLength(3); // one photo, three sizes
  });

  test("a trusted person's note is live right away, and the owner can undo or clear it", async ({
    page,
    browser,
  }) => {
    const park = await newPark();
    const userId = await signIn(page, park.slug, "Local Lee");
    const visitor = await (await browser.newContext()).newPage();
    const parking = visitor.locator("details").filter({ hasText: "Parking" });
    const openParking = async () => {
      await visitor.goto(`/park/${park.slug}`);
      await parking.locator("summary").click();
    };
    const sendNote = async (body: string, reply: RegExp) => {
      await page.goto(`/park/${park.slug}/amenity/parking`);
      await page.getByRole("textbox").fill(body);
      await page.getByRole("button", { name: "Send note" }).click();
      await expect(page.getByText(reply)).toBeVisible();
    };
    const live = /Your note is on the park page now/;

    // Trust also replaces the suggestion they had waiting.
    await sendNote("Old suggestion", /We'll check your note/);
    await sql`UPDATE profiles SET trusted = true WHERE id = ${userId}`;
    await sendNote("Park behind the rink", live);
    await sendNote("Bad wording", live);
    expect(
      await sql`SELECT body, status, unchecked FROM amenity_notes
        WHERE park_id = ${park.id} ORDER BY created_at`,
    ).toEqual([
      { body: "Park behind the rink", status: "approved", unchecked: true },
      { body: "Bad wording", status: "approved", unchecked: true },
    ]);
    await openParking();
    await expect(parking.getByText("Bad wording")).toBeVisible();

    const owner = await (await browser.newContext()).newPage();
    await openAdmin(owner);
    const bad = card(owner, park.name).filter({ hasText: "Bad wording" });
    await expect(bad.getByText("Before this: Park behind the rink")).toBeVisible();
    await bad.getByRole("button", { name: "Undo note" }).click();
    await expect(bad).toHaveCount(0);
    await openParking();
    await expect(parking.getByText("Park behind the rink")).toBeVisible();

    await owner.getByRole("button", { name: "All of these notes are fine" }).click();
    await expect(card(owner, park.name)).toHaveCount(0);
    await openParking();
    await expect(parking.getByText("Park behind the rink")).toBeVisible();

    await sql`UPDATE profiles SET trusted = false WHERE id = ${userId}`;
    await sendNote("Needs a look", /We'll check your note/);
  });

  test("deleting an account keeps what was approved without the name, and drops the rest", async () => {
    const park = await newPark();
    const [user] = await sql<{ id: string }[]>`
      INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), ${`gone-${run}@e2e.local`}) RETURNING id`;
    const path = `parks/${park.slug}/u-test`;
    await sql`INSERT INTO photo_submissions (park_id, user_id, status, storage_path) VALUES
      (${park.id}, ${user!.id}, 'approved', ${path}), (${park.id}, ${user!.id}, 'pending', NULL)`;
    await sql`INSERT INTO amenity_notes (park_id, user_id, amenity, body, status) VALUES
      (${park.id}, ${user!.id}, 'parking', 'Kept', 'approved'),
      (${park.id}, ${user!.id}, 'parking', 'Dropped', 'pending')`;
    await sql`INSERT INTO park_photos (park_id, storage_path, credit) VALUES (${park.id}, ${path}, 'Gone Person')`;
    await sql`DELETE FROM auth.users WHERE id = ${user!.id}`;
    expect(await sql`SELECT credit FROM park_photos WHERE storage_path = ${path}`).toEqual([
      { credit: null },
    ]);
    expect(
      await sql`SELECT status, user_id FROM photo_submissions WHERE park_id = ${park.id}`,
    ).toEqual([{ status: "approved", user_id: null }]);
    expect(await sql`SELECT body, user_id FROM amenity_notes WHERE park_id = ${park.id}`).toEqual([
      { body: "Kept", user_id: null },
    ]);
  });
});
