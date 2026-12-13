# UI checklist (13 Dec 2026)

Status is updated as each item is finished. "Done" means typecheck and web build passed after it.

## Step A: one layout system

| # | Item | Status |
|---|---|---|
| A1 | One footer from the shell, once per page: Back to top, link columns, bottom line; no per-page footers | Done |
| A2 | One PageContainer (max 1200, 24/16 px sides, same top padding) and one PageHeader | Done |
| A3 | One Card, one SectionTitle, one type scale and font | Done |
| A4 | One colour set: accent for primary buttons and links only, status colours for crowd only, maroon for audio only | Done |
| A5 | Card grids: equal columns, 24 px gap | Done |

## Step B: checklist

| # | Item | Status |
|---|---|---|
| B1 | Settings: one centred container (max 720): Appearance, Language, Privacy and security, About | Done |
| B2 | Settings: no audio options, no data notes, no photo credits | Done |
| B3 | Credits page (footer link and profile menu): photo credits, map attribution, licences; small credit line stays on each photo | Done |
| B4 | Help center: searchable FAQ | Done |
| B5 | Profile menu: Settings, Help center, Privacy, Credits, Demo tools only | Done |
| B6 | Pass: two columns at 768 px and up; no blank area below the footer | Done |
| B7 | Audio now-playing: two columns at 768 px and up, inside the app shell | Done |
| B8 | Mini player never covers content | Done |
| B9 | Home hero without a gradient placeholder; no large gap | Done |
| B10 | Map pins with no data are grey dots | Done |
| B11 | No jargon on visitor screens | Done |

Notes:
- B6: the blank area below the footer did not reproduce after the layout change (measured at
  1440x900 with and without a pass: the scroll area's height equals the window and the footer ends
  at its bottom).
- B8: the mini player is laid out below the page (not over it), so it cannot cover content; on
  the Now playing page it is hidden because that page has every control.
- B9: the hero picks only places with their own photo; places without one get a neutral slate
  illustration (no coloured gradient).
