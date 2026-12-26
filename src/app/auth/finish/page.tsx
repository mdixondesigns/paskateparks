import type { Metadata } from "next";

import { linkSignInAction } from "@/app/login/actions";

export const metadata: Metadata = {
  title: "Finish signing in | Pennsylvania Skateparks",
  robots: { index: false },
};

// The button is the point: see src/app/auth/confirm/route.ts.
export default function FinishPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight">You&apos;re almost in</h1>
      <form action={linkSignInAction}>
        <button
          type="submit"
          className="min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
        >
          Finish signing in
        </button>
      </form>
    </main>
  );
}
