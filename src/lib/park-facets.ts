// Homepage filters: which buttons exist, and which parks each one matches.
//
// Two kinds of facet:
//   • Features (indoor, concrete, bowl, lights…) are set only from a positive
//     fact in the database. A park nobody has filled in lacks the facet, so
//     it is hidden while that filter is on. The UI says so.
//   • Riding (skateboards/scooters/bikes) works the other way round: allowed
//     unless a source rules it out (content/GUIDELINES.md, "Who can ride").
//
// There is deliberately no "Free" filter: `parks.fee` defaults to false, so
// it can't tell "free" from "nobody checked" (same file).
//
// Pure + client-safe. Types only from the schema.

import type { amenityType, obstacleType, parkType, ridingSurface } from "@/db/schema";

type AmenityType = (typeof amenityType.enumValues)[number];
type ObstacleType = (typeof obstacleType.enumValues)[number];
type ParkType = (typeof parkType.enumValues)[number];
type RidingSurface = (typeof ridingSurface.enumValues)[number];

export const PRIMARY_FACETS = [
  { id: "indoor", label: "Indoor" },
  { id: "concrete", label: "Concrete" },
] as const;

const RIDING_FACETS = [
  { id: "skateboards", label: "Skateboards" },
  { id: "scooters", label: "Scooters" },
  { id: "bikes", label: "Bikes" },
] as const;

const AMENITY_FACETS = [
  { id: "lights", label: "Lights" },
  { id: "bathroom", label: "Bathroom" },
] as const;

// The obstacles people search for, most-searched first. Not all 38: the rest
// are rare or niche, and each still has its own /obstacle/<slug> page.
const OBSTACLE_FACETS = [
  { id: "bowl", label: "Bowl", obstacles: ["pool_bowl", "amoeba_pool"] },
  { id: "mini_ramp", label: "Mini ramp", obstacles: ["mini_ramp"] },
  { id: "quarter_pipe", label: "Quarter pipe", obstacles: ["quarter_pipe"] },
  { id: "ledge", label: "Ledge / grind box", obstacles: ["grind_box_ledge"] },
  { id: "flat_rail", label: "Flat rail", obstacles: ["flat_rail"] },
  { id: "handrail", label: "Handrail", obstacles: ["handrail"] },
  { id: "stairs", label: "Stairs", obstacles: ["stair"] },
  { id: "bank", label: "Bank / wedge", obstacles: ["bank_wedge"] },
  { id: "hubba", label: "Hubba", obstacles: ["hubba"] },
  { id: "manual_pad", label: "Manual pad", obstacles: ["manual_pad"] },
  { id: "funbox", label: "Funbox", obstacles: ["funbox"] },
  { id: "hip", label: "Hip", obstacles: ["hip"] },
  { id: "pyramid", label: "Pyramid", obstacles: ["pyramid"] },
  { id: "spine", label: "Spine", obstacles: ["spine"] },
  { id: "kicker", label: "Kicker", obstacles: ["kicker_launch_ramp"] },
  { id: "wallride", label: "Wallride", obstacles: ["wallride"] },
  { id: "pump_track", label: "Pump track", obstacles: ["pump_track"] },
] as const satisfies readonly { id: string; label: string; obstacles: readonly ObstacleType[] }[];

/** Groups behind the "More filters" button, in display order. */
export const MORE_FACET_GROUPS = [
  { title: "Obstacles", facets: OBSTACLE_FACETS },
  { title: "Allowed to ride", facets: RIDING_FACETS },
  { title: "Amenities", facets: AMENITY_FACETS },
] as const;

export type ParkFacet =
  | (typeof PRIMARY_FACETS)[number]["id"]
  | (typeof MORE_FACET_GROUPS)[number]["facets"][number]["id"];

export function isRidingFacet(facet: ParkFacet): boolean {
  return RIDING_FACETS.some((f) => f.id === facet);
}

export function isPrimaryFacet(facet: ParkFacet): boolean {
  return PRIMARY_FACETS.some((f) => f.id === facet);
}

export function facetsFor(park: {
  parkType: ParkType | null;
  allowsSkateboards: boolean;
  allowsScooters: boolean;
  allowsBikes: boolean;
  surfaces: readonly RidingSurface[];
  /** Amenity types confirmed present. */
  amenities: readonly AmenityType[];
  obstacles: readonly ObstacleType[];
}): ParkFacet[] {
  const out: ParkFacet[] = [];
  if (park.parkType === "indoor_park") out.push("indoor");
  if (park.parkType === "concrete_park" || park.surfaces.includes("concrete")) out.push("concrete");
  if (park.allowsSkateboards) out.push("skateboards");
  if (park.allowsScooters) out.push("scooters");
  if (park.allowsBikes) out.push("bikes");
  if (park.amenities.includes("lights")) out.push("lights");
  if (park.amenities.includes("bathroom")) out.push("bathroom");
  for (const { id, obstacles } of OBSTACLE_FACETS) {
    if (obstacles.some((o) => park.obstacles.includes(o))) out.push(id);
  }
  return out;
}

/** Parks that have every active facet (AND). No active facets = all parks. */
export function filterByFacets<T extends { facets: readonly ParkFacet[] }>(
  parks: readonly T[],
  active: readonly ParkFacet[],
): T[] {
  return parks.filter((p) => active.every((f) => p.facets.includes(f)));
}
