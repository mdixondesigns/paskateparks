// Loads Cloudflare's Turnstile script in the browser, once. turnstile.ts is the
// server half.

interface Turnstile {
  render(
    el: HTMLElement,
    options: {
      sitekey: string;
      callback(token: string): void;
      "error-callback"(): void;
      "expired-callback"?(): void;
      /** Off when the caller passes the token on itself. */
      "response-field"?: boolean;
    },
  ): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<void> | undefined;
export function loadTurnstile(): Promise<void> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined; // so the next attempt can retry
      reject(new Error("Turnstile did not load"));
    };
    document.head.append(script);
  });
  return loading;
}
