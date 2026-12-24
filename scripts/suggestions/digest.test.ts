import { describe, expect, it } from "vitest";

import { formatDigest, type DigestRow } from "./digest";

let id = 0;
const row = (text: string, visit: string | null = "quick:a"): DigestRow => ({
  id: ++id,
  slug: "ambler",
  park: "Ambler",
  text,
  visit,
});

describe("formatDigest", () => {
  it("is empty when there is nothing to report", () => {
    expect(formatDigest([])).toBe("");
  });

  it("counts visits, keeps each visit's latest answer, and flags conflicts", () => {
    const out = formatDigest([
      row("[quick] lights=no", "quick:a"),
      row("[quick] lights=yes", "quick:a"),
      row("[quick] lights=yes", "quick:b"),
      row("[quick] bathroom=yes", "quick:a"),
      row("[quick] bathroom=no", "quick:b"),
      row("[quick] obstacles=stair,pool_bowl", "quick:a"),
    ]);
    expect(out).toContain("- [ ] Does it have lights? Yes (2)\n");
    expect(out).toContain("Is there a bathroom? Yes (1), No (1) **People disagree.**");
    expect(out).toContain("- [ ] Which of these does it have? Stairs (1), Bowl (1)");
  });

  it("never repeats text a visitor typed", () => {
    const out = formatDigest([
      row("call me at 555-1234"),
      row("[quick] lights=@everyone"),
      row("[quick] credit"),
    ]);
    expect(out).not.toMatch(/555|everyone/);
    expect(out).toContain("2 written suggestion(s)");
    expect(out).toContain("1 visitor(s) asked for credit");
  });
});
