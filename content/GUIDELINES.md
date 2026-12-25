# Content guidelines

How to decide what goes on a park page when the facts are missing, unclear or
in conflict. The file format is in [README.md](README.md).

## The main rule

**Research and visitor feedback beat what's already on the page, unless
someone checked it.** Most park info was bulk imported, and many values are
probably defaults. When in doubt, replace an imported value with the new one.

These are database defaults, so on their own they tell us nothing:

| Field | Default |
|---|---|
| Status | Open |
| Skateboards, bikes, roller skates, scooters | Allowed |
| Helmets | "No helmet rule posted" |
| Other pads | Not required |
| Fee | Free |

Addresses, ZIP codes and towns were imported too. Treat them the same way.

Treat a value as checked if a changeset in `content/changes/` set it, or if Mike
or Christine confirmed it. Change a checked value only for newer or better
information, and say so in the PR.

## Which source wins

1. Mike or Christine. Their answer settles it.
2. The sign posted at the park.
3. The park's owner: city, township, county or operator.
4. Local news, builders and skate shops.
5. Visitor answers and suggested edits.
6. Listings, blogs and search previews.
7. Imported values.

- For rules, hours and fees, follow this order.
- For what's physically there (lights, ramps, bathrooms), a recent visit beats
  an older web page.
- Between two similar sources, use the newer one.
- One source is enough to replace an imported value, even a visitor or a listing.

## Who can ride

- **Not mentioned means allowed.** If the rules don't mention scooters, scooters
  stay allowed.
- **Mark something not allowed only when a source rules it out.** That means a ban
  ("no bikes") or a complete list ("skateboards and in-line skates only").
- **A limit on one kind of wheel applies only to that kind.** "BMX-style bikes
  only" limits which bikes can ride. It doesn't ban skateboards. Leave bikes
  allowed and put the limit in `vehicle_rules_notes`.
- "No motorized vehicles" doesn't ban kick scooters.
- Word notes so they can't be read as a wider ban: "Bikes must be BMX-style",
  not "BMX-style bikes only".

## Helmets and pads

Don't guess on safety rules. If no source gives a helmet rule, set `helmets` to
`null`, which shows "Not specified". Use `none_posted` only when someone has
checked the sign.

## Closures

- If the owner says a park is closed, mark it closed, even with no reopening date.
- Use `temporarily_closed` when a rebuild or reopening is planned.
- A normal winter closing goes in `hours`. The status stays open.

## When sources disagree

Pick the best one using the order above and publish it. Don't hold up a page for
a small conflict. In the PR, say what you chose, what the other source said and
where you found each.

Ask Mike or Christine first only when a wrong answer could:

- send someone to the wrong place,
- mark an open park as permanently closed, or
- loosen a safety rule that a source supports.

Never invent a fact to fill a gap. Leave it blank.

## Decisions so far

| Date | Park | Decision |
|---|---|---|
| 2026-12-24 | Stonecliffe | Temporarily closed. "BMX-style bikes only" limits the type of bike; skateboards are allowed. |
| 2026-12-24 | Jordan | ZIP is 18102. The imported 18052 was wrong. |
| 2026-12-24 | Reading | The lights are up. |

Add a row when Mike or Christine settles a question.
