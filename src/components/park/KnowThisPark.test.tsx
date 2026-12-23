import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildPark } from "@/lib/park-fixtures";
import { questionsForPark } from "@/lib/park-questions";

import { KnowThisPark } from "./KnowThisPark";

const all = questionsForPark(buildPark({ description: null, hours: null }));
const pick = (...ids: string[]) => all.filter((q) => ids.includes(q.id));
const fetchMock = vi.fn();
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function show(questions = all) {
  render(<KnowThisPark parkId={7} parkName="Test Park" questions={questions} />);
}

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("KnowThisPark", () => {
  it("renders nothing when there is nothing to ask", () => {
    const { container } = render(<KnowThisPark parkId={7} parkName="Test Park" questions={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("saves each answer as it is given, then the credit name", async () => {
    show(pick("lights", "obstacles"));
    click("Yes");
    const heading = await screen.findByRole("heading", { name: "Which of these does it have?" });
    expect(document.activeElement).toBe(heading);

    click("Bowl");
    click("Stairs");
    click("Next");
    fireEvent.change(await screen.findByLabelText(/first name or Instagram/), {
      target: { value: "@skater" },
    });
    click("Finish");
    await screen.findByText("Thank you!");

    expect(sent()).toMatchObject([
      { parkId: 7, changeDescription: "[quick] lights=yes" },
      { parkId: 7, changeDescription: "[quick] obstacles=pool_bowl,stair" },
      { parkId: 7, changeDescription: "[quick] credit", name: "@skater" },
    ]);
    expect(new Set(sent().map((b) => b.reason)).size).toBe(1);
  });

  it("'Not sure' moves on without saving", () => {
    show(pick("lights"));
    click("Not sure");
    expect(screen.getByText("No problem.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops asking once someone says the park is gone", async () => {
    show();
    click("It's gone");
    await screen.findByText(/Want credit/);
  });

  it("keeps the question and says so when saving fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    show(pick("lights", "bathroom"));
    click("Yes");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("didn’t save"));
    expect(screen.getByText("Does it have lights?")).toBeInTheDocument();
  });
});
