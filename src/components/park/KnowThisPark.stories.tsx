import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { buildPark } from "@/lib/park-fixtures";
import { questionsForPark } from "@/lib/park-questions";

import { KnowThisPark } from "./KnowThisPark";

const meta = {
  title: "Park/KnowThisPark",
  component: KnowThisPark,
} satisfies Meta<typeof KnowThisPark>;

export default meta;
type Story = StoryObj<typeof meta>;

// Answering shows the "didn't save" message here: Storybook has no
// /api/suggestions route. Use "Not sure" to step through the questions.
export const EmptyPage: Story = {
  args: {
    parkId: 1,
    parkName: "Ambler Skatepark",
    questions: questionsForPark(buildPark({ description: null, hours: null })),
  },
};
