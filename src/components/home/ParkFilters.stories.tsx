import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { ParkFacet } from "@/lib/park-facets";

import { ParkFilters } from "./ParkFilters";

const meta = {
  title: "Home/ParkFilters",
  component: ParkFilters,
  args: { active: [], onToggle: () => {}, onClear: () => {} },
} satisfies Meta<typeof ParkFilters>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoneActive: Story = {};

export const PrimaryAndHiddenActive: Story = { args: { active: ["concrete", "bowl", "scooters"] } };

function InteractiveFilters() {
  const [active, setActive] = useState<ParkFacet[]>([]);
  return (
    <ParkFilters
      active={active}
      onToggle={(f) =>
        setActive((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]))
      }
      onClear={() => setActive([])}
    />
  );
}

export const Interactive: Story = { render: () => <InteractiveFilters /> };
