"use client";

import { useEffect, useRef, useState } from "react";

import { encodeQuickAnswer, QUICK_CREDIT, type ParkQuestion } from "@/lib/park-questions";

interface Props {
  parkId: number;
  parkName: string;
  /** From questionsForPark(): only what this page is missing. */
  questions: ParkQuestion[];
}

type Step = "asking" | "credit" | "done";

const buttonClass =
  "min-h-11 rounded border border-gray-400 bg-white px-4 py-2 font-medium hover:bg-gray-100 disabled:opacity-50 aria-pressed:border-black aria-pressed:bg-black aria-pressed:text-white";
const linkClass = "min-h-11 px-1 text-sm underline disabled:opacity-50";

// "Do you know this park?" card, shown under the address while a page is
// missing basics. One tap answers a question and brings up the next. Each
// answer is saved as it's given, so stopping early loses nothing. Answers land
// in the `suggestions` table for review; nothing here publishes.
export function KnowThisPark({ parkId, parkName, questions }: Props) {
  const [step, setStep] = useState<Step>("asking");
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const visitId = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // The tapped button disappears with its question, so carry keyboard and
  // screen reader focus to the next one. Never on first load.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus({ preventScroll: true });
  }, [step, index]);

  const question = questions[index];
  if (!question) return null;

  async function save(changeDescription: string, name?: string): Promise<boolean> {
    visitId.current ??= Math.random().toString(36).slice(2, 12);
    setSending(true);
    setFailed(false);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parkId,
          changeDescription,
          name,
          reason: `quick:${visitId.current}`,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      setSending(false);
    }
  }

  function next(total: number, stop = false) {
    moved.current = true;
    setPicked([]);
    setFailed(false);
    if (!stop && index + 1 < questions.length) setIndex(index + 1);
    else setStep(total > 0 ? "credit" : "done");
  }

  async function answer(values: string[]) {
    if (!question || !(await save(encodeQuickAnswer(question.id, values)))) return;
    setAnswered(answered + 1);
    // No point asking about lights at a park that's gone.
    next(answered + 1, question.id === "still_there" && values[0] === "gone");
  }

  async function submitCredit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("credit") ?? "").trim();
    if (name && !(await save(QUICK_CREDIT, name))) return;
    moved.current = true;
    setStep("done");
  }

  return (
    <section aria-label="Do you know this park?" className="px-4 py-4">
      <div className="rounded border border-gray-400 bg-gray-50 p-4">
        {step === "asking" ? (
          <>
            <p className="text-sm">
              {answered === 0 ? (
                <>
                  <strong>Do you know this park?</strong> Help us fill in this page.
                </>
              ) : (
                <>
                  <strong>Thanks!</strong> Know anything else?
                </>
              )}
            </p>
            <h2 ref={headingRef} tabIndex={-1} className="mt-2 text-lg font-bold outline-none">
              {question.prompt}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {question.options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  disabled={sending}
                  aria-pressed={question.multi ? picked.includes(o.value) : undefined}
                  onClick={() =>
                    question.multi
                      ? setPicked((p) =>
                          p.includes(o.value) ? p.filter((v) => v !== o.value) : [...p, o.value],
                        )
                      : answer([o.value])
                  }
                  className={buttonClass}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {question.multi && picked.length > 0 ? (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => answer(picked)}
                  className="min-h-11 rounded bg-black px-4 py-2 font-medium text-white disabled:opacity-50"
                >
                  Next
                </button>
              ) : null}
              <button
                type="button"
                disabled={sending}
                onClick={() => next(answered)}
                className={linkClass}
              >
                Not sure
              </button>
              {answered > 0 ? (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => next(answered, true)}
                  className={linkClass}
                >
                  That&rsquo;s all I know
                </button>
              ) : null}
            </div>
          </>
        ) : step === "credit" ? (
          <form onSubmit={submitCredit}>
            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold outline-none">
              Thanks for helping! Want credit?
            </h2>
            <label htmlFor="know-credit" className="mt-1 block text-sm">
              Add a first name or Instagram handle. It&rsquo;s optional, and we may show it on the
              site.
            </label>
            <input
              id="know-credit"
              name="credit"
              type="text"
              maxLength={60}
              autoComplete="off"
              className="mt-2 w-full rounded border border-gray-400 bg-white px-3 py-2"
            />
            <button
              type="submit"
              disabled={sending}
              className="mt-3 min-h-11 rounded bg-black px-4 py-2 font-medium text-white disabled:opacity-50"
            >
              Finish
            </button>
          </form>
        ) : (
          <>
            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold outline-none">
              {answered > 0 ? "Thank you!" : "No problem."}
            </h2>
            <p className="mt-1 text-sm">
              {answered > 0
                ? `We review every answer before updating the ${parkName} page.`
                : "If you visit, come back and tell us what it's like."}
            </p>
          </>
        )}
        {failed ? (
          <p role="alert" className="mt-3 text-sm text-red-800">
            That didn&rsquo;t save. Please try again.
          </p>
        ) : null}
      </div>
    </section>
  );
}
