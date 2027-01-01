import { describe, expect, it } from "vitest";

import { metaDescription } from "./meta-description";

describe("metaDescription", () => {
  it("removes tags and keeps paragraphs apart", () => {
    expect(metaDescription("<p>Two <strong>bowls</strong>.</p>\n\n<p>Free to skate.</p>")).toBe(
      "Two bowls. Free to skate.",
    );
  });

  it("decodes entities", () => {
    expect(metaDescription("Boyce&#8217;s bowls &amp; rails&nbsp;&#x2013; open")).toBe(
      "Boyce’s bowls & rails – open",
    );
  });

  it("cuts long text at a word, within the limit", () => {
    const out = metaDescription(`<p>${"concrete ".repeat(40)}</p>`)!;
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out).toMatch(/concrete…$/);
  });

  it("returns null when there is no text", () => {
    expect(metaDescription(null)).toBeNull();
    expect(metaDescription("<p> </p>")).toBeNull();
  });
});
