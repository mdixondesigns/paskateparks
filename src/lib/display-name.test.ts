import { describe, expect, it } from "vitest";

import { parseDisplayName } from "./display-name";

describe("parseDisplayName", () => {
  it("trims", () => expect(parseDisplayName("  Sam  ")).toBe("Sam"));

  it("rejects empty, whitespace-only and missing names", () => {
    expect(parseDisplayName("")).toBeNull();
    expect(parseDisplayName("   ")).toBeNull();
    expect(parseDisplayName(null)).toBeNull();
  });

  it("allows 50 characters and rejects 51", () => {
    expect(parseDisplayName("a".repeat(50))).toBe("a".repeat(50));
    expect(parseDisplayName("a".repeat(51))).toBeNull();
  });

  it("counts an emoji as one character, like Postgres does", () => {
    expect(parseDisplayName("🛹".repeat(50))).toBe("🛹".repeat(50));
  });
});
