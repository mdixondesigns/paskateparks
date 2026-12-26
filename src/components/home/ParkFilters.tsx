"use client";

import { useId, useState } from "react";

import {
  MORE_FACET_GROUPS,
  PRIMARY_FACETS,
  isPrimaryFacet,
  isRidingFacet,
  type ParkFacet,
} from "@/lib/park-facets";

interface Props {
  active: readonly ParkFacet[];
  onToggle: (facet: ParkFacet) => void;
  onClear: () => void;
  className?: string;
}

const CHIP =
  "min-h-11 rounded border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2";

// Homepage filters: primary buttons always visible, the rest behind "More
// filters". Rendered above the search input, and again over the full-screen
// mobile map (which covers the list). Which filters are on lives in
// SyncedMapList so both copies agree; open/closed is local to each copy.
export function ParkFilters({ active, onToggle, onClear, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const moreCount = active.filter((f) => !isPrimaryFacet(f)).length;

  function chips(facets: readonly { id: ParkFacet; label: string }[]) {
    return facets.map(({ id, label }) => {
      const pressed = active.includes(id);
      return (
        <button
          key={id}
          type="button"
          aria-pressed={pressed}
          onClick={() => onToggle(id)}
          className={`${CHIP} ${
            pressed ? "border-black bg-black text-white" : "bg-white hover:bg-neutral-100"
          }`}
        >
          {label}
        </button>
      );
    });
  }

  return (
    <div role="group" aria-label="Filter parks" className={className}>
      <div className="flex flex-wrap items-center gap-2">
        {chips(PRIMARY_FACETS)}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className={`${CHIP} bg-white hover:bg-neutral-100`}
        >
          {open ? "Fewer filters" : "More filters"}
          {moreCount > 0 ? ` (${moreCount})` : ""}
        </button>
        {active.length > 0 ? (
          <button type="button" onClick={onClear} className="min-h-11 px-2 text-sm underline">
            Clear
          </button>
        ) : null}
      </div>

      <div
        id={panelId}
        hidden={!open}
        className="mt-3 max-h-[45dvh] overflow-y-auto border-t pt-3 lg:max-h-none"
      >
        {MORE_FACET_GROUPS.map(({ title, facets }) => (
          <div key={title} role="group" aria-label={title} className="mb-4">
            <p className="mb-2 text-sm font-bold">{title}</p>
            <div className="flex flex-wrap gap-2">{chips(facets)}</div>
          </div>
        ))}
      </div>

      {active.some((f) => !isRidingFacet(f)) ? (
        <p className="mt-2 text-sm text-neutral-600">
          Parks we don&rsquo;t have these details for yet are hidden.
        </p>
      ) : null}
      {active.some(isRidingFacet) ? (
        <p className="mt-2 text-sm text-neutral-600">
          We haven&rsquo;t confirmed riding rules at every park. Check the posted sign.
        </p>
      ) : null}
    </div>
  );
}
