import Link from "next/link";

import { NavLinks } from "./NavLinks";

export function SiteHeader() {
  return (
    <header className="bg-paper shrink-0">
      <div className="flex items-center justify-between px-4 py-2 lg:px-6">
        <Link
          href="/"
          className="font-display flex min-h-12 items-center rounded-lg text-2xl font-extrabold tracking-tight"
        >
          PA Skateparks
        </Link>
        <nav aria-label="Primary">
          <NavLinks />
        </nav>
      </div>
      <div className="ply h-2" aria-hidden="true" />
    </header>
  );
}
