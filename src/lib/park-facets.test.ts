import { describe, expect, it } from "vitest";

import { facetsFor, filterByFacets } from "./park-facets";

const BLANK: Parameters<typeof facetsFor>[0] = {
  parkType: null,
  allowsSkateboards: true,
  allowsScooters: true,
  allowsBikes: true,
  surfaces: [],
  amenities: [],
  obstacles: [],
};
const RIDING = ["skateboards", "scooters", "bikes"];

describe("facetsFor", () => {
  it("gives a park with no recorded details only the riding defaults", () => {
    expect(facetsFor(BLANK)).toEqual(RIDING);
  });

  it("drops a riding facet only when the park rules it out", () => {
    expect(facetsFor({ ...BLANK, allowsBikes: false })).toEqual(["skateboards", "scooters"]);
  });

  it("counts concrete from either the surface or the park type", () => {
    expect(facetsFor({ ...BLANK, surfaces: ["concrete"] })).toContain("concrete");
    expect(facetsFor({ ...BLANK, parkType: "concrete_park" })).toContain("concrete");
    expect(facetsFor({ ...BLANK, surfaces: ["wood"] })).not.toContain("concrete");
  });

  it("maps park type, amenities and obstacles", () => {
    const facets = facetsFor({
      ...BLANK,
      parkType: "indoor_park",
      amenities: ["lights", "parking"],
      obstacles: ["amoeba_pool", "mini_ramp"],
    });
    expect(facets).toEqual(["indoor", ...RIDING, "lights", "bowl", "mini_ramp"]);
  });
});

describe("filterByFacets", () => {
  const both = { id: 1, facets: ["lights", "bowl"] as const };
  const lit = { id: 2, facets: ["lights"] as const };
  const none = { id: 3, facets: [] as const };
  const parks = [both, lit, none];

  it("returns everything when nothing is active", () => {
    expect(filterByFacets(parks, [])).toEqual(parks);
  });

  it("requires every active facet (AND)", () => {
    expect(filterByFacets(parks, ["lights"])).toEqual([both, lit]);
    expect(filterByFacets(parks, ["lights", "bowl"])).toEqual([both]);
    expect(filterByFacets(parks, ["indoor"])).toEqual([]);
  });
});
