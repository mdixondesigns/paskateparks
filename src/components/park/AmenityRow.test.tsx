import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { AmenityRow } from "./AmenityRow";
import type { ParkWithRelations } from "@/lib/park-query";

type Amenity = ParkWithRelations["amenities"][number];

function amenity(partial: Partial<Amenity>): Amenity {
  return {
    parkId: 1,
    type: "bathroom",
    present: false,
    notes: null,
    photoPath: null,
    ...partial,
  };
}

const Row = ({ amenity: a }: { amenity: Amenity }) => <AmenityRow type={a.type} amenity={a} />;

describe("AmenityRow — D18 universal Y/N + Notes + Photo", () => {
  it("renders the present state with an Available status icon", () => {
    render(<Row amenity={amenity({ type: "parking", present: true })} />);
    expect(screen.getByText(/Parking/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Parking: Available/i)).toBeInTheDocument();
  });

  it("renders the absent state with a Not available status icon", () => {
    render(<Row amenity={amenity({ type: "lights", present: false })} />);
    expect(screen.getByLabelText(/Lights: Not available/i)).toBeInTheDocument();
  });

  it("renders as a plain row (no <details>) when there are no notes and no photo", () => {
    const { container } = render(<Row amenity={amenity({ type: "lights", present: false })} />);
    expect(container.querySelector("details")).not.toBeInTheDocument();
  });

  it("renders as a <details> accordion, collapsed by default, when notes are present", () => {
    const { container } = render(
      <Row
        amenity={amenity({
          type: "onsite_shop",
          present: false,
          notes: "No onsite shop, but Plank Eye is 0.3mi away.",
        })}
      />,
    );
    const details = container.querySelector("details");
    expect(details).toBeInTheDocument();
    expect(details).not.toHaveAttribute("open");
    // Notes are in the DOM even collapsed — <details> hides content via the
    // browser's native collapse, not by unmounting it.
    expect(screen.getByText(/No onsite shop, but Plank Eye is 0.3mi away/i)).toBeInTheDocument();
  });

  it("does not render a notes paragraph when notes is null", () => {
    render(<Row amenity={amenity({ type: "drinking_water", present: false })} />);
    expect(screen.queryByText(/italic/i)).not.toBeInTheDocument();
  });
});

describe("AmenityRow with visitor contributions", () => {
  const ID = "0b8f7c1e-2f4a-4c55-9d53-8a2c3f1e9b77";

  it("shows an unknown amenity with a way to add to it", () => {
    render(<AmenityRow type="parking" editHref="/park/fdr/amenity/parking" />);
    expect(screen.getByLabelText("Parking: Not known yet")).toBeInTheDocument();
    expect(screen.getByText("Add a photo or note")).toHaveAttribute(
      "href",
      "/park/fdr/amenity/parking",
    );
  });

  it("shows our note and the community note with who updated it and when", () => {
    render(
      <AmenityRow
        type="parking"
        amenity={amenity({ type: "parking", present: true, notes: "Paid lot" })}
        community={{
          note: {
            body: "Free spots in the corner",
            author: "Jess",
            instagram: "sk8.jess",
            updatedAt: new Date("2027-03-10T12:00:00Z"),
          },
        }}
      />,
    );
    expect(screen.getByText("Paid lot")).toBeInTheDocument();
    expect(screen.getByText("Free spots in the corner")).toBeInTheDocument();
    expect(screen.getByText(/^Updated/)).toHaveTextContent(/^Updated by Jess.*, March 2027$/);
    expect(screen.getByRole("link", { name: /Jess on Instagram/, hidden: true })).toHaveAttribute(
      "href",
      "https://www.instagram.com/sk8.jess/",
    );
  });

  it("treats an approved photo as proof the amenity is there", () => {
    render(
      <AmenityRow
        type="bathroom"
        amenity={amenity({ present: false })}
        community={{ photo: { storagePath: `parks/fdr/u-${ID}`, credit: null, instagram: null } }}
      />,
    );
    expect(screen.getByLabelText("Bathroom: Available")).toBeInTheDocument();
    expect(screen.getByText("Report photo")).toHaveAttribute("href", `/photos/report/${ID}`);
  });
});
