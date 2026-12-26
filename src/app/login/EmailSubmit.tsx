"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { loadTurnstile } from "@/lib/turnstile-browser";

/**
 * "Email me a link", behind Cloudflare's "are you human" box. Bots used the old
 * sign-up form to email strangers. Supabase checks the token, not us: it works
 * once, and checking there also stops bots that skip this page. Without a site
 * key it's a plain button.
 */
export function EmailSubmit({ className }: { className: string }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const { pending } = useFormStatus();
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!siteKey) return;
    let gone = false;
    loadTurnstile()
      .then(() => {
        if (gone || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: siteKey,
          "response-field": false,
          callback: (value) => {
            setToken(value);
            setFailed(false);
          },
          "expired-callback": () => setToken(""),
          "error-callback": () => {
            setToken("");
            setFailed(true);
          },
        });
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, [siteKey]);

  // A token works once. If sending failed we're still here, so get a new one.
  useEffect(() => {
    if (!pending) return;
    return () => {
      setToken("");
      if (widget.current) window.turnstile?.reset(widget.current);
    };
  }, [pending]);

  return (
    <>
      {siteKey ? (
        <>
          <div ref={box} />
          <input type="hidden" name="captcha" value={token} />
        </>
      ) : null}
      {failed ? (
        <p role="alert" className="text-sm text-red-800">
          The robot check didn&apos;t load. Reload the page to try again, or continue with Google.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || (Boolean(siteKey) && !token)}
        className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
      >
        Email me a link
      </button>
    </>
  );
}
