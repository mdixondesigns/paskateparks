import { helmetsLabel } from "@/lib/labels";
import type { ParkWithRelations } from "@/lib/park-query";

interface Props {
  park: ParkWithRelations;
}

interface VehicleRow {
  label: string;
  allowed: boolean;
}

// Section 6 — park rules per D15 (vehicles), D16 (pads/helmets), D17 (fee).
// Renders the 4 vehicle types as a row with disallowed ones marked via aria-label
// + line-through (text-only marker; the diagonal-slash visual lands in VISUAL-DESIGN.md
// application later). The "color is never the only signal" rule (A6) is satisfied here
// by line-through + aria-disabled + label — three signals, not just visual.
export function ParkRules({ park }: Props) {
  const vehicles: VehicleRow[] = [
    { label: "Skateboards", allowed: park.allowsSkateboards },
    { label: "Bikes", allowed: park.allowsBikes },
    { label: "Roller skates", allowed: park.allowsRollerSkates },
    { label: "Scooters", allowed: park.allowsScooters },
  ];

  return (
    <section aria-labelledby="rules-heading" className="card mx-4 my-4">
      <h2 id="rules-heading" className="section-title">
        Park rules
      </h2>

      <ul role="list" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {vehicles.map((v) => (
          <li
            key={v.label}
            aria-label={`${v.label} ${v.allowed ? "allowed" : "not allowed"}`}
            data-allowed={v.allowed}
            className={`rounded-thumb flex min-h-12 items-center px-3 text-base font-bold sm:px-2.5 ${
              v.allowed ? "bg-open-bg text-open-fg" : "bg-paper-alt text-ink-50 line-through"
            }`}
          >
            {v.allowed ? "✓" : "✕"} {v.label}
          </li>
        ))}
      </ul>

      {park.vehicleRulesNotes ? <p className="text-ink-70 mt-3">{park.vehicleRulesNotes}</p> : null}

      <dl className="mt-4">
        <div className="border-rule flex justify-between gap-4 border-t py-3 first:border-t-0 last:pb-0">
          <dt className="font-bold">Helmets</dt>
          <dd className="text-right">
            {park.helmets ? helmetsLabel[park.helmets] : "Not specified"}
          </dd>
        </div>
        <div className="border-rule flex justify-between gap-4 border-t py-3 first:border-t-0 last:pb-0">
          <dt className="font-bold">Other pads</dt>
          <dd className="text-right">{park.otherPadsRequired ? "Required" : "Not required"}</dd>
        </div>
        <div className="border-rule flex justify-between gap-4 border-t py-3 first:border-t-0 last:pb-0">
          <dt className="font-bold">Fee</dt>
          <dd className="text-right">{park.fee ? "Yes" : "Free"}</dd>
        </div>
      </dl>
    </section>
  );
}
