"use client";

import { useEffect, useRef, useState } from "react";

import { CONTACT_EMAIL } from "@/lib/photos";

interface Turnstile {
  render(
    el: HTMLElement,
    options: { sitekey: string; callback(token: string): void; "error-callback"(): void },
  ): string;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<void> | undefined;
function load(): Promise<void> {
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

/** Cloudflare's "are you human" box. Loaded only when someone needs it. */
export function HumanCheck({ onPass }: { onPass: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pass = useRef(onPass);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    pass.current = onPass;
  });

  useEffect(() => {
    let widget: string | undefined;
    let gone = false;
    load()
      .then(() => {
        if (gone || !box.current || !window.turnstile) return;
        widget = window.turnstile.render(box.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
          "error-callback": () => setFailed(true),
          callback: async (token) => {
            const res = await fetch("/api/human-check", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token }),
            }).catch(() => null);
            if (res?.ok) pass.current();
            else setFailed(true);
          },
        });
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      if (widget) window.turnstile?.remove(widget);
    };
  }, []);

  return (
    <div>
      <p className="mb-3 font-medium">
        That&apos;s a lot of photos, thank you! Do this quick check to show you&apos;re not a robot,
        then keep going.
      </p>
      <div ref={box} />
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-red-800">
          The check didn&apos;t work. Reload the page to try again, or email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      ) : null}
    </div>
  );
}
