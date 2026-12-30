import type { Metadata } from "next";
import Link from "next/link";

import { codeSignInAction, emailSignInAction, googleSignInAction } from "./actions";
import { EmailSubmit } from "./EmailSubmit";

// Never show raw Supabase errors: they can reveal whether an account exists.
const ERROR_COPY: Record<string, string> = {
  email: "We couldn't send that email. Check the address and try again.",
  wait: "We just sent an email. Wait a minute, then try again.",
  captcha: "We couldn't confirm you're not a robot. Try again, or continue with Google.",
  code: "That code didn't work. Check it, or start over to get a new one.",
  expired: "That sign-in link is expired or already used. Enter your email to get a new one.",
  google: "Google sign-in didn't finish. Try again, or use your email.",
};

function errorCopy(code: string | undefined): string | null {
  if (!code) return null;
  return ERROR_COPY[code] ?? "Something went wrong. Please try again.";
}

export const metadata: Metadata = {
  title: "Sign in | Pennsylvania Skateparks",
  robots: { index: false },
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string; sent?: string }>;
}

const inputClass =
  "w-full rounded-lg border border-neutral-500 px-3 py-2 text-base focus:outline-2 focus:outline-offset-1";
const labelClass = "mb-1 block text-sm font-bold";
const primaryClass =
  "min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800";

// One page for new and returning people: signing in creates the account.
// Server component + server actions. The CAPTCHA is the only client JS.
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const error = errorCopy(params.error);
  const alert = error ? (
    <p
      role="alert"
      className="mb-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {error}
    </p>
  ) : null;

  if (params.sent) {
    return (
      <main id="main" className="mx-auto w-full max-w-sm px-4 py-16">
        <h1 className="mb-4 text-2xl font-extrabold tracking-tight">Check your email</h1>
        <p className="mb-4 text-base">
          We sent you a sign-in link and a code. Open the link, or enter the code here.
        </p>
        <p className="mb-6 text-base">
          <strong>Don&apos;t see it? Check your spam folder.</strong> Look for an email from PA
          Skateparks, and mark it “not spam” so the next one reaches your inbox.
        </p>
        {alert}
        <form action={codeSignInAction} className="flex flex-col gap-4">
          <div>
            <label htmlFor="code" className={labelClass}>
              Code
            </label>
            <input
              id="code"
              name="code"
              type="text"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              className={inputClass}
            />
          </div>
          <button type="submit" className={primaryClass}>
            Sign in
          </button>
        </form>
        <p className="mt-6 text-sm text-neutral-600">
          Still nothing? You can{" "}
          <Link href="/login" className="underline">
            start over
          </Link>
          .
        </p>
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="mb-2 text-2xl font-extrabold tracking-tight">Sign in or join</h1>
      <p className="mb-6 text-sm text-neutral-600">No password needed.</p>
      {alert}

      <form action={googleSignInAction}>
        <button
          type="submit"
          className="min-h-11 w-full rounded-lg border border-neutral-500 bg-white px-4 py-2.5 font-bold hover:bg-neutral-50"
        >
          Continue with Google
        </button>
      </form>

      <p className="my-4 text-center text-sm text-neutral-600">or</p>

      <form action={emailSignInAction} className="flex flex-col gap-4">
        <div>
          <label htmlFor="email" className={labelClass}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={inputClass}
          />
        </div>
        <EmailSubmit className={primaryClass} />
      </form>

      <p className="mt-6 text-sm text-neutral-600">
        See how we handle your details in our{" "}
        <Link href="/privacy" className="underline">
          privacy policy
        </Link>
        .
      </p>
    </main>
  );
}
