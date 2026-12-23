import Link from "next/link";

// Compact homepage footer rendered at the bottom of the SyncedMapList's
// scrollable list pane. The site-wide Footer is hidden on / so this is the
// only footer the user sees on the homepage. Copyright + privacy link only
// (no about link by user request).
export function HomeFooter() {
  return (
    <footer className="text-ink-70 px-4 pt-4 pb-28 text-base lg:pb-8">
      <p>
        © {new Date().getFullYear()} Pennsylvania Skateparks ·{" "}
        <Link href="/privacy" className="link">
          Privacy
        </Link>
      </p>
    </footer>
  );
}
