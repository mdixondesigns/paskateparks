import { describe, expect, it } from "vitest";

import { parseInstagram } from "./instagram";

describe("parseInstagram", () => {
  it("accepts a handle however people type it", () => {
    for (const input of [
      "sk8.jess",
      " @Sk8.Jess ",
      "https://www.instagram.com/sk8.jess/",
      "instagram.com/sk8.jess?igsh=abc",
    ]) {
      expect(parseInstagram(input)).toBe("sk8.jess");
    }
  });

  it("tells empty from invalid", () => {
    expect(parseInstagram("  ")).toBeNull();
    expect(parseInstagram(null)).toBeNull();
    for (const bad of [
      "two words",
      "https://evil.com/jess",
      "javascript:alert(1)",
      "a".repeat(31),
    ]) {
      expect(parseInstagram(bad)).toBeUndefined();
    }
  });
});
