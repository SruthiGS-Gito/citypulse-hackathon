# Progress (master UI prompt, 13–14 Dec 2026)

Each phase ends with typecheck, web build and existing tests green.

## Design system: done
- `tokens/layout.ts`: 8 px grid note, elevation levels 0–3, media ratios (16:9, 1:1).
- `settings.ts`: Appearance (System/Light/Dark), language, voice, speed, sidebar state; kept on
  this device (web localStorage; phone: this session only, no storage package installed).
- `ui/CardGrid.tsx`: equal-height card rows, fixed-ratio media, titles clamped to 2 lines,
  footers pinned to the bottom.

## Phase 1, product shell: done
- Landing page at `/` (hero, how it works, features, trust strip, footer); the app moved to `/app/...`.
- Public pages: Help center (8 FAQs), Privacy, Terms (demo), About and credits, 404.
- App top bar: place search, language menu (Malayalam shown as "Needs review", disabled),
  theme toggle, Guest menu (Help, Settings, Appearance, Privacy, About). No sign-in.
- Sidebar collapses to icons and remembers it; Demo tools folded; phone keeps bottom tabs.

## Phase 2, Home: done (kept from D32/D33; time selector and Directions already there)

## Phase 3, Audio: done
- Library (`/app/audio`): search, "Continue listening" (remembered on this device), walk cards.
- Walk page (`/app/audio/[walkId]`): cover, Play/Resume, track list with durations and saved state.
- Persistent mini player on every app page (the player sits above the routes); tap opens the full
  player: big cover, current sentence, speed 0.8x–1.25x, language chips, queue.
- Explore callout has "Listen" for walk stops (the shell passes the callback; modules stay separate).
- Voice: best English voice picked automatically (Natural/Neural/Online/Google, then en-IN, en-GB,
  en-US), rate 0.95, 280 ms pauses; "Best voices: Microsoft Edge". Voice picker in Settings: Phase 7.
- Scripts rewritten (60–80 words, second person) from S5, S6, S14, S15, S16 only; still drafts.
- Malayalam chip only works with reviewed text AND an ml voice; today it says "Needs review".

## Recovery (13 Dec, after network drop and restart)
- No half-written files (nothing changed after this log was last written). Typecheck and web build green.
- BFF: ruff clean; unit tests green. Tests that need Docker (Postgres/Redis/Mongo) wait for the stack:
  `test_*_integration`, plus the DB parts of test_demo, test_history, test_prom, test_purge and one
  test_sources case (503 because Mongo is down).

## Phase 4, CrowdPulse: done
- Top: place chips, time selector, then one plain sentence ("Napier Museum is fairly busy right now.
  It is getting busier."), the crowd badge (colour + icon + word) and "Simulated" chip.
- When the place is Moderate/High and a Low place is within 5 km, one line names it with a "See ..." button.
- "Analyst details" (shared `ui/Disclosure`, closed by default, 44 px, `expanded` state): ring gauge
  with percent, confidence, thresholds, trend chart, recent gate entries.

## Phase 5, CityPass: done
- One column (max 560 px): title, then the pass. The pass has a compact header (brand, status, place,
  slot; photo header removed), then the QR (white quiet zone in both themes), expiry/refresh countdown.
- No pass yet: ticket-shaped empty state, then the booking form open below it.
- With a pass: "Book another time" and "How your pass works" are folded (Disclosure). "My passes"
  chips only when there is more than one.

## Phase 6, Report crowd: done (D36)
- BFF: `POST`/`GET /api/v1/attractions/{id}/crowd-reports` (`app/reports.py`). One word only
  (quiet/busy/packed); extra fields (photo, lat/lng, client time, text) give 422. Server time,
  45 min expiry, source=visitor_report, IP token bucket + one per visitor per place per 30 min
  (HMAC key, device id never stored). 20 tests in `tests/test_reports.py`, no Docker needed.
- App: `ReportCrowd` card (Crowd & Map) on CrowdPulse ("Now" only) and the attraction page:
  "Visitors say" summary or "No recent visitor reports", privacy note before the choice, sending /
  sent / already reported / rate limited / offline states.
- Not mixed into the gate-scan level (documented as future work).

## Phase 7, Settings: done
- Appearance (Match device / Light / Dark), Language (English; Malayalam "needs review", off),
  Audio voice (Automatic + up to 8 English device voices, best first), Speed 0.8x–1.25x, Play preview.
  The player already reads voice and speed from these settings.
- Your data on this device: Clear listening progress (also the offline walk copy), Reset settings,
  Start fresh (new random id, with an inline confirm). About the data; Photo credits.

## Phase 8, quality pass: done
- Contrast: script over the real tokens (text, accent, danger, badges, crowd fills, chips, banners)
  passes WCAG AA in both themes. `borderStrong` was 1.5:1 and 1.7:1, so it changed to #7B8494 (light)
  and #64748B (dark), and unselected chips and the Disclosure now use it (control edges 3:1+).
- 44 px: scan of every Pressable; added minHeight to the "No pass booked" link and the top-bar search.
  Map pins already use 44 px hit boxes. Inline credit links are exempt (inline text).
- Focus: global `:focus-visible` ring (3 px, dark on light / white on dark) already in `_layout.tsx`.
  Keyboard: menus close on Escape, the full player is a Modal with onRequestClose, Disclosure has role
  button + expanded. Checked in code, not with a keyboard walk-through.
- Widths (exact viewport through Chrome DevTools, production build, BFF off so data screens showed
  error states): 390/768/1440, no horizontal overflow on any app or public page. Fixed: landing header
  button ("Open app" under 430 px), hero headline size on phones, 768 px top bar (compact language
  and theme pills, search min 180 px) and sidebar logo.
- Tests: `bff/tests/test_reports.py`, 20 tests (written in Phase 6). Docker-free BFF suite: 58 passed.

## Photos + taste browsing (D37): code done, photos awaiting approval
- 32 candidates in docs/SOURCES.md (metadata only, not downloaded). Visual check (people, watermarks,
  temple in frame) still pending.
- Gallery, fullscreen viewer, thumbnails, tags, Browse by style, Explore style chips, tag search,
  lazy <img>, fixed ratios: done. Typecheck, web build, 62 Docker-free tests green.
- Next: user approves candidates -> download ≤1600 px into apps/shell/assets/photos -> add to photos.ts.

## Photos bundled (13 Dec)
- 24 approved photos in apps/shell/assets/photos (max 1400 px, JPEG q80, folder 7.3 MB), credits in photos.ts.

## UI redesign (DESIGN.md, 13 Dec)
- Phase 1 app shell: DONE. Tokens (8 px grid, radius 12/16, type scale, motion, container 1200),
  GlobalStyles (selection, hover underlines, thin scrollbars, reduced motion), shared Page / Grid /
  Segmented / IconButton / Tooltip / Popover / InfoButton / StatusWord. Icon rail sidebar, icon top bar,
  avatar menu with Demo tools, Demo data chip + popover, next-stop button, footer on every page,
  status words Quiet / Busy / Packed. Typecheck + web build pass.
- Phase 2 landing: DONE. Full-screen carousel of one landscape cover per place (crossfade 5 s,
  pauses on hover / pause button / reduced motion; dots + arrow keys), gradient, one headline, one
  subline, one "Get started" button (guest), Help + theme icons, slim footer, credit bottom-right.
  Verified in headless Chrome: advances after 5 s, stays put when paused. Public pages: icon header,
  slim footer, selectable reading text.
- Phase 3 Home + Explore: DONE. Home = greeting, Best right now, row of 3 place cards (PhotoFrame
  4:3 + corner credit, name, status word, walk), compact map; Browse by style below the fold
  (segmented tags). Explore = search, equal-width type + time controls, style segments, map with
  click-safe pins (labels never take clicks, 44 px hit ring), pixel clustering (tap zooms in, off
  from zoom 17), names on hover / selection / zoom 16+; selected place in a 360 px side panel
  (laptop) or bottom sheet (phone) with Listen (+ chevron to Audio), Directions, Book pass, details
  behind (i); unverified places as a centred 2-column card grid with Directions. Mini player: X
  close, play/pause, next, expand chevron. TimeSelector is now one segmented bar; forecast method
  behind (i). Verified in headless Chrome (cluster -> zoom -> Napier selected, phone sheet).
- Fix: the floating ticket button hides while a bottom sheet is open (shared useSheet / useSheetOpen
  signal; Explore's phone sheet sets it). Checked at 390 px.
- Phase 4 CrowdPulse: DONE. Equal-width place row (segmented, scrolls), large ring with the status
  word + one sentence, equal-width time bar, big Quiet / Busy / Packed report buttons (privacy and
  45-min expiry behind (i)), "More details" accordion (share of capacity, "how sure we are", level
  rule in plain words, trend, entries). No data: "usually <level> around <time>" from the first
  forecast hour that has a level (GET /api/v1/crowd/at), else "No live reading right now", plus
  "Try demo data". Visitor wording avoids confidence / hysteresis / simulated history.
  DEMO_AUTOSEED: EXPO_PUBLIC_DEMO_AUTOSEED=1 runs the demo scenario once per browser session when
  no place has live data (scans flagged simulated by the BFF). Camera icon on reports: not added
  (optional; a photo would never be uploaded, so it had no job).
- Phase 5 Audio: DONE. First card = place last opened (session only, setRecentPlace) or the walk's
  first stop ("Start here"; no geolocation, so never "nearest"). Rail of ALL places sorted by
  straight-line distance from it, unverified coordinates last; walk stops play, others say "Audio
  coming soon" (no invented scripts). One card design: maroon #7A1F3D -> #4A1228, white headphones,
  name, duration. Full player: large cover with credit, title, scrubber (click / arrow keys /
  adjustable), prev / play / next, gear popover (voice, speed, subtitles), subtitles and Up next in
  collapsible panels. Audio options removed from Settings. Sidebar rail collapsed by default.
  Checked at 1440 and 390 with the real walk file.
- Phase 6 Pass and scanner: DONE. Pass: ticket card with the QR first, perforation, place, slot,
  "Starts in / Ends in" countdown and "New code in N s"; with no pass, a 3-step booking (place,
  equal-width time segments, demo payment). Staff scanner: camera viewfinder via BarcodeDetector
  (only where the browser has it; camera starts on a button press, frames stay in the browser),
  paste-a-code fallback, one-tap "Use a booked pass" (scans at that pass's own gate), big green
  Accepted / red Rejected with reason and latency, live crowd meter below, rush folded away.
  Verified end to end in a browser against the running BFF (13 Dec, 12:48 IST): booked Napier
  12:00-13:00 -> one-tap scan -> "Accepted, Admitted to Napier Museum, 95 ms round trip, server
  73.7 ms"; meter went 270 -> 271 of 300. Pasted "hello-not-a-pass" -> "Rejected, Not a CityPulse
  code, 74 ms". This Chrome on Windows has no BarcodeDetector, so the camera path showed its
  fallback message and was NOT exercised; it is untested.
- CI test fix: DONE. test_rush_refuses_when_simulator_disabled used the real Redis (rate limiter),
  the real content loader (Mongo / Redis cache) and DEMO_TOOLS from the environment, so it could get
  503, 404 or 429 depending on what was running. Now hermetic: test content with the test venue,
  an always-allow limiter, a Redis stand-in that fails if touched, DEMO_TOOLS forced on, ingest
  spied. It asserts exactly 409 SOURCE_DISABLED and that nothing was ingested. Checked with Redis
  pointed at a dead port, DEMO_TOOLS=false and a dead Mongo URL: passes. Full suite with the stack
  running: 122 passed; ruff clean. Not yet confirmed on GitHub Actions (needs a push).
- Booking search box and dropdown: DONE. Step 1 "Place" is now a combobox (PlacePicker): type to
  filter by name, category or verified tag (accent-insensitive, every word must match), dropdown
  of matches with category and "day trip", arrow keys / Enter / Escape, clear (X) button, "No place
  matches" message, ARIA combobox + listbox + aria-activedescendant. The dropdown overlays steps 2-3.
  Text fields now show one focus ring on the field box instead of two. Checked in the browser at
  390 and 1440: "pal" -> 3 palaces, ArrowDown + Enter picked Koyikkal Palace, "beach" -> Shanghumukham
  Beach, Escape closes, "zzz" shows the no-match message.
- Skipped on request: Phase 7 (Settings, Help, Profile) and Phase 8 (QA).
- Final judge pass (13 Dec, ~13:25 IST), run in headless Chrome against the live dev server
  (localhost:8081) and the running BFF; no code changes were needed:
  1. Landing loads: headline, "Get started", photo credit. 2. Home shows "Best right now"
  (Napier Museum, Quiet). 3. Explore: cluster "4 places" opens, Napier pin opens the side card,
  Listen starts the mini player ("Playing", speech "start" event). Note: a scripted JS click is
  not a user gesture, so speech stays paused; a real click plays. 4. CrowdPulse shows Quiet / Busy /
  Packed. 5. Booked Sree Chitra 13:00-14:00 via the search box -> scanner one-tap "Accepted"
  (131 ms, meter 0 -> 1 of 120); pasted "v1.fake.token" -> "Rejected, Not a CityPulse code".
  6. docs/DATA-SOURCES.md and docs/RUNBOOK.md exist.
  Decision: the camera (BarcodeDetector) path stays untested on this Windows Chrome; demo uses
  one-tap or paste.
- Final docs pass (13 Dec): Bandit as CI runs it (`bandit -r bff/app services/occupancy-worker/worker ci-demo -ll`)
  flags one issue: B608 at ci-demo/seeded_issue.py:28 (the deliberate seeded demo issue); one
  more is suppressed by `# nosec B310` at bff/app/main.py:1113. Nothing deleted. README top
  rewritten for judges (what it is, 10 items with paths, start commands, simulated, not built).
  Decision: README states plainly that the slides for items 9 and 10 are not in the repo yet.
  DECISIONS D11 got a dated note settling its three "TBD" cells. Checks: tsc OK, web build OK,
  ruff clean (BFF, worker), pytest 122 (BFF) + 50 (worker) passed.
- Home polish (13 Dec): Decision: never borrow another place's photo; places without one get a
  neutral slate illustration (category hues removed, both themes). "Best right now" is picked only
  from places with an approved photo when any exist (quietest live one first). Wide Home: map
  preview 190 px and top-aligned row, so "Also nearby" starts ~85 px higher. Map pins with no data:
  plain grey dot, no "?" glyph. tsc + web build pass; checked at 1440.
- One layout system + UI checklist (13 Dec), see docs/UI-CHECKLIST.md (all Done). Decisions:
  * One footer (components/Footer.tsx) for app and public pages: Back to top, 4 columns, bottom
    line. The landing page keeps its slim photo footer (it is a full-screen carousel, no scroll).
  * PageHeader / SectionTitle in packages/shared/ui/Page.tsx; GlassCard now renders the one Card
    (surface, 1 px border, 16 radius, 24 padding, card shadow). Grid gap 24.
  * Colours: Button "cta" now looks like primary (one accent); eyebrows, pass labels, step numbers
    and Disclosure chevrons are neutral. Exceptions kept on purpose: selected segments use the
    accent (control state), and the staff scanner keeps green Accepted / red Rejected (explicitly
    requested earlier).
  * Settings rebuilt: centred card, left list on laptop, stacked on phone; rows with segmented
    controls. Data notes and photo credits removed. New /credits page; About links to it.
  * Help center is a searchable FAQ (Disclosure per question). Profile menu: Settings, Help
    center, Privacy, Credits + Demo tools group; the "Account: Guest" header is gone.
  * Pass at 768 px+: ticket (QR, status, refresh countdown) left, details + other passes + Book
    another time right. Audio: wide screens open /app/audio/now inside the shell (two columns,
    stop list below); phones keep the full-screen player.
  * Jargon: visitor "Confidence" label -> "How sure we are"; demo popover no longer says
    "simulated history". Remaining uses are on System Intelligence and the staff scanner only.
  tsc + web build pass; checked at 1440x900 (Home, Pass, Now playing, Settings, Help) and 390.
- Malayalam audio (13 Dec, D38): Language in the audio gear (English / മലയാളം); four
  machine-translated scripts in walks.json + Mongo (re-seeded with app.seed_mongo); BFF serves
  MACHINE_TRANSLATED text with its status; ml-IN voice if present, else timed subtitles plus
  "Malayalam voice not available on this device". This laptop has no ml-IN voice. Tests:
  test_walk_lang.py (4) and the updated integration test; 126 passed.
- Visitor polish (13 Dec), all six items Done; tsc + web build pass after each. Decisions:
  * CrowdPulse: big sentence ("Quiet right now. Good time to go."), one status chip, one
    look-ahead line from the +1/+2/+3 h forecast ("Busier after 4 PM"; none when no forecast),
    place photo; then "Every place" as small cards (photo, name, one word, one colour). Chart,
    thresholds, legend, counts and recent entries moved behind one "Details" button (inline
    panel). No data: "Usually quieter before 11 AM." + "General tip, not live data." +
    "See how it works" (runs the demo scenario). The ring gauge is no longer on this screen.
  * Recent entries: "time · place · Admitted"; empty -> "Run demo scenario" button.
  * Audio voice: ranking prefers en-IN, then Natural/Online in the name, then Heera; the gear
    shows the best 3 (first marked recommended). Speeds 0.8/0.9/1/1.1/1.25, default 1x (0.95
    dropped so the control has five equal segments). Changing voice or speed while playing
    re-speaks the current sentence with the new setting; it never pauses. Checked in Chrome:
    still speaking after both changes, settings saved. PageHeader now sits above the content
    (zIndex) so its popovers are not covered.
  * Width: content max 1440, side padding 32 from 1200 px. Home shows 4 more places; Explore's
    off-map cards up to 4 a row (centred); CrowdPulse grid up to 4; Pass booking steps side by
    side from 1200 px. Settings and Help stay 720.
  * Footer: one per page (checked: Home, Settings, Help, Audio, landing each have exactly one).
  * Map: first tap on a pin was lost (Leaflet focused the map, the scroll area moved 27 px, the
    tap became a drag): the map now takes focus without scrolling. Refreshes no longer pull the
    map back to the selected pin. The laptop side panel always keeps its space ("Pick a place")
    so opening a card never hides pins. Phone: the card sits under the map, not over it, and
    scrolls into view. Fit leaves room for the map buttons. Names in the card wrap fully.
    Checked by really clicking all 10 pins at 1440 and 390: every card opened, nothing clipped.
- Layout fixes (13 Dec). Of three pasted prompts, only the last ("fix three layout bugs, nothing
  else") was done; the drawer shell, accounts/admin, camera report and new audio scripts were not.
  * Explore 768 px+: no side panel; the map is full width; a tapped pin opens its card over the
    map, bottom-left, 360 px, close X. Re-tested all 10 pins by real clicks: every card opens,
    nothing covered or cut. Phone: card under the map (unchanged).
  * Footer never overlaps content: page content has min-height = window - top bar, sits above the
    footer (zIndex) and ends with 48 px before it. Pass dropdown checked open: it overlays the
    page, footer starts at 948 px on a 900 px window.
  * Settings, Help, Privacy (and other text pages): max 1100 px. Settings list 260 px, panel
    min-height 480, rows full width with label left and control right.
  * Footer: 4 columns (Explore, Plan your visit, Help, About), the App/demo text column removed,
    smaller rows; bottom: "© 2026 CityPulse. All rights reserved." + "Demo project, not an
    official service". The top-bar "Demo data" chip still explains simulated data.
- Next: install @expo-google-fonts/noto-sans-malayalam@0.4.2 (waiting for approval), load it next
  to Inter, then add it to the Credits page.

## Next
- Start Docker, then run the integration tests and click through CrowdPulse, CityPass and Report
  crowd with live data (all screenshots so far were without the BFF).
- Ask the user before committing (freeze until 9 AM).

## 2026-12-13: item 7 stopped
- Sign-in, auth and admin console stopped at the user's request; every file added or changed for it was removed or restored. App is as after item 6.
- README rewritten (short, judge-facing); slides copied to docs/slides/deck.pdf (scaling = slide 34, legacy SOAP = slide 35).
