"use client";

import { usePathname } from "next/navigation";

// Site-wide footer rendered on every route EXCEPT the homepage. The home
// page has its own compact footer baked into the bottom of the synced list
// pane (HomeFooter) so the layout reads list-then-footer rather than
// list-then-map-then-footer. Hiding here keeps the rest of the site (about,
// privacy, county, obstacle, park standalone) on the canonical layout.
export function Footer() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <footer className="mt-auto shrink-0 pt-12">
      <div className="pattern-dark on-dark bg-ink-deep">
        <div className="ply ply-b" aria-hidden="true" />
        <div className="mx-auto max-w-2xl px-4 py-8">
          <nav aria-label="Footer">
            <ul role="list" className="flex flex-wrap gap-x-6">
              <li>
                <a
                  href="/about"
                  className="hover:text-yellow inline-flex min-h-11 items-center font-bold"
                >
                  About
                </a>
              </li>
              <li>
                <a
                  href="/privacy"
                  className="hover:text-yellow inline-flex min-h-11 items-center font-bold"
                >
                  Privacy
                </a>
              </li>
            </ul>
          </nav>
          <p className="text-cream-dimmer mt-3 text-base">
            © {new Date().getFullYear()} Pennsylvania Skateparks
          </p>
        </div>
      </div>
    </footer>
  );
}
