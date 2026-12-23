import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ProgrammingModule } from "./ProgrammingModule";

const meta = {
  title: "Park/ProgrammingModule",
  component: ProgrammingModule,
} satisfies Meta<typeof ProgrammingModule>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { parkCity: "Philadelphia" },
};
