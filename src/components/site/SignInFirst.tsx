import { signInToContributeAction } from "@/app/login/actions";

/** A sign-in button that comes back to `next` afterward. */
export function SignInFirst({ next, label }: { next: string; label: string }) {
  return (
    <form action={signInToContributeAction}>
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        className="min-h-11 w-full rounded-lg bg-black px-4 py-2.5 font-bold text-white hover:bg-neutral-800"
      >
        {label}
      </button>
    </form>
  );
}
