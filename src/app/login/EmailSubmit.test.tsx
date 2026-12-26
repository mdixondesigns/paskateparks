import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EmailSubmit } from "./EmailSubmit";

vi.mock("@/lib/turnstile-browser", () => ({ loadTurnstile: () => Promise.resolve() }));

const button = () => screen.getByRole<HTMLButtonElement>("button", { name: "Email me a link" });

describe("EmailSubmit", () => {
  let pass: (token: string) => void;
  const turnstile = {
    render: vi.fn((_el: HTMLElement, options: { callback(token: string): void }) => {
      pass = options.callback;
      return "w1";
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };

  beforeEach(() => vi.stubGlobal("turnstile", turnstile));
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("is a plain button without a site key", () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    render(<EmailSubmit className="" />);
    expect(button().disabled).toBe(false);
    expect(turnstile.render).not.toHaveBeenCalled();
  });

  it("waits for the check, sends its token, and gets a new one for the next try", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "key");
    let finish = () => {};
    const sent = vi.fn();
    const action = async (form: FormData) => {
      sent(form.get("captcha"));
      await new Promise<void>((resolve) => (finish = resolve));
    };
    render(
      <form action={action}>
        <EmailSubmit className="" />
      </form>,
    );
    expect(button().disabled).toBe(true);
    await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
    act(() => pass("token-1"));
    expect(button().disabled).toBe(false);

    await act(async () => button().click());
    expect(sent).toHaveBeenCalledWith("token-1");
    await act(async () => finish());
    expect(turnstile.reset).toHaveBeenCalledWith("w1");
    expect(button().disabled).toBe(true);
  });
});
