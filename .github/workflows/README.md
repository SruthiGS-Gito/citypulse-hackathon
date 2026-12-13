# workflows

`ci.yml` runs on every push and pull request. Jobs:
- **BFF + worker:** ruff and pytest, with Postgres and Redis service containers, so the integration tests run.
- **App:** `tsc --noEmit` and the Expo web build.
- **Dependency audit:** pip-audit (fails on any known vulnerability) and `npm audit --audit-level=high`.
- **Bandit:** Python static security scan, medium severity and above.
- **CodeQL:** python and javascript-typescript. Skipped while the repo is private (licence).
- **gitleaks:** secret scan of the full git history. Runs the MIT release binary, checksum-verified.
- **monitoring-config:** promtool checks the Prometheus config and runs the alert rule unit tests.

Seeded-vulnerability demo: `docs/CI-DEMO.md`.
