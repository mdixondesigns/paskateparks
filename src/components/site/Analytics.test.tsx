import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@next/third-parties/google", () => ({
  GoogleAnalytics: ({ gaId }: { gaId: string }) => <span data-testid="ga">{gaId}</span>,
}));

import { render, screen } from "@testing-library/react";

import { Analytics } from "./Analytics";

describe("Analytics", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("renders nothing outside production", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const { container } = render(<Analytics />);
    expect(container).toBeEmptyDOMElement();
  });

  it("loads GA4 with the PA Skateparks ID in production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
    render(<Analytics />);
    expect(screen.getByTestId("ga")).toHaveTextContent("G-M77Q0PE27J");
  });

  it("uses the env override when set", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-TEST123");
    render(<Analytics />);
    expect(screen.getByTestId("ga")).toHaveTextContent("G-TEST123");
  });
});
