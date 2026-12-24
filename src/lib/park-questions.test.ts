import { describe, expect, it } from "vitest";

import { obstacleType, ridingSurface } from "@/db/schema";
import { buildPark, richPark } from "@/lib/park-fixtures";

import { decodeQuickAnswer, encodeQuickAnswer, questionsForPark } from "./park-questions";

const empty = buildPark({ description: null, hours: null });
const ids = (p: typeof empty) => questionsForPark(p).map((q) => q.id);

describe("questionsForPark", () => {
  it("asks an empty page everything, starting with whether the park exists", () => {
    expect(ids(empty)).toHaveLength(12);
    expect(ids(empty)[0]).toBe("still_there");
  });

  it("asks nothing when the basics are filled in, or the park is gone", () => {
    expect(ids(richPark)).toEqual([]);
    expect(ids({ ...empty, status: "permanently_closed" })).toEqual([]);
  });

  it("asks a researched page only for what is missing", () => {
    expect(ids({ ...richPark, hours: null })).toEqual(["hours"]);
  });

  it("offers only obstacles and surfaces the database accepts", () => {
    const values = (id: string) =>
      questionsForPark(empty)
        .find((q) => q.id === id)!
        .options.map((o) => o.value);
    expect(obstacleType.enumValues).toEqual(expect.arrayContaining(values("obstacles")));
    expect(ridingSurface.enumValues).toEqual(expect.arrayContaining(values("surface")));
  });
});

describe("quick answer encoding", () => {
  it("round-trips single and multiple answers", () => {
    expect(decodeQuickAnswer(encodeQuickAnswer("lights", ["yes"]))?.labels).toEqual(["Yes"]);
    expect(
      decodeQuickAnswer(encodeQuickAnswer("obstacles", ["stair", "pool_bowl"]))?.labels,
    ).toEqual(["Stairs", "Bowl"]);
  });

  it("rejects anything we did not ask", () => {
    for (const text of [
      "the lights are broken",
      "[quick] credit",
      "[quick] lights=@someone",
      "[quick] lights=yes,no",
      "[quick] lights",
      "[quick] nope=yes",
    ]) {
      expect(decodeQuickAnswer(text)).toBeNull();
    }
  });
});
