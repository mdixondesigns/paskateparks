import type { ParkWithRelations } from "@/lib/park-query";

interface Props {
  status: ParkWithRelations["status"];
  reopenExpectedAt: ParkWithRelations["reopenExpectedAt"];
}

// Section 2 — status banner per D11.
// Silent when "open"; prominent role="alert" when temporarily or permanently closed.
// Permanently closed pages stay live as a historical record (per D11).
export function StatusBanner({ status, reopenExpectedAt }: Props) {
  if (status === "open") return null;

  const isTemp = status === "temporarily_closed";
  const label = isTemp ? "NOTE FROM THE EDITOR" : "THIS PARK IS NO LONGER OPEN";
  const body = isTemp
    ? reopenExpectedAt
      ? `This park is temporarily closed. Expected to reopen by ${reopenExpectedAt}.`
      : "This park is temporarily closed. We'll update when we know more."
    : "We're keeping this page as a historical record of what was here.";

  return (
    <aside
      role="alert"
      aria-live="polite"
      className={`rounded-row mx-4 my-4 px-5 py-4 ${isTemp ? "bg-yellow" : "bg-alert text-white"}`}
      data-status={status}
    >
      <p className="text-sm font-bold tracking-wider uppercase">{label}</p>
      <p className="mt-1">{body}</p>
    </aside>
  );
}
