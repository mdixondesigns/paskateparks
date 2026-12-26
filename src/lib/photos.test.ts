import { describe, expect, it } from "vitest";

import {
  allowance,
  cleanText,
  isTrusted,
  isContributePath,
  visitorPhotoId,
  visitorPhotoPath,
} from "./photos";

const ID = "0b8f7c1e-2f4a-4c55-9d53-8a2c3f1e9b77";

describe("isContributePath", () => {
  it("accepts only a park's add-photos and amenity pages, so sign-in can't redirect elsewhere", () => {
    expect(isContributePath("/park/fdr/photos")).toBe(true);
    expect(isContributePath("/park/fdr/amenity/drinking_water")).toBe(true);
    for (const bad of [
      "//evil.com/park/fdr/photos",
      "https://evil.com/park/fdr/photos",
      "/park/fdr",
      "/park/fdr/photos/x",
      "/park/../photos",
      "",
      undefined,
    ]) {
      expect(isContributePath(bad)).toBe(false);
    }
  });
});

describe("visitorPhotoId", () => {
  it("matches uploads, not the site's own photos", () => {
    expect(visitorPhotoId(visitorPhotoPath("fdr", ID))).toBe(ID);
    expect(visitorPhotoId("parks/fdr/photo-01")).toBeNull();
    expect(visitorPhotoId("parks/fdr/i12-01")).toBeNull();
  });
});

describe("cleanText", () => {
  it("trims, cuts to length and turns empty into null", () => {
    expect(cleanText("  hi  ", 10)).toBe("hi");
    expect(cleanText("🛹🛹🛹", 2)).toBe("🛹🛹");
    expect(cleanText("   ", 10)).toBeNull();
    expect(cleanText(null, 10)).toBeNull();
  });
});

describe("allowance", () => {
  const person = {
    blocked: false,
    trusted: false,
    today: 0,
    checked: false,
    captchaOn: true,
  };
  const check = (change: Partial<typeof person>) => allowance({ ...person, ...change });

  it("asks new accounts for a CAPTCHA at 20 a day and stops them at 100", () => {
    expect(check({ today: 19 })).toBe("ok");
    expect(check({ today: 20 })).toBe("check");
    expect(check({ today: 99, checked: true })).toBe("ok");
    expect(check({ today: 100, checked: true })).toBe("too_many");
  });

  it("stops at 20 when no CAPTCHA is set up", () => {
    expect(check({ today: 20, captchaOn: false })).toBe("too_many");
  });

  it("has no limit for trusted people", () => {
    expect(check({ today: 500, trusted: true })).toBe("ok");
  });

  it("always stops blocked people", () => {
    expect(check({ blocked: true, trusted: true })).toBe("not_allowed");
  });
});

describe("isTrusted", () => {
  it("is earned with three approved photos, unless the owner decided", () => {
    expect(isTrusted(null, 2)).toBe(false);
    expect(isTrusted(null, 3)).toBe(true);
    expect(isTrusted(true, 0)).toBe(true);
    expect(isTrusted(false, 50)).toBe(false);
  });
});
