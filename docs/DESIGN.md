# Design (redesign, 13 Dec 2026)

One layout system for every visitor screen. Values live in `packages/shared/tokens/`; shared building
blocks in `packages/shared/ui/` (`Page`, `Grid`, `TextBlock`, `Segmented`, `IconButton`, `Tooltip`,
`Popover`, `InfoButton`, `StatusWord`). Global web CSS (selection, links, scrollbars, motion) is in
`apps/shell/src/app/_layout.tsx` (`GlobalStyles`).

## Global rules
| Rule | Value | Where |
|---|---|---|
| Spacing | 8 px grid (`space[1]`=4 only inside components) | `tokens/layout.ts` |
| Radius | 12 controls (`radius.control`), 16 cards (`radius.card`) | `tokens/layout.ts` |
| Type scale | 12 / 14 / 16 / 20 / 28 / 40, line height 1.5 (28+ headings 1.25) | `tokens/typography.ts`, `ui/Txt.tsx` |
| Tap targets | 44 px minimum (`touch.min`) | everywhere |
| Focus | 3 px ring in `focusRing` colour on `:focus-visible` | `GlobalStyles` |
| Motion | 150 ms hover, 200 ms sidebar / popovers / route fade; off under `prefers-reduced-motion` | `tokens.motion`, `GlobalStyles` |
| Container | centred, max 1200 px (720 for settings and forms); text blocks max 680 px | `ui/Page.tsx` |
| Card grid | CSS `repeat(auto-fill, minmax(280px, 1fr))`, never stretched full width | `Grid` |
| Segmented controls | ONE container, equal-width segments, same height, centred text (times, place pickers, filters) | `Segmented` |
| Bars | top bar 64 px (56 phone), sidebar header 64 px so borders line up, footer 56 px; items vertically centred | `layout.barHeight` |
| Selection | chrome is `user-select: none`; reading pages, popovers and inputs are selectable (`dataSet.selectable`) | `GlobalStyles`, `TextBlock` |
| Links | no underline until hover / focus | `GlobalStyles` |
| Scrolling | ONE scroll area per screen (`<Page>`); body never scrolls; sidebar never scrolls; thin themed scrollbars | `Page`, `GlobalStyles` |
| Icons | icon + tooltip + aria-label instead of text pills: sun/moon theme, globe language, avatar profile, chevron sidebar, ticket pass, (i) details | `IconButton`, `Tooltip` |
| Images | 16:9 hero, 4:3 cards, cover fit, lazy, alt text, small "Photo: Author, licence" caption; full list on About | `CoverPhoto`, `Gallery` |

## Progressive disclosure
- **Glance:** photo, name, one status word (Quiet / Busy / Packed: `crowd[level].word`), walk time.
- **Tap:** more in a sheet or the place page.
- **Hidden behind (i):** source, confidence, last updated, demo-data explanation, forecast method.
- Words kept out of visitor screens: "simulated history", "confidence", "hysteresis", "CDC", "pipeline",
  "p95". They stay in System Intelligence.

## Honesty, quietly
- One **"Demo data"** chip in the top bar (shown while an enabled source is simulated, D34), with an
  (i) popover explaining what is simulated. Per-card "Simulated data" chips are gone from visitor
  screens (`SimulatedChip` only renders with `inline`, used by System Intelligence and proof cards).
- Footer on every app page: "CityPulse demo, not an official service".

## Colour
- Light: soft off-white page `#F6F7F9`, white cards, dark grey text `#1F2937`, one calm blue `#1D4ED8`.
- Dark: deep navy `#0A1328`, cards `#0D1733`, cyan accent. WCAG AA checked in both (Phase 8).

## App shell (Phase 1)
- Sidebar: icon rail 72 px, chevron expands to 240 px with labels (width transition 200 ms). Items:
  Home, Explore, CrowdPulse, Audio, Pass, with tooltips when collapsed. Phone: the same five as tabs.
- Top bar: search left; right: Demo data chip, globe (language), sun/moon (theme), avatar.
- Avatar menu: Account (Guest), Settings, Help center, Privacy and security, About and credits;
  "Demo tools" group: Staff scanner, System Intelligence, Run demo scenario, Reset demo.
- "Your next stop": round ticket button bottom-right of the content area (always above the mini
  player); tap opens a small card, tap again closes it.

## Landing (Phase 2)
- Full-screen carousel, one landscape cover per place, crossfade every 5 s; pauses on hover, on the
  pause button, and under reduced motion. Dots and arrow keys. One headline, one subline, one
  "Get started" button (guest). Credit caption bottom-right, linked to the Commons file page.

## Home and Explore (Phase 3)
- Home above the fold: greeting, Best right now, map preview, row of 3 place cards. Browse by style below.
- Map pins: dot + icon is the only click target (44 px ring); labels are `pointer-events: none`
  and show on hover, selection, or zoom 16+. Pins closer than 44 px cluster into a count bubble
  (tap zooms in); no clustering from zoom 17. The selected place never hides in a cluster.
- Selected place: 360 px side panel on laptop, bottom sheet on phone; buttons wrap.

## CrowdPulse (Phase 4)
- Equal-width place row, ring with the status word, one sentence, equal-width time bar, big
  Quiet / Busy / Packed buttons; numbers in "More details". No data: the usual pattern from the
  forecast, or "No live reading right now", plus "Try demo data". Never "we can't say".

## Audio (Phase 5)
- Every audio card: maroon gradient `#7A1F3D -> #4A1228`, white glyphs and text (contrast > 7:1). No blue cards.
- Player settings (voice, speed, subtitles) live in the player's gear popover, not in Settings.

---

# Earlier design notes (superseded where they conflict with the rules above)


**Source:** `docs/design/gemini-reference.jsx`, a single-file web prototype with all data hardcoded. It is a **visual and layout reference only**. We don't copy its code or its data. Design values live in `packages/shared/tokens/`.

## 1. Look and feel
- Calm, editorial "heritage guide" style: warm paper background (`#FAF8F5`), deep forest green primary (`#1B4332`), amber accents, stone neutrals. In dark mode: near-black ink (`#121413`), with emerald-700 as primary.
- Headings in **Fraunces** (serif), body in **Plus Jakarta Sans**.
- Large rounded cards (24 px radius), soft borders, light shadow.
- **Crowd level is never colour alone.** It's always colour + icon + word:

| API level | Word | Icon (lucide) | Colour |
|---|---|---|---|
| `green` | Quiet | circle-check | emerald |
| `amber` | Busy | clock | amber (dark text) |
| `red` | Very busy | triangle-alert | rose |

- Every crowd value shows a **"Simulated data"** chip and an **"Updated <time>"** freshness line, taken from the real `updatedAt`.

## 2. Screens → our three modules

| Reference screen | Module (MFE) | What's on it | Our notes |
|---|---|---|---|
| **Home** (built) | Crowd & Map | Greeting + date; featured (busiest) attraction card with crowd badge + estimated wait; "Quieter nearby" callout; horizontal row of quieter alternatives; **active pass summary card** (a Wallet widget embedded here); "Plan my time" box (hours slider + interest chips → suggested route) | No visitor name in the greeting (no PII). The featured card must never be a place of worship. "Plan my time" is an **extra, cut first**. |
| **Explore** | Crowd & Map | Stylised map with crowd-coloured pins; sortable list (crowd / distance) with "why this suggestion"; detail panel (laptop) or bottom sheet (phone): crowd badge, trend, wait, visit duration, opening hours, "Add to my plan", "Get entry slot"; suggested calm route + "Download for offline" | Opening hours / duration / description: show only if sourced, else hide. Pins use our (ILLUSTRATIVE) coordinates. |
| **Pass** | Wallet | Boarding-pass style ticket with QR + refresh countdown; ticket states: valid, used, expired, wrong time slot, offline ("QR may expire while offline"); booking form (choose attractions → time slot → confirm); entry history | No name field and no price (free reservations). The QR must be the real signed token. |
| **Audio** | Audio Guide | Walk title + "downloaded N of M stops"; mini route map with numbered stops; stop list with "Saved offline / Stream only"; player (prev / play / next, speed 0.75–1.5×, progress); transcript that "works without sound", with the current paragraph highlighted | We need our **own walk**. The reference walk starts at a temple, so it's unusable. Proposal: a Museum Compound loop (Napier Museum → Sree Chitra Art Gallery → Keralam Museum of History and Heritage → Kanakakkunnu), with distances computed from coordinates and labelled ILLUSTRATIVE. |
| **Gate Scanner** *(demo only)* | Demo tools: drives the scan path, not a visitor module | Pick a gate; scan the current ticket; accepted/rejected result with reason + latency; live crowd meter for that gate; latest scan events; "Simulate rush" burst | Must call the real `POST /api/v1/gate/scan` and show real results. No ticket ids in the event list (crowd data has no ticket/holder ids). |
| **System View** *(demo only)* | Demo tools: observability (item 8) | Alert banner; scan latency (latest + bars, SLA chip); cache hit/miss panel; "Trigger sample alert" | Must read real metrics (BFF `/metrics` / Prometheus) and real alerts. |

**Shared shell (not a module):** header (brand, theme toggle, offline indicator, demo controls), offline banner, sidebar or bottom tabs, and a screen-state wrapper (loading skeleton / empty / error with retry).
Branding: the app is **CityPulse** (D14), built for Brief #08: City Museum Pass, Crowd Meter & Audio Walk App.

## 3. Responsive rules
- **Phone (< 768 px):** fixed **bottom tab bar** with the 4 visitor tabs only (Home, Explore, Pass, Audio), each ≥ 52 px tall with icon + label. Content gets ~96 px bottom padding so the bar doesn't cover it. Demo tools (Scanner, System) sit behind small header buttons. Explore detail opens as a **bottom sheet**.
- **Laptop (≥ 768 px):** **left sidebar** (256 px; 288 px at ≥ 1024) with brand, "Visitor guide" group (4 tabs) and a separate "Demo tools" group with a DEMO tag, plus a small freshness card. No bottom bar.
- **≥ 1024 px:** Home and Explore use two columns (7 / 5 split). Explore shows the detail as a side panel instead of a sheet.
- Tap targets ≥ 44 px (48 px for primary buttons). Active nav item uses `aria-current="page"` (`accessibilityState={{ selected: true }}` on native).
- Every data screen has loading, empty, error and offline states. The offline banner uses `role="status"` / polite live region.

## 4. UNVERIFIED claims in the reference: do not reuse

None of these may appear in our app unless sourced in `docs/SOURCES.md`:

- **Place of worship content (removed entirely, D8):** "Padmanabhaswamy Temple Precinct" (featured card, hours, gopuram/tank description, "visit after 5:15 PM"), audio stop 1 "East Fort Gateway & Padmatheertham", scanner events and sample alert naming it, and the "banyan shrine" in stop 3.
- **Kuthiramalika:** built in the 1840s by Maharaja Swathi Thirunal; "122 wooden horses"; "acoustic sanctuary"; floor made of egg white, jaggery and burnt coconut shell; hours 08:30–12:30 / 15:00–16:45; 45-min visit.
- **Napier Museum:** "19th-century polychrome"; Chola bronzes, ivory carvings, temple chariots; "55-acre compound"; hours 10:00–16:45, closed Mondays; "designed by Robert Chisholm in 1880"; Kerala gables / Mughal arches / Venetian Gothic glass; clerestory ventilation claim; 75-min visit.
- **Kanakakkunnu:** "royal banquet residence"; terracotta arches; amphitheatres; hours 06:00–20:00; "6 min walk from Napier".
- **Koyikkal:** "Nalukettu" courtyard; coinage / percussion galleries; laterite verandas; hours 09:00–17:00; **"1.4 km • 17 min walk" is wrong.** Kerala Tourism (S1) puts it ~18 km from the city.
- **Chalai Bazaar:** "founded late 18th century by Raja Kesavadas"; "six generations" of workshops; trade-route claim.
- **City:** "evergreen city of seven hills".
- **All distances and walk times** (0.3–2.5 km, 4–30 min, 350 m / 650 m / 1.4 km legs, "28 min walk"), all audio durations, all visit durations, all opening hours, "5 Open".
- **Product/system claims:** ₹150 per attraction; "guaranteed entry window"; "Brightness auto-boosted"; "SLA < 150 ms"; "Signed QR public keys cached on gate tablets… under 5 ms". That last one conflicts with our design: we use HMAC tokens checked by the BFF, not offline public-key checks on gates.
- **Person data:** "Maya Krishnan" / "Good morning, Maya". We collect no names.
