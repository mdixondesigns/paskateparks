import { test, expect, type Page } from "@playwright/test";

// Passwordless sign-in E2E (docs/designs/accounts-and-photos-v2.md, phase 1).
//
// Runs ONLY against the local Supabase stack, because it reads sign-in emails
// from the local mail trap and creates real users. Guarded by E2E_LOCAL_AUTH=1
// so a plain `playwright test` can never create users in a hosted project.
//
// To run (config.toml needs a recent Supabase CLI):
//   supabase start
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local publishable key> pnpm dev
//   E2E_LOCAL_AUTH=1 pnpm exec playwright test e2e/auth.spec.ts --project desktop-chromium
//
// Not covered: Google's own screens. The button and the return trip are.

const LOCAL_AUTH = process.env.E2E_LOCAL_AUTH === "1";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const API = process.env.SUPABASE_LOCAL_URL ?? "http://127.0.0.1:54321";
const PUBLISHABLE =
  process.env.SUPABASE_LOCAL_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

test.describe("Passwordless sign-in", () => {
  test.skip(!LOCAL_AUTH, "E2E_LOCAL_AUTH=1 + local Supabase stack required");

  test.beforeEach(({}, testInfo) => {
    testInfo.skip(
      testInfo.project.name !== "desktop-chromium",
      "HTML forms + server actions; one browser is enough.",
    );
  });

  // Unique emails, so the suite can be rerun without resets.
  const runId = Date.now().toString(36);
  const address = (name: string) => `${name}-${runId}@e2e.local`;

  /** Waits for the nth sign-in email to an address (1 = first). */
  async function signInEmail(email: string, nth = 1): Promise<{ link: string; code: string }> {
    for (let attempt = 0; attempt < 30; attempt++) {
      const list = await fetch(`${MAILPIT}/api/v1/search?query=to:${encodeURIComponent(email)}`);
      const { messages } = (await list.json()) as { messages: Array<{ ID: string }> };
      if (messages.length >= nth) {
        // Newest first.
        const res = await fetch(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`);
        const { HTML } = (await res.json()) as { HTML: string };
        const link = HTML.match(/http:\/\/localhost:3000\/auth\/confirm[^"]+/)?.[0];
        const code = HTML.match(/<strong>(\d+)<\/strong>/)?.[1];
        if (!link || !code) throw new Error("Email is missing its link or code");
        return { link: link.replace(/&amp;/g, "&"), code };
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`No sign-in email arrived for ${email}`);
  }

  async function askForEmail(page: Page, email: string) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  }

  async function finishWelcome(page: Page, name: string) {
    await expect(page).toHaveURL(/\/welcome$/);
    await page.getByLabel("Display name").fill(name);
    await page.getByLabel("I am 13 or older").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }

  const alert = (page: Page) => page.locator("main").getByRole("alert");

  test("new person: link → welcome → rename → sign out → back in with a code", async ({ page }) => {
    const email = address("flagship");
    await askForEmail(page, email);
    await page.goto((await signInEmail(email)).link);
    await expect(page).toHaveURL(/\/auth\/finish$/); // no token in the page URL
    await page.getByRole("button", { name: "Finish signing in" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    await page.getByLabel("Parent").check();
    await finishWelcome(page, "Flagship Tester");

    await page.getByLabel("Display name").fill("Renamed Tester");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login$/);

    // Returning people skip the welcome step.
    await askForEmail(page, email);
    await page.getByLabel("Code").fill((await signInEmail(email, 2)).code);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { name: "Renamed Tester" })).toBeVisible();
  });

  test("link survives an email scanner and opens in a different browser", async ({
    page,
    browser,
    request,
  }) => {
    const email = address("scanner");
    await askForEmail(page, email);
    const { link } = await signInEmail(email);
    await request.get(link); // the scanner

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(link);
    await otherPage.getByRole("button", { name: "Finish signing in" }).click();
    await finishWelcome(otherPage, "Other Browser");

    // Used once, so it can't sign anyone else in.
    await page.goto(link);
    await page.getByRole("button", { name: "Finish signing in" }).click();
    await expect(alert(page)).toHaveText(/expired or already used/);
    await other.close();
  });

  test("a wrong code can be retried", async ({ page }) => {
    const email = address("wrongcode");
    await askForEmail(page, email);
    const { code } = await signInEmail(email);
    await page.getByLabel("Code").fill(code === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(alert(page)).toHaveText(/code didn't work/);
    await page.getByLabel("Code").fill(` ${code.slice(0, 3)} ${code.slice(3)} `);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test("welcome can't be skipped, and needs the age confirmation", async ({ page }) => {
    const email = address("age");
    await askForEmail(page, email);
    await page.getByLabel("Code").fill((await signInEmail(email)).code);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/welcome$/);

    // Bypass the browser's own check to prove the server enforces it.
    await page
      .locator("form")
      .first()
      .evaluate((form: HTMLFormElement) => {
        form.noValidate = true;
      });
    await page.getByLabel("Display name").fill("Too Young");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(alert(page)).toHaveText(/13 and older/);
  });

  test("a password registered first on someone else's email never works", async ({ page }) => {
    const email = address("hijack");
    const post = (path: string) =>
      fetch(`${API}/auth/v1/${path}`, {
        method: "POST",
        headers: { apikey: PUBLISHABLE, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "attacker-pass-1" }),
      });
    expect((await post("signup")).status).toBe(200);
    await new Promise((r) => setTimeout(r, 1500)); // local limit: 1 email/second

    await askForEmail(page, email);
    await page.getByLabel("Code").fill((await signInEmail(email, 2)).code);
    await page.getByRole("button", { name: "Sign in" }).click();
    await finishWelcome(page, "Real Owner");
    expect((await post("token?grant_type=password")).status).toBe(400);
  });

  test("Google: the button goes to Supabase's Google sign-in with our return address", async ({
    page,
  }) => {
    // Supabase's authorize URL is the last stop before Google.
    let authorizeUrl = "";
    await page.route(`${API}/auth/v1/authorize**`, (route) => {
      authorizeUrl = route.request().url();
      return route.fulfill({ body: "stub" });
    });
    await page.goto("/login");
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect.poll(() => authorizeUrl).toContain("provider=google");
    expect(new URL(authorizeUrl).searchParams.get("redirect_to")).toBe(
      "http://localhost:3000/auth/callback",
    );
  });

  test("Google: the return trip swaps a code for a session", async ({ page }) => {
    // Google can't run locally. Supabase hands back the same kind of one-time
    // code when its own verify URL is opened, so use that to reach /auth/callback.
    const email = address("callback");
    await askForEmail(page, email);
    const token = new URL((await signInEmail(email)).link).searchParams.get("token_hash")!;
    const returnTo = encodeURIComponent("http://localhost:3000/auth/callback");
    await page.goto(`${API}/auth/v1/verify?token=${token}&type=signup&redirect_to=${returnTo}`);
    await finishWelcome(page, "Came Back");
  });

  test("Google: cancelling shows a clear next step", async ({ page }) => {
    await page.goto("/auth/callback?error=access_denied");
    await expect(alert(page)).toHaveText(/Google sign-in didn't finish/);
  });

  test("signed-out visits to /account and /welcome go to /login", async ({ page }) => {
    for (const path of ["/account", "/welcome"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test("garbage and missing link tokens show a clear error", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=garbage&type=email");
    await page.getByRole("button", { name: "Finish signing in" }).click();
    await expect(alert(page)).toHaveText(/expired or already used/);
    await page.goto("/auth/confirm");
    await expect(alert(page)).toHaveText(/expired or already used/);
  });
});
