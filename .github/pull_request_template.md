## What changed

<!-- One or two plain sentences. Link the DECISIONS.md entry if there is one. -->

## How it was tested

- [ ] `cd bff && python -m ruff check . && python -m pytest`
- [ ] `cd services/occupancy-worker && python -m ruff check . && python -m pytest`
- [ ] `cd apps/shell && npx tsc --noEmit` (and `npx expo export --platform web` for UI changes)
- [ ] Looked at it in the browser at phone and laptop width (UI changes)
- [ ] Other:

## Risk

<!-- What could break, who would notice, how to roll back. -->

- [ ] No secrets, tokens or `.env` content in the diff or in logs
- [ ] Simulated data still labelled; no places of worship added
- [ ] New packages verified (exists, licence, exact pin)
