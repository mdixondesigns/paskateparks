interface Props {
  parkCity: string;
}

// Section 9 — Programming module per D27 / VISUAL-DESIGN.md §12.
// Renders ONLY when park.programming === true. Template-level CTAs (not per-park).
//
// CTAs link to /find-a-coach and /become-a-coach which we haven't built yet —
// they'll 404 in phase 4, that's expected. Real routes land later.
export function ProgrammingModule({ parkCity }: Props) {
  return (
    <section
      aria-labelledby="programming-heading"
      className="pattern-dark on-dark rounded-card mx-4 my-4 px-6 py-8"
      data-section="programming"
    >
      <p className="eyebrow text-yellow">For parents · the coaching team</p>
      <h2 id="programming-heading" className="section-title mt-3">
        New to skateparks? You&apos;re not alone — most parents aren&apos;t either.
      </h2>
      <p className="text-cream-dim mt-3 max-w-prose">
        We help families get comfortable at the park, learn the basics, and find skating they
        actually enjoy.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <a href="/find-a-coach" className="btn btn-primary">
          Find a coach in {parkCity} →
        </a>
        <a href="/become-a-coach" className="btn btn-ghost">
          Become a coach
        </a>
      </div>
    </section>
  );
}
