"use client";

// Phase 7 — Leaflet client component for /map/.
//
//   ┌─ MapView lifecycle ─────────────────────────────────────────────┐
//   │                                                                 │
//   │   mount → init useEffect (runs once, deps=[]) ──┐                │
//   │     • L.map(container)                          │                │
//   │     • L.tileLayer(CARTO Positron).addTo(map)    │                │
//   │     • fitBounds(park bbox, padding=40)          │                │
//   │       └─ degenerate fallback → setView(PA, 7)   │                │
//   │     • document.body.dataset.mapMounted = "true" │  CMT-3 signal  │
//   │                                                 ▼                │
//   │   parks effect → add/remove markers to match the prop           │
//   │   userLocation effect (prop) → map.flyTo + blue dot              │
//   │                                                                 │
//   │   unmount → cleanup → map.remove() + clear data-map-mounted     │
//   └─────────────────────────────────────────────────────────────────┘
//
// Plan-eng-review decisions baked in:
//   1A — raw Leaflet imperative API (no react-leaflet wrapper)
//   1F — fitBounds over hardcoded viewport
//   2A — popups via buildPopupNode (createElement + textContent)
//   CMT-3 — data-map-mounted swap: visible fallback list goes sr-only on mount
//   CMT-4 — CARTO Positron tile basemap (was tile.openstreetmap.org in phase 7;
//           swapped post-ship for a more stylized minimal look and to close
//           the P1 OSM-public-tile-policy migration TODO)
//
// Clustering retired 2026-06-22 — the original "Philly/Pittsburgh density
// needs it" (CMT-1) was a 1000+-pins assumption. At 48-150 pins the cluster
// bubbles obscure individual markers and break hover sync (hidden markers
// can't show popups). Markers go straight on the map now.

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Bundler footgun fix: Leaflet's default icon URLs point at paths that don't
// survive Next's build. Pin explicit URLs from the installed leaflet package.
// Next 16 + Turbopack returns the URL as a plain string; Webpack and the
// vitest mocks return a StaticImageData object ({src, width, height}). The
// resolveAssetUrl helper below normalizes both — accessing `.src` directly
// on the Turbopack-returned string yields undefined and ships markers with
// src="undefined" (the broken-image bug surfaced post-CARTO swap when the
// marker glyphs became visible against the lighter Positron base).
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

import { buildPhotoUrl } from "@/components/park/ResponsiveImage";
// Type-only import — server-only modules can be safely type-imported into
// client code (TS types don't ship to the browser bundle).
import type { MapParkRow } from "@/lib/park-query";

import { buildPopupNode } from "./MapPopupContent";

export function resolveAssetUrl(asset: unknown): string {
  return typeof asset === "string" ? asset : (asset as { src: string }).src;
}

L.Icon.Default.mergeOptions({
  iconUrl: resolveAssetUrl(iconUrl),
  iconRetinaUrl: resolveAssetUrl(iconRetinaUrl),
  shadowUrl: resolveAssetUrl(shadowUrl),
});

// CARTO Positron — minimal light basemap. Same OSM data underneath, rendered
// in a clean light-grey/cream style so pin clusters pop instead of competing
// with road labels and land-use color. Single subdomain (a.) — modern HTTP/2
// multiplexes one origin faster than the legacy a/b/c/d shard pattern, and
// keeps the preconnect <link> in page.tsx pointed at one host. Closes the P1
// OSM-tile-policy TODO from CMT-5.
//
// API key required as of fall 2026 — keyless requests return a watermarked
// "API KEY REQUIRED" tile (200 OK, so nothing errors; the map just looks
// broken). Free commercial tier is 1M requests/mo; get a key at
// https://carto.com/basemaps/apikey. Optional here so tests/Storybook/local
// dev don't need one — they just get the watermark.
const CARTO_KEY = process.env.NEXT_PUBLIC_CARTO_BASEMAPS_KEY;
export const TILE_URL =
  "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png" +
  (CARTO_KEY ? `?key=${encodeURIComponent(CARTO_KEY)}` : "");
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
const TILE_MAX_ZOOM = 20;
const PA_CENTROID: L.LatLngTuple = [40.9, -77.5];
const PA_DEFAULT_ZOOM = 7;
// City-level zoom for the degenerate single-park fallback (when fitBounds
// would produce a NaN bbox).
const CLOSE_ZOOM = 11;
// "Find parks near me" zoom. Region-level: on a phone, a typical park has ~11
// others in view here versus ~3 at zoom 11 (measured 2026-12-26).
const NEAR_ME_ZOOM = 10;
const FIT_BOUNDS_PADDING: L.PointTuple = [40, 40];
// Thumbnail-pin geometry. 40px circle (16px icon-anchor offset so the bottom
// of the ring sits over the actual lat/lng, matching the default Leaflet
// pin behavior). Popup-anchor pulls the popup up off the ring.
const THUMB_PIN_SIZE_PX = 40;
const THUMB_PIN_ANCHOR: L.PointTuple = [THUMB_PIN_SIZE_PX / 2, THUMB_PIN_SIZE_PX];
const THUMB_POPUP_ANCHOR: L.PointTuple = [0, -THUMB_PIN_SIZE_PX];
// Room left around a popup when the map slides to fit it. Top/left is larger
// to clear the zoom buttons, the attribution, and the mobile close button.
const POPUP_PAN_PADDING_TOP_LEFT: L.PointTuple = [60, 60];
const POPUP_PAN_PADDING_BOTTOM_RIGHT: L.PointTuple = [20, 20];
// ponytail: thumbnails render the existing 400w jpg into a 40px circle —
// 50KB × N pins. If Vercel bandwidth bills jump, add 80w to the WIDTHS
// arrays in ResponsiveImage.tsx + scripts/migrate-wp/photos.ts and re-run
// the migration to backfill the smaller rendition.

function buildThumbIcon(L_: typeof L, photoPath: string, parkName: string): L.DivIcon {
  // textContent on a detached node, then innerHTML read — safest way to
  // produce HTML-escaped strings without importing a sanitizer. Park names
  // are owner-authored (RLS deny-all-anon) but defense-in-depth.
  const safeName = (() => {
    const div = document.createElement("div");
    div.textContent = parkName;
    return div.innerHTML;
  })();
  const url = buildPhotoUrl(photoPath, 400);
  return L_.divIcon({
    className: "map-pin-thumb",
    html: `<img src="${url}" alt="${safeName}" loading="lazy" decoding="async" />`,
    iconSize: [THUMB_PIN_SIZE_PX, THUMB_PIN_SIZE_PX],
    iconAnchor: THUMB_PIN_ANCHOR,
    popupAnchor: THUMB_POPUP_ANCHOR,
  });
}

// MapView consumes the same row shape park-query produces — single source of
// truth so future schema additions land in one place.
export type MapPark = MapParkRow;

export interface MapMoveEnd {
  /** Center of the new view (lat, lng) and current zoom. The wrapper feeds
   *  this center into HomeParkList for the mapCenter-based sort fallback. */
  lat: number;
  lng: number;
  zoom: number;
  /** The map's visible rectangle at this moveend — feeds the wrapper's
   *  bbox-filter (restored 2026-07-06). Always present; moveend only ever
   *  fires after the init effect's setView/fitBounds has already run. */
  bounds: { south: number; west: number; north: number; east: number };
}

export interface MapViewProps {
  /** Parks to pin. Can change after mount (homepage filter chips): markers
   *  are added/removed to match, and the view is left where it is. */
  parks: MapPark[];
  /** Optional initial view (lat/lng/zoom) — when present, used instead of the
   *  default fit-bounds-to-all-parks. Wrapper passes this from URL state. */
  initialView?: { lat: number; lng: number; zoom: number } | null;
  /** Marker-click target. When changes to a non-null park id, the map zooms
   *  to show that marker (expanding any containing cluster) and opens its
   *  popup. Used for the click-sync path. */
  selectedParkId?: number | null;
  /** List-card hover/focus target. Opens that marker's popup without zooming
   *  the map (hover should never change view). null hovers nothing. */
  hoveredParkId?: number | null;
  /** Last-known user location — drives flyTo + a persistent blue-dot marker.
   *  null hides the marker; non-null re-anchors it. */
  userLocation?: { lat: number; lng: number } | null;
  /** Fires after every map move/zoom settles. The wrapper drives mapCenter
   *  sort + the debounced URL write from this. */
  onMoveEnd?: (event: MapMoveEnd) => void;
  /** Bump this (e.g. via a counter) to re-run the fit-to-all-parks view —
   *  restored 2026-07-06 for the "See all parks" reset affordance. The
   *  fit-to-all logic otherwise only runs once, inside the init effect;
   *  this prop is the sole way to re-trigger it. undefined/0 on first
   *  render must NOT fire a re-fit — only real increments should. */
  fitAllRequestId?: number;
  /** Fires when a marker's popup opens — wrapper uses this for the persistent
   *  .card-selected highlight on the matching list card. */
  onPopupOpen?: (parkId: number) => void;
  /** Fires when a marker's popup closes — clears the highlight. */
  onPopupClose?: (parkId: number) => void;
}

// Fit-to-all-parks view math, shared by the init effect's fallback branch
// and the fitAllRequestId effect ("See all parks" reset) — restored
// 2026-07-06. R4 fallback: a degenerate single-point bbox would make
// fitBounds NaN, so a single park (or a cluster of identical coords) uses
// setView at CLOSE_ZOOM instead.
function fitAllParks(map: L.Map, parks: MapPark[]): void {
  if (parks.length === 0) {
    // Empty edge case — shouldn't happen because the RSC filters to open
    // parks-with-coords, but defend anyway.
    map.setView(PA_CENTROID, PA_DEFAULT_ZOOM, { animate: false });
    return;
  }
  const lats = parks.map((p) => p.lat);
  const lngs = parks.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  if (minLat === maxLat && minLng === maxLng) {
    map.setView([minLat, minLng], CLOSE_ZOOM, { animate: false });
  } else {
    map.fitBounds(
      [
        [minLat, minLng],
        [maxLat, maxLng],
      ],
      { padding: FIT_BOUNDS_PADDING, animate: false },
    );
  }
}

export function MapView({
  parks,
  initialView,
  selectedParkId,
  hoveredParkId,
  userLocation,
  onMoveEnd,
  onPopupOpen,
  onPopupClose,
  fitAllRequestId,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  // park.id → marker, so the hoveredParkId effect can find the right marker
  // without iterating. Cleared in the unmount cleanup.
  const markersByParkIdRef = useRef<Map<number, L.Marker>>(new Map());
  // marker → park.id reverse lookup so popupopen/popupclose can identify
  // which park's popup fired without threading the id through the listener
  // closure (would need one listener per marker; this is one global pair).
  const parkIdByMarkerRef = useRef<WeakMap<L.Marker, number>>(new WeakMap());
  // The blue user-location dot marker — added/moved/removed when userLocation
  // changes. Lives outside the cluster group so it never collapses into one.
  const userMarkerRef = useRef<L.Marker | null>(null);
  // Latest-callback refs — let the init effect (empty deps) reach the LATEST
  // callbacks without re-running. Standard pattern for "init once, callback
  // can change between renders" in React.
  const onMoveEndRef = useRef<MapViewProps["onMoveEnd"]>(onMoveEnd);
  const onPopupOpenRef = useRef<MapViewProps["onPopupOpen"]>(onPopupOpen);
  const onPopupCloseRef = useRef<MapViewProps["onPopupClose"]>(onPopupClose);
  // D6.2 — router-aware popup link: the popup's "View profile" <a> intercepts
  // its own click and calls router.push(href) so the intercepting-routes
  // modal opens instead of a full page navigation. The router ref pattern
  // matches the other callback refs above: init effect runs once, the ref
  // gives it access to the latest router across renders without re-init.
  const router = useRouter();
  const routerRef = useRef<ReturnType<typeof useRouter>>(router);

  // Keep callback refs current without re-running init.
  useEffect(() => {
    onMoveEndRef.current = onMoveEnd;
  }, [onMoveEnd]);
  useEffect(() => {
    onPopupOpenRef.current = onPopupOpen;
  }, [onPopupOpen]);
  useEffect(() => {
    onPopupCloseRef.current = onPopupClose;
  }, [onPopupClose]);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  // Init effect — runs once. Intentionally empty deps: `parks` is only read
  // here for the initial fit. The parks effect below owns the markers.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const markers = markersByParkIdRef.current;

    const map = L.map(containerRef.current, {
      scrollWheelZoom: true,
    });
    mapRef.current = map;

    // Move attribution from bottom-right (Leaflet default) to top-right so
    // it doesn't visually compete with the floating Find-me button on small
    // viewports (<375px wide where the button's denied/error label runs
    // nearly the full width). Leaflet auto-mounts the attribution control;
    // we just relocate it.
    map.attributionControl.setPosition("topright");

    // Phase 7 ship-review adversarial fix (A4): we set data-map-mounted
    // (which CSS uses to hide the fallback list) only after the FIRST batch
    // of tiles loads successfully. If the tile provider is blocked or 502s,
    // tiles never load, data-map-mounted is never set, and the fallback list
    // stays visible — exactly the progressive-enhancement contract CMT-3
    // promised. `once` not `on` so a later pan/zoom doesn't re-trigger.
    const tileLayer = L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: TILE_MAX_ZOOM,
    });
    tileLayer.once("load", () => {
      document.body.dataset.mapMounted = "true";
    });
    tileLayer.addTo(map);

    // moveend feeds the wrapper center+zoom for mapCenter-based list sort
    // and the debounced URL write. We DON'T try to detect "was this user-
    // driven?" here — Leaflet's zoomstart/dragstart events fire on
    // programmatic zoom too. Instead the wrapper tracks which moves it
    // initiated (initial fit, click sync, find-me flyTo) via its own flags.
    map.on("moveend", () => {
      if (!onMoveEndRef.current) return;
      const center = map.getCenter();
      const bounds = map.getBounds();
      onMoveEndRef.current({
        lat: center.lat,
        lng: center.lng,
        zoom: map.getZoom(),
        bounds: {
          south: bounds.getSouth(),
          west: bounds.getWest(),
          north: bounds.getNorth(),
          east: bounds.getEast(),
        },
      });
    });

    // T5 — initial view precedence: URL-supplied view > all-parks fit-bounds >
    // PA centroid fallback. animate:false forces a single, synchronous-ish
    // moveend instead of the multi-event animation default — the wrapper
    // treats the first moveend as programmatic, and additional animation
    // moveends would otherwise leak as "user pan" and write the URL.
    if (initialView) {
      map.setView([initialView.lat, initialView.lng], initialView.zoom, { animate: false });
    } else {
      fitAllParks(map, parks);
    }

    // CMT-3 mount signal moved into the tileLayer.once("load") handler above
    // per A4 fix — only flip to "mounted" state once tiles actually arrive.

    return () => {
      map.remove();
      mapRef.current = null;
      markers.clear();
      delete document.body.dataset.mapMounted;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- init runs once; see comment above
  }, []);

  // parks effect — sync markers to the prop. Must stay after the init effect
  // so the map exists on first run. Only the difference is touched, so pins
  // that survive a filter change keep their DOM node (and loaded thumbnail).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const wanted = new Set(parks.map((p) => p.id));
    for (const [id, marker] of markersByParkIdRef.current) {
      if (wanted.has(id)) continue;
      marker.remove(); // also closes its popup, firing popupclose
      markersByParkIdRef.current.delete(id);
    }
    for (const park of parks) {
      if (markersByParkIdRef.current.has(park.id)) continue;
      // Parks with a hero photo get a thumbnail-circle divIcon; stub parks
      // (no photo yet) fall back to the default Leaflet pin.
      const marker = park.heroPhotoPath
        ? L.marker([park.lat, park.lng], {
            icon: buildThumbIcon(L, park.heroPhotoPath, park.name),
          })
        : L.marker([park.lat, park.lng]);
      // Lazy popup: the factory runs on first open, not at marker creation.
      // autoPan slides the map so a popup opened from its pin (click, tap or
      // Enter) is fully visible. List hover turns it off; see the
      // hoveredParkId effect.
      marker.bindPopup(
        () =>
          buildPopupNode(park, (href) => {
            routerRef.current.push(href);
          }),
        {
          autoPan: true,
          autoPanPaddingTopLeft: POPUP_PAN_PADDING_TOP_LEFT,
          autoPanPaddingBottomRight: POPUP_PAN_PADDING_BOTTOM_RIGHT,
        },
      );
      marker.on("popupopen", () => onPopupOpenRef.current?.(park.id));
      marker.on("popupclose", () => onPopupCloseRef.current?.(park.id));
      marker.addTo(map);
      markersByParkIdRef.current.set(park.id, marker);
      parkIdByMarkerRef.current.set(marker, park.id);
    }
  }, [parks]);

  // userLocation effect — fly to the user and drop/move a blue dot marker.
  // Driven entirely by the prop; the parent owns the useGeolocation hook so
  // both the list's NearMe button and the map react to the same source.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userLocation) {
      // Location was cleared (or never set). Remove any existing dot.
      if (userMarkerRef.current) {
        map.removeLayer(userMarkerRef.current);
        userMarkerRef.current = null;
      }
      return;
    }
    const latlng: L.LatLngTuple = [userLocation.lat, userLocation.lng];
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(latlng);
    } else {
      const dot = L.divIcon({
        className: "user-location-marker",
        html: '<div class="user-location-dot" aria-hidden="true"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      userMarkerRef.current = L.marker(latlng, {
        icon: dot,
        // Sit above clustered park markers so the dot never gets visually
        // buried under a thumbnail pin at the same coordinate.
        zIndexOffset: 1000,
        // Pointer-events off so the dot doesn't intercept clicks meant for
        // park markers nearby.
        interactive: false,
      }).addTo(map);
    }
    map.flyTo(latlng, NEAR_ME_ZOOM, { duration: 1.5 });
  }, [userLocation]);

  // selectedParkId effect — marker-click target. Open the popup directly
  // (no cluster expansion needed — clustering was retired 2026-06-22).
  useEffect(() => {
    if (selectedParkId == null) return;
    const marker = markersByParkIdRef.current.get(selectedParkId);
    if (!marker) return;
    marker.openPopup();
  }, [selectedParkId]);

  // hoveredParkId effect — list-card hover/focus target. Open the popup
  // WITHOUT zooming or panning the map (hover should never change viewport).
  // A pan here would re-sort the list → cards shift under a stationary cursor
  // → pointerover fires → another popup opens → infinite stutter. Leaflet only
  // reads autoPan while opening, so switch it off just for this call.
  useEffect(() => {
    if (hoveredParkId == null) return;
    const marker = markersByParkIdRef.current.get(hoveredParkId);
    const popup = marker?.getPopup();
    if (!marker || !popup) return;
    popup.options.autoPan = false;
    marker.openPopup();
    popup.options.autoPan = true;
  }, [hoveredParkId]);

  // fitAllRequestId effect — "See all parks" reset (restored 2026-07-06).
  // Compares against the LAST-SEEN VALUE (not a boolean "have I mounted"
  // flag) so it never fires a spurious re-fit on mount — only a real
  // increment from the wrapper's click handler should re-fit the view. A
  // boolean ref would break under React Strict Mode's double-invocation of
  // effects on mount: the ref survives the synthetic remount, so the SECOND
  // invocation would incorrectly think it's no longer "first" even though
  // fitAllRequestId never actually changed, firing an unwanted fitAllParks
  // that stomps the initialView-driven setView from the init effect. Value
  // comparison is immune to this because the prop is identical (still 0)
  // across both synthetic invocations.
  const lastFitAllRequestIdRef = useRef(fitAllRequestId);
  useEffect(() => {
    if (fitAllRequestId === lastFitAllRequestIdRef.current) return;
    lastFitAllRequestIdRef.current = fitAllRequestId;
    const map = mapRef.current;
    if (!map) return;
    fitAllParks(map, parks);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a filter change alone must not move the map
  }, [fitAllRequestId]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        // Leaflet needs a positioned container with a real height.
        className="absolute inset-0"
        aria-label="Map of Pennsylvania skateparks"
        role="application"
      />
    </div>
  );
}
