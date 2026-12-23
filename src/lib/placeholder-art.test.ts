import { describe, expect, it } from "vitest";

import { placeholderArt } from "./placeholder-art";

describe("placeholderArt", () => {
  it("gives a park the same art every time", () => {
    expect(placeholderArt("Ambler Skatepark")).toBe(placeholderArt("Ambler Skatepark"));
  });

  it("varies across parks", () => {
    const names = ["Ambler", "Ashton Hill", "Beaty", "Bloomsburg", "Boyce", "Brockway", "Conway"];
    expect(new Set(names.map(placeholderArt)).size).toBeGreaterThan(2);
  });

  it("handles an empty name", () => {
    expect(placeholderArt("")).toMatch(/^art bg-\w+ art-\w+$/);
  });
});
