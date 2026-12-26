import { afterEach, describe, expect, it, vi } from "vitest";

import { verifyCaptcha } from "./turnstile";

vi.mock("server-only", () => ({}));

const reply = (body: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

describe("verifyCaptcha", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("passes only when Cloudflare says so", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    reply({ success: true });
    expect(await verifyCaptcha("token")).toBe(true);
    reply({ success: false });
    expect(await verifyCaptcha("token")).toBe(false);
    reply({ success: true }, 500);
    expect(await verifyCaptcha("token")).toBe(false);
  });

  it("fails closed without a key or a token", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    reply({ success: true });
    expect(await verifyCaptcha("token")).toBe(false);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    expect(await verifyCaptcha("")).toBe(false);
  });
});
