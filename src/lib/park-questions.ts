import type { ParkWithRelations } from "@/lib/park-query";

// "Do you know this park?" prompt: which questions a park page still needs
// answered, and how one tap is stored in the existing `suggestions` table.
//
// Answers reuse POST /api/suggestions, so there is no migration:
//   changeDescription = "[quick] lights=yes"   (see encodeQuickAnswer)
//   reason            = "quick:<random id>"    (groups one visit's answers)
// scripts/suggestions-digest.ts reads them back. Only values listed here are
// ever counted, so visitor-written text can't reach the public digest issue.

export interface ParkQuestion {
  id: string;
  prompt: string;
  /** Several options can be picked at once. */
  multi?: boolean;
  options: ReadonlyArray<{ value: string; label: string }>;
}

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

type Park = Pick<
  ParkWithRelations,
  "status" | "description" | "hours" | "amenities" | "obstacles" | "surfaces"
>;

const lacksAmenity = (type: Park["amenities"][number]["type"]) => (p: Park) =>
  !p.amenities.some((a) => a.type === type);

// Rules and status have DB defaults, so a value can't tell us whether anyone
// checked it. A page with no description has never been researched: ask there.
const neverResearched = (p: Park) => !p.description;

// Asked in this order: easiest and most useful first, since people stop early.
const QUESTIONS: ReadonlyArray<ParkQuestion & { needed: (p: Park) => boolean }> = [
  {
    id: "still_there",
    prompt: "Is this skatepark still there?",
    options: [
      { value: "yes", label: "Yes" },
      { value: "closed_for_now", label: "Closed for now" },
      { value: "gone", label: "It's gone" },
    ],
    needed: neverResearched,
  },
  {
    id: "lights",
    prompt: "Does it have lights?",
    options: YES_NO,
    needed: lacksAmenity("lights"),
  },
  {
    id: "surface",
    prompt: "What is it mostly made of?",
    options: [
      { value: "concrete", label: "Concrete" },
      { value: "asphalt", label: "Asphalt" },
      { value: "wood", label: "Wood" },
      { value: "other", label: "Something else" },
    ],
    needed: (p) => p.surfaces.length === 0,
  },
  {
    id: "obstacles",
    prompt: "Which of these does it have?",
    multi: true,
    options: [
      { value: "quarter_pipe", label: "Quarter pipe" },
      { value: "pool_bowl", label: "Bowl" },
      { value: "mini_ramp", label: "Mini ramp" },
      { value: "flat_rail", label: "Flat rail" },
      { value: "grind_box_ledge", label: "Ledge or box" },
      { value: "stair", label: "Stairs" },
      { value: "bank_wedge", label: "Bank" },
      { value: "pump_track", label: "Pump track" },
    ],
    needed: (p) => p.obstacles.length === 0,
  },
  {
    id: "bathroom",
    prompt: "Is there a bathroom?",
    options: YES_NO,
    needed: lacksAmenity("bathroom"),
  },
  {
    id: "hours",
    prompt: "When is it open?",
    options: [
      { value: "dawn_to_dusk", label: "Dawn to dusk" },
      { value: "set_hours", label: "Set hours" },
      { value: "always", label: "Always open" },
    ],
    needed: (p) => !p.hours,
  },
  {
    id: "helmets",
    prompt: "Is there a sign about helmets?",
    options: [
      { value: "required", label: "Required" },
      { value: "recommended", label: "Recommended" },
      { value: "none_posted", label: "No sign" },
    ],
    needed: neverResearched,
  },
  {
    id: "scooters",
    prompt: "Are scooters allowed?",
    options: YES_NO,
    needed: neverResearched,
  },
  { id: "bikes", prompt: "Are bikes allowed?", options: YES_NO, needed: neverResearched },
  {
    id: "fee",
    prompt: "Does it cost money to skate?",
    options: YES_NO,
    needed: neverResearched,
  },
  {
    id: "parking",
    prompt: "Is there parking?",
    options: YES_NO,
    needed: lacksAmenity("parking"),
  },
  {
    id: "drinking_water",
    prompt: "Is there drinking water?",
    options: YES_NO,
    needed: lacksAmenity("drinking_water"),
  },
];

/** Empty when the page has all four basics (or the park is permanently closed). */
export function questionsForPark(park: Park): ParkQuestion[] {
  const missingBasics =
    !park.hours ||
    park.amenities.length === 0 ||
    park.obstacles.length === 0 ||
    park.surfaces.length === 0;
  if (!missingBasics || park.status === "permanently_closed") return [];
  // Drop `needed`: functions can't be passed to a client component.
  return QUESTIONS.filter((q) => q.needed(park)).map(({ id, prompt, multi, options }) => ({
    id,
    prompt,
    multi,
    options,
  }));
}

export const QUICK_PREFIX = "[quick] ";
export const QUICK_CREDIT = `${QUICK_PREFIX}credit`;

export function encodeQuickAnswer(questionId: string, values: string[]): string {
  return `${QUICK_PREFIX}${questionId}=${values.join(",")}`;
}

/** Null unless the question and every value are ones we ask. */
export function decodeQuickAnswer(
  text: string,
): { question: ParkQuestion; labels: string[] } | null {
  if (!text.startsWith(QUICK_PREFIX)) return null;
  const [id, raw = ""] = text.slice(QUICK_PREFIX.length).split("=");
  const question = QUESTIONS.find((q) => q.id === id);
  if (!question) return null;
  const values = [...new Set(raw.split(","))];
  if (!question.multi && values.length > 1) return null;
  const labels = values.map((v) => question.options.find((o) => o.value === v)?.label);
  return labels.every((l) => l !== undefined) ? { question, labels: labels as string[] } : null;
}
