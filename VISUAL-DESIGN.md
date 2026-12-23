# Visual Design System: Pennsylvania Skateparks

Status: current as of December 2026. Replaces the retired "After Hours at the
Park" direction (cream background, Cabinet Grotesk, pinstripe wood).

> **What this is.** How the site looks: type, color, shape, motifs and component
> specs. Values live in the `@theme` block and component classes of
> [src/app/globals.css](src/app/globals.css). If this doc and that file ever
> disagree, the CSS wins; fix the doc.
>
> **What this is not.** [DESIGN.md](DESIGN.md) owns product decisions, including
> the 16-section park page order (D1–D30). [STACK-PIVOT.md](STACK-PIVOT.md) owns
> data and hosting.

## 1. Direction

Friendly, sturdy, skate-made. The main reader is a parent on a phone, often
outdoors, deciding whether to drive to a park. The page should feel welcoming to
someone who has never set foot in a skatepark and still ring true to a skater.

- Calm near-white page, white cards, warm near-black text.
- Rounded, chunky headings.
- One loud color, yellow, for the one thing we most want tapped.
- Skateboard details at the edges: ply layers, wheels, ramps.

Not this: government directory, generic software dashboard, or insider skate site.

## 2. Typography

- **Baloo 2** (`font-display`) for headings, the wordmark, card names. 800 for
  headings, 700 for card names.
- **Nunito Sans** (`font-sans`) for everything else. 400 body, 700 labels,
  buttons and links.

Both are self-hosted in `src/app/fonts` (SIL OFL), loaded with `next/font/local`.

| Class            | Size       | Use                           |
| ---------------- | ---------- | ----------------------------- |
| `.page-title`    | 34 to 52px | The H1 on every page          |
| `.section-title` | 24 to 30px | Section headings              |
| body             | 17px / 1.6 | Default text                  |
| `text-base`      | 16px       | Secondary lines, fields       |
| `.eyebrow`       | 14px caps  | City and state above a title  |

Nothing goes below 14px except the map's attribution line. Form fields stay at
16px or more so iOS doesn't zoom. Don't use italics; only upright fonts ship.

## 3. Color

| Token                           | Hex                   | Use                                   |
| ------------------------------- | --------------------- | ------------------------------------- |
| `paper`                         | `#fafaf8`             | Page background                       |
| `paper-alt`                     | `#f3f1ec`             | Quiet fills: distance pills, "no" states |
| white                           | `#ffffff`             | Cards                                 |
| `ink`                           | `#2e2a28`             | Text, dark blocks                     |
| `ink-deep`                      | `#232120`             | Footer, photo viewer                  |
| `ink-70`                        | `#56504a`             | Secondary text                        |
| `ink-50`                        | `#6e675f`             | Eyebrows, field borders               |
| `cream`, `-dim`, `-dimmer`      | `#f5f2ee` and dimmer  | Text on dark, strongest to quietest   |
| `yellow`                        | `#f0b93f`             | Main buttons, link underline, selected card |
| `cyan` `pink` `green` `gold`    | `#6ee0f2` `#ef87a6` `#63dd86` `#c6a24a` | Shapes only         |
| `alert`                         | `#c4362f`             | Errors, permanently closed            |
| `open-bg`, `open-fg`            | `#d8f5df` `#2c6b3e`   | "Allowed" and "available"             |
| `focus`                         | `#2c7f94`             | Focus ring on light                   |

Rules:

1. Yellow is the loud one. Aim for one yellow button in view.
2. Cyan, pink, green, gold and yellow are never text on a light surface; they
   fail contrast. Text on top of them is always `ink`.
3. Use the tokens. Don't add hex values in components.

## 4. Motifs

All decorative, so always `aria-hidden` or a CSS background.

- **Ply stripe** (`.ply`, `.ply-b`): the layered edge of a deck. Under the header
  (8px), along the bottom of the hero image, along the top of the footer.
- **Wheel dot** (`.wheel`): a ring colored with `text-cyan`, `text-pink` and so on.
  Marks the established and renovated chips.
- **Skatepark line pattern** (`.pattern-dark`): fades in from the top right of
  large dark blocks. Keep it off small buttons, where it looks like a smudge.
- **No-photo art** (`.art`): see §11.

## 5. Spacing

Tailwind's 4px scale. 16px page gutter on phones, 24px from `lg`. Cards have 22px
padding and 16px between them. Park list rows sit 10px apart.

## 6. Layout and shape

- Reading pages: one column, `max-w-2xl`. Homepage: list left, map right from
  1024px; below that, list with a floating Map button.
- Radii: `rounded-card` 28px, `rounded-row` 22px, `rounded-thumb` 16px, pills for
  buttons and chips.
- Shadows: `shadow-card` for cards, `shadow-row` for list rows, slightly deeper on
  hover. Nothing heavier.

## 7. Motion

160ms color and shadow changes only. `prefers-reduced-motion` turns motion off
globally in `globals.css`.

## 8. Icons

Material Symbols and platform marks as inline SVG (`src/components/icons`).
Always paired with text or an accessible name.

## 9. Wordmark

"PA Skateparks" set in Baloo 2 800, `ink` on `paper`, sitting above the ply
stripe. Text only.

## 10. Photos

- Hero: 3:2 on phones, 16:9 from `md`, 28px corners, ply stripe along the bottom.
- Gallery tiles: square crops, 22px corners.
- Thumbnails: 72px square, 16px corners.
- No filters or text over photos, except the "+N more" tile.

## 11. Parks without photos

Most parks have none, so this state gets as much care as the photo state.

- Each park gets one brand color (cyan, pink, green or gold) and one texture
  (dots, hatch, arcs, checker), chosen from its name by
  `src/lib/placeholder-art.ts`. The same park always looks the same.
- List thumbnail: the color with a mini ramp. Shops get a wheel.
- Park page: a short band with a small skatepark scene and the ply stripe. Shorter
  than a photo hero so the address stays near the top.
- Yellow is left out of the mix so it doesn't compete with the main button.

## 12. Programming module

Dark `.pattern-dark` block, yellow eyebrow, one yellow button and one outlined.

## 13. Status banners

Temporarily closed: yellow with `ink` text. Permanently closed: `alert` with white
text. Both are rounded blocks directly under the hero.

## 14. Connect and Support

One white row per link: platform icon, name, arrow. Icons stay `ink`.

## 15. Components

| Piece              | Classes                         | Notes                                     |
| ------------------ | ------------------------------- | ----------------------------------------- |
| Main button        | `.btn .btn-primary`             | Yellow pill, at least 48px tall           |
| Dark button        | `.btn .btn-ink`                 | Map button                                |
| Quiet button       | `.btn .btn-outline`             | "See all parks", sign out                 |
| Button on dark     | `.btn .btn-ghost`               |                                           |
| Text link          | `.link`                         | Bold with a yellow underline              |
| Card               | `.card`                         | Address, hours, rules, amenities          |
| List row           | `.row-card`                     | Parks, shops, links. Whole row is the tap target |
| Chip               | `.chip`                         | Obstacles, surface, established year. Not tappable |
| Field              | `.field`                        | Search adds `rounded-full`                |

- **Park rules:** allowed vehicles are green tiles with a check. Not allowed is
  gray, crossed out, with an X.
- **Amenities:** a green check badge or a gray "not available" badge. "No" is a
  fact, not an error, so it isn't red.
- **Selected park** in the list: pale yellow fill with a yellow ring.

## 16. Page notes

- **Homepage:** list heading, search, "Find parks near me" (yellow), park rows.
- **Park page:** card sections for quick facts, open text for the overview and
  tags. "Suggest an edit" is a full-width dark button.
- **Park modal:** the same park page on a `paper` sheet; full screen on phones.
- **Map:** light gray basemap. Photo parks are round thumbnails with a white ring;
  others use the ink and yellow wheel pin. Zoom buttons are 44px.

## 17. Accessibility

- WCAG AA contrast for all text. Check any new pairing.
- Color is never the only signal: pair it with an icon, a word or a line-through.
- Visible focus everywhere: 3px `focus` ring on light, yellow inside `.on-dark`.
  Don't remove outlines. Containers that clip need a negative outline offset.
- Buttons and list rows are at least 44px tall.
- 14px text floor.

## 18. Performance

- Two font files, about 64KB together, preloaded.
- No-photo art and patterns are small CSS backgrounds shared by every card. No
  image requests per park.
- Hero image loads eagerly with high priority; everything below is lazy.

## 19. Open questions

- Whether the homepage should have a short welcome above the list.
- Whether empty park pages should ask for a photo directly.
- Whether to turn on a dark mode.

## 20. Decisions log

| Date       | Decision                                                                  |
| ---------- | ------------------------------------------------------------------------- |
| 2026-05-31 | "After Hours at the Park": cream, Cabinet Grotesk, pinstripe wood.        |
| 2026-07-15 | Cream retired; plain white placeholder until a redo.                      |
| 2026-12-23 | This system adopted: paper and ink, Baloo 2, yellow accent, ply stripe.   |

## 21. Using this doc

Read it before any visual change. Check work in Storybook (`pnpm storybook`) and at
390px wide. If a change needs something that isn't here, ask first, then add it.
