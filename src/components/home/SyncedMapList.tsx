"use client";

// Phase 10 — synced map+list client island for /. Park-modal phase refactored
// the click semantics: list cards are now Next <Link> elements, and clicking
// a card opens the park-detail intercept modal (src/app/@modal/(.)park/[slug])
// rather than navigating away. The homepage stays mounted underneath.
//
// Two-pane synced view: list left, map right (desktop). List HTML is SSR'd
// by app/page.tsx (preserves D6 SEO bet); this client island hydrates the
// synced behavior over it.
//
//   ┌─ State (lifted from HomeParkList + MapView) ────────────────────────┐
//   │  userLocation     ← single source for both panes (blue dot + sort)  │
//   │  mapCenter        ← list sorts by distance from map center on pan   │
//   │  mapBounds        ← restored 2026-07-06. MapView.onMoveEnd.bounds;  │
//   │                     null until the map has mounted+fired its first  │
//   │                     moveend (mobile: null until "Map" tapped once). │
//   │  sort             ← list order. Picking size/updated also fits the  │
//   │                     map to all matching parks, because the list only│
//   │                     shows what's in view ("largest" should mean     │
//   │                     largest overall). Panning then narrows as usual.│
//   │  activeFacets     ← filter buttons. filteredParks = coordParks with   │
//   │                     every active facet; feeds BOTH the map pins and │
//   │                     the list. Toggling never moves the map.         │
//   │  visibleParks     ← mapBounds===null ? filteredParks :              │
//   │                     filterByBbox(filteredParks, mapBounds). No-coord│
//   │                     parks are EXCLUDED (matches the map's own       │
//   │                     hasCoords behavior) — only 1 park in the live   │
//   │                     DB lacks coords (see TODOS.md).                 │
//   │  fitAllRequestId  ← incremented by "See all parks"; MapView watches │
//   │                     it to re-run the fit-to-all-parks view.         │
//   │  popupOpenForId   ← popup-driven highlight target (hover/click)     │
//   │  modalParkId      ← URL-driven highlight target — derived from      │
//   │                     usePathname() matching /park/<slug>. While the  │
//   │                     intercept modal is open, the matching list      │
//   │                     card stays highlighted underneath.              │
//   │  selectedId       ← modalParkId ?? popupOpenForId (modal wins).     │
//   │                     Drives the persistent .card-selected highlight. │
//   │  hoveredParkId    ← list hover/focus → openPopup on the map         │
//   └─────────────────────────────────────────────────────────────────────┘
//
// Click-sync direction: list cards are <Link>; clicking opens the modal,
// URL updates to /park/<slug>, modalParkId becomes set, .card-selected
// highlights the card. While the modal is open the background list/map is
// `inert` (per <dialog>.showModal() — D6.1), so hover popups can't fire.
// List → map sync still drives via hover/focus (openPopup, no zoom).
// Marker → card sync via popupopen adds .card-selected (no scroll — removed
// per user request, the list no longer jumps when a marker is clicked);
// popupclose removes it unless the modal route is open.

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { filterByBbox, type LatLngBoundsLike } from "@/lib/bbox-filter";
import { hasCoords } from "@/lib/has-coords";
import { filterByFacets, type ParkFacet } from "@/lib/park-facets";
import type { HomeParkRow, MapParkRow } from "@/lib/park-query";
import type { ParkSort } from "@/lib/park-sort";
import { useMapUrlState } from "@/lib/use-map-url-state";
import { useMediaQuery } from "@/lib/use-media-query";

import { HomeFooter } from "./HomeFooter";
import { HomeParkList } from "./HomeParkList";
import { ParkFilters } from "./ParkFilters";

import type { MapMoveEnd } from "@/components/map/MapView";

// Mobile breakpoint mirrors Tailwind's `lg:` (1024px). Desktop renders the
// two-pane synced layout; below it we render list-only with a Map pill
// that opens a full-screen overlay (lazy-mount).
const DESKTOP_MIN_PX = 1024;

// Programmatic-move window: initial fit + find-me flyTo fire moveends that
// should NOT write the URL or update the user-driven mapCenter for sort.
// Timer-based because Leaflet's flyTo animation fires multiple moveends as
// it eases toward the target.
const PROGRAMMATIC_MOVE_WINDOW_MS = 800;
// The find-me flyTo animates for 1.5s (MapView), so its moveend lands after
// the default window. Too short here writes the visitor's location to the URL.
const FIND_ME_MOVE_WINDOW_MS = 2500;

const MapView = dynamic(() => import("@/components/map/MapView").then((m) => m.MapView), {
  ssr: false,
  loading: () => null,
});

// Shared by the bbox-empty override and the persistent partial-filter chip
// (D4.1, restored 2026-07-06) — same label/handler, only the className varies
// by context.
function SeeAllParksButton({
  onClick,
  className,
  label = "See all parks",
}: {
  onClick: () => void;
  className: string;
  label?: string;
}) {
  return (
    <button type="button" onClick={onClick} className={className}>
      {label}
    </button>
  );
}

interface Props {
  parks: HomeParkRow[];
}

export function SyncedMapList({ parks }: Props) {
  const pathname = usePathname();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  // mapBounds — restored 2026-07-06. null until the map has fired its first
  // moveend (on mobile, that's null until "Map" is tapped at least once —
  // D10: the null case is handled by the caller below, filterByBbox is
  // never called with it).
  const [mapBounds, setMapBounds] = useState<LatLngBoundsLike | null>(null);
  // fitAllRequestId — "See all parks" reset. MapView watches this prop and
  // re-runs its fit-to-all-parks view when it changes; the effect there
  // guards against the initial 0 value so mounting doesn't spuriously re-fit.
  const [fitAllRequestId, setFitAllRequestId] = useState(0);
  const [activeFacets, setActiveFacets] = useState<readonly ParkFacet[]>([]);
  const [sort, setSort] = useState<ParkSort>("nearest");
  const [isListRefreshing, setIsListRefreshing] = useState(false);
  // popupOpenForId: which park's marker has its popup currently displayed.
  // Set by Leaflet's popupopen event, cleared by popupclose. One of the two
  // inputs to selectedId; the other is modalParkId (derived from pathname).
  const [popupOpenForId, setPopupOpenForId] = useState<number | null>(null);
  // hoveredParkId: list-card hover/focus target. Driven by delegated
  // pointerover/focusin on the list container, gated to hover-capable
  // pointers (touch devices skip it). Hover-out does NOT clear — the popup
  // stays open until the user dismisses it (matches the click-pinned UX).
  const [hoveredParkId, setHoveredParkId] = useState<number | null>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);
  const popupOpenForIdRef = useRef<number | null>(null);
  const hoveredParkIdRef = useRef<number | null>(null);
  const flashedElRef = useRef<HTMLElement | null>(null);

  // Keep refs in sync so popupopen/popupclose closures see fresh values
  // without re-binding listeners on every state change.
  useEffect(() => {
    popupOpenForIdRef.current = popupOpenForId;
  }, [popupOpenForId]);
  useEffect(() => {
    hoveredParkIdRef.current = hoveredParkId;
  }, [hoveredParkId]);

  const { initialView, writeViewport, setUserDriven } = useMapUrlState();

  const expectingProgrammaticMoveRef = useRef<boolean>(true);
  const programmaticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [mobileMapEverOpened, setMobileMapEverOpened] = useState(false);
  const isDesktop = useMediaQuery(`(min-width: ${DESKTOP_MIN_PX}px)`, true);
  // (hover: hover) gates the list-card hover sync — touch devices should
  // not fire popup-open on every tap (the tap is for navigation). Default
  // true for SSR; React corrects after hydration on touch hardware.
  const hoverCapable = useMediaQuery("(hover: hover)", true);

  // coordParks/visibleParks — restored 2026-07-06 (automatic bbox filter).
  // D7 (revised after ground-truth check against pnpm db:check-coords):
  // no-coordinate parks are EXCLUDED from the synced list, matching the
  // map's own hasCoords behavior — only 1 park in the live DB lacks
  // coordinates, so a dual-source search-fallback architecture would be
  // disproportionate. D10: filterByBbox is a pure function that requires a
  // real bounds object; when mapBounds is null (mobile pre-tap), skip it
  // entirely rather than modifying filterByBbox's contract.
  const coordParks = useMemo(() => parks.filter(hasCoords), [parks]);
  const filteredParks = useMemo(
    () => filterByFacets(coordParks, activeFacets),
    [coordParks, activeFacets],
  );

  // E1 — derive map-eligible parks client-side from the single
  // getAllParksForHomepage query. Same filtered set the list uses, so pins
  // and cards always agree.
  const mapParks: MapParkRow[] = useMemo(
    () =>
      filteredParks.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        city: p.city,
        state: p.state,
        lat: p.lat,
        lng: p.lng,
        heroPhotoPath: p.heroPhotoPath,
      })),
    [filteredParks],
  );

  const visibleParks: HomeParkRow[] = useMemo(
    () => (mapBounds === null ? filteredParks : filterByBbox(filteredParks, mapBounds)),
    [filteredParks, mapBounds],
  );

  // modalParkId — derived from the URL pathname. When the park-detail
  // intercept modal is open, pathname matches /park/<slug>; we resolve the
  // slug back to a park id so the matching list card stays highlighted while
  // the modal is layered over the homepage.
  const modalParkId = useMemo(() => {
    if (!pathname) return null;
    const m = pathname.match(/^\/park\/([^/]+)$/);
    if (!m) return null;
    const slug = decodeURIComponent(m[1]!);
    return parks.find((p) => p.slug === slug)?.id ?? null;
  }, [pathname, parks]);

  // selectedId — single source of truth for the .card-selected highlight.
  // modalParkId wins because the modal is a stronger commitment than a
  // transient hover popup. In practice while the modal is open the background
  // is inert and popupOpenForId is null, but the precedence is the contract.
  const selectedId = modalParkId ?? popupOpenForId;

  // selectedId effect — toggle .card-selected on the matching list card.
  useEffect(() => {
    if (flashedElRef.current) {
      flashedElRef.current.classList.remove("card-selected");
      flashedElRef.current = null;
    }
    if (selectedId == null) return;
    const root = listContainerRef.current;
    if (!root) return;
    const el = root.querySelector<HTMLElement>(`[data-park-id="${selectedId}"]`);
    if (!el) return;
    el.classList.add("card-selected");
    flashedElRef.current = el;
  }, [selectedId]);

  // Cleanup on unmount — any active highlight must not leak DOM state if
  // the wrapper is torn down (e.g., route change in dev).
  useEffect(() => {
    return () => {
      if (flashedElRef.current) {
        flashedElRef.current.classList.remove("card-selected");
        flashedElRef.current = null;
      }
    };
  }, []);

  // Delegated hover/focus listeners. Attached once after mount; resolve the
  // park id via `closest('[data-park-id]')` so we don't re-bind when the
  // list re-renders (sort changes, filter, etc.). Gated by hoverCapable —
  // touch devices skip pointerover so tap-to-navigate isn't intercepted.
  useEffect(() => {
    const root = listContainerRef.current;
    if (!root) return;

    function idFromEvent(e: Event): number | null {
      const target = e.target;
      if (!(target instanceof Element)) return null;
      const card = target.closest<HTMLElement>("[data-park-id]");
      if (!card) return null;
      const raw = card.dataset.parkId;
      const id = raw ? Number.parseInt(raw, 10) : NaN;
      return Number.isFinite(id) ? id : null;
    }

    const handlePointerOver = (e: Event) => {
      if (!hoverCapable) return;
      const id = idFromEvent(e);
      if (id != null) setHoveredParkId(id);
    };
    const handleFocusIn = (e: Event) => {
      const id = idFromEvent(e);
      if (id != null) setHoveredParkId(id);
    };

    root.addEventListener("pointerover", handlePointerOver);
    root.addEventListener("focusin", handleFocusIn);
    return () => {
      root.removeEventListener("pointerover", handlePointerOver);
      root.removeEventListener("focusin", handleFocusIn);
    };
  }, [hoverCapable]);

  const beginProgrammaticMoveWindow = useCallback((ms = PROGRAMMATIC_MOVE_WINDOW_MS) => {
    expectingProgrammaticMoveRef.current = true;
    if (programmaticTimerRef.current) clearTimeout(programmaticTimerRef.current);
    programmaticTimerRef.current = setTimeout(() => {
      expectingProgrammaticMoveRef.current = false;
      programmaticTimerRef.current = null;
    }, ms);
  }, []);

  // Initial mount: open the programmatic-move window so MapView's initial
  // fitBounds/setView moveend lands inside it.
  useEffect(() => {
    beginProgrammaticMoveWindow();
    return () => {
      if (programmaticTimerRef.current) clearTimeout(programmaticTimerRef.current);
    };
  }, [beginProgrammaticMoveWindow]);

  const handleMoveEnd = useCallback(
    (event: MapMoveEnd) => {
      const isProgrammatic = expectingProgrammaticMoveRef.current;
      // mapBounds updates on EVERY moveend, programmatic or user-driven —
      // restored 2026-07-06, placed identically to mapCenter (BEFORE the
      // isProgrammatic branch diverges) so the bbox filter always reflects
      // wherever the map currently is, matching the existing mapCenter-sort
      // precedent. Only the URL write is gated on isProgrammatic, never the
      // filter itself.
      setMapBounds(event.bounds);
      if (isProgrammatic) {
        // Programmatic moves still update mapCenter so the list reflects
        // where the map landed after find-me flyTo or initial fitBounds —
        // but the URL is left alone (URL is for user-driven shareable state).
        setMapCenter({ lat: event.lat, lng: event.lng });
        return;
      }
      setMapCenter({ lat: event.lat, lng: event.lng });
      setUserDriven(true);
      writeViewport({ lat: event.lat, lng: event.lng, zoom: event.zoom });
    },
    [setUserDriven, writeViewport],
  );

  const handleLocation = useCallback(
    (lat: number, lng: number) => {
      // Fly-to is programmatic — suppress the URL write that the moveend
      // would otherwise trigger.
      beginProgrammaticMoveWindow(FIND_ME_MOVE_WINDOW_MS);
      setSort("nearest");
      setUserLocation({ lat, lng });
    },
    [beginProgrammaticMoveWindow],
  );

  const handlePopupOpen = useCallback((id: number) => {
    setPopupOpenForId(id);
  }, []);

  const handlePopupClose = useCallback((id: number) => {
    // Only clear if this is the popup we're tracking — Leaflet may fire
    // popupclose for a stale popup (autoClose during a switch) that we've
    // already moved past.
    if (popupOpenForIdRef.current === id) setPopupOpenForId(null);
    // Also clear hoveredParkId so re-hovering the same card re-fires the
    // open-popup effect (null → id transition is needed for re-trigger).
    if (hoveredParkIdRef.current === id) setHoveredParkId(null);
  }, []);

  // "See all parks" (D4.1/D6/D12/D13, restored 2026-07-06). Suppresses the
  // resulting moveend's URL write (matches every other synthetic map move
  // in this file) before triggering MapView's fit-to-all-parks re-run, then
  // moves focus to the list heading — #park-list-heading is always present
  // in the DOM (HomeParkList never unmounts, D5), so no need to wait for a
  // render before focusing it.
  const fitAll = useCallback(() => {
    beginProgrammaticMoveWindow();
    setFitAllRequestId((n) => n + 1);
  }, [beginProgrammaticMoveWindow]);
  const handleSeeAll = useCallback(() => {
    fitAll();
    document.getElementById("park-list-heading")?.focus();
  }, [fitAll]);

  const handleSortChange = useCallback(
    (next: ParkSort) => {
      setSort(next);
      if (next !== "nearest") fitAll();
    },
    [fitAll],
  );

  const handleToggleFacet = useCallback((facet: ParkFacet) => {
    setActiveFacets((prev) =>
      prev.includes(facet) ? prev.filter((f) => f !== facet) : [...prev, facet],
    );
  }, []);
  // Every button that calls this unmounts with it, so move focus to the
  // heading (same reason as handleSeeAll; a no-op over the mobile map, where
  // the heading is hidden).
  const handleClearFacets = useCallback(() => {
    setActiveFacets([]);
    document.getElementById("park-list-heading")?.focus();
  }, []);

  // .list-refreshing transition trigger (Finding 2A, restored 2026-07-06).
  // Keyed on whether the VISIBLE-PARK-ID SET actually changed, not on raw
  // mapBounds object identity — every moveend produces a new bounds object
  // even when the resulting park set is unchanged (e.g. panning within a
  // dense city). Skips the first computation so mounting doesn't flash.
  const isFirstVisibleIdsRef = useRef(true);
  const prevVisibleIdsRef = useRef("");
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const ids = visibleParks
      .map((p) => p.id)
      .sort((a, b) => a - b)
      .join(",");
    if (isFirstVisibleIdsRef.current) {
      isFirstVisibleIdsRef.current = false;
      prevVisibleIdsRef.current = ids;
      return;
    }
    if (ids === prevVisibleIdsRef.current) return;
    prevVisibleIdsRef.current = ids;
    setIsListRefreshing(true);
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => setIsListRefreshing(false), 200);
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [visibleParks]);

  const shouldMountMap = isDesktop || mobileMapEverOpened;

  const handleOpenMobileMap = useCallback(() => {
    beginProgrammaticMoveWindow();
    setMobileMapEverOpened(true);
    setMobileMapOpen(true);
  }, [beginProgrammaticMoveWindow]);
  const handleCloseMobileMap = useCallback(() => {
    setMobileMapOpen(false);
  }, []);

  // Bbox-empty override (D5/D9, restored 2026-07-06) — only when there ARE
  // parks overall but none fall within the current viewport (Section 2's
  // gate: gated on the ORIGINAL parks.length, not coordParks, so a
  // genuinely-empty database still falls through to HomeParkList's own
  // untouched DB-empty branch).
  const filtering = activeFacets.length > 0;
  const seeAllLabel = filtering ? "See all matching parks" : "See all parks";
  const emptyOverride =
    parks.length > 0 && visibleParks.length === 0 ? (
      filtering && filteredParks.length === 0 ? (
        <div className="mt-4 text-sm">
          <p>No parks match all of these filters.</p>
          <button type="button" onClick={handleClearFacets} className="mt-2 underline">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-4 text-sm">
          <p>
            {filtering
              ? "No matching skateparks in this area. Pan or zoom out to see more."
              : "No skateparks in this area. Pan or zoom out to see more."}
          </p>
          <SeeAllParksButton
            onClick={handleSeeAll}
            className="mt-2 underline"
            label={seeAllLabel}
          />
        </div>
      )
    ) : undefined;

  // Only show the persistent chip when PARTIALLY filtered — the bbox-empty
  // override above already renders its own "See all parks" action, so
  // showing both at once would duplicate the affordance.
  const showSeeAllChip = visibleParks.length > 0 && visibleParks.length < filteredParks.length;

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[2fr_3fr] lg:gap-0">
      <div
        ref={listContainerRef}
        className={`lg:max-h-full lg:overflow-y-auto ${mobileMapOpen ? "hidden lg:block" : ""} ${
          isListRefreshing ? "list-refreshing" : ""
        }`}
      >
        {showSeeAllChip ? (
          <SeeAllParksButton
            onClick={handleSeeAll}
            className="mx-4 mt-2 text-xs underline"
            label={seeAllLabel}
          />
        ) : null}
        <HomeParkList
          parks={visibleParks}
          userLocation={userLocation}
          mapCenter={mapCenter}
          onLocation={handleLocation}
          emptyStateOverride={emptyOverride}
          filters={
            <ParkFilters
              active={activeFacets}
              onToggle={handleToggleFacet}
              onClear={handleClearFacets}
              className="mt-3"
            />
          }
          sort={sort}
          onSortChange={handleSortChange}
        />
        <HomeFooter />
      </div>
      <div
        className={
          mobileMapOpen
            ? "fixed inset-0 z-[2000] lg:relative lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-full"
            : "relative hidden lg:sticky lg:top-0 lg:block lg:h-full"
        }
      >
        {shouldMountMap ? (
          <MapView
            parks={mapParks}
            initialView={initialView}
            userLocation={userLocation}
            hoveredParkId={hoveredParkId}
            onMoveEnd={handleMoveEnd}
            onPopupOpen={handlePopupOpen}
            onPopupClose={handlePopupClose}
            fitAllRequestId={fitAllRequestId}
          />
        ) : null}
        {mobileMapOpen ? (
          <button
            type="button"
            onClick={handleCloseMobileMap}
            aria-label="Close map"
            className="absolute top-3 right-3 z-[2001] flex h-10 w-10 items-center justify-center rounded-full border bg-white text-lg font-bold shadow lg:hidden"
          >
            ×
          </button>
        ) : null}
        {mobileMapOpen ? (
          // The overlay covers the list, so it carries its own filters + count.
          // Bottom-anchored: Leaflet's zoom and attribution own the top corners.
          <div className="absolute inset-x-0 bottom-0 z-[2001] border-t bg-white px-4 py-3 lg:hidden">
            <ParkFilters
              active={activeFacets}
              onToggle={handleToggleFacet}
              onClear={handleClearFacets}
            />
            <p role="status" className="mt-2 text-sm">
              {visibleParks.length} {filtering ? "matching " : ""}
              {visibleParks.length === 1 ? "park" : "parks"} in this area
            </p>
          </div>
        ) : null}
      </div>
      {!isDesktop && !mobileMapOpen ? (
        <button
          type="button"
          onClick={handleOpenMobileMap}
          className="fixed bottom-6 left-1/2 z-[1000] -translate-x-1/2 rounded-full border bg-black px-5 py-3 text-sm font-medium text-white shadow-lg lg:hidden"
        >
          Map
        </button>
      ) : null}
    </div>
  );
}
