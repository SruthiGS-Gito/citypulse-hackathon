# CI security-scan demo

Shows that CI catches a real vulnerability and goes green once it is removed.
The vulnerable file is `ci-demo/seeded_issue.py`: an SQL query built by string
concatenation from a request parameter (SQL injection, CWE-89). It is never imported
by the app.

## Which scanner catches it

| Scanner | Rule | Runs when |
|---|---|---|
| Bandit (job `Static security scan (Bandit)`) | B608 hardcoded_sql_expressions | every push and pull request |
| CodeQL (job `CodeQL (python)`) | py/sql-injection | only while the repo is **public** |

CodeQL's licence covers public repositories, or private ones with GitHub Advanced
Security. This repo is private, so the CodeQL job is skipped and Bandit carries the demo.
If you make the repo public, both jobs fail on the seeded file.

## Steps

1. **Commit and push with the seeded file present** (it's in `ci-demo/`):
   ```bash
   git add ci-demo/seeded_issue.py
   git commit -m "ci demo: seeded SQL injection"
   git push
   ```
2. **Watch it fail.** GitHub → **Actions** → the latest **CI** run. The
   **Static security scan (Bandit)** job is red, and its log shows:
   ```
   >> Issue: [B608:hardcoded_sql_expressions] Possible SQL injection vector through string-based query construction.
      Location: ci-demo/seeded_issue.py:28
   ```
   (If the repo is public, **CodeQL (python)** is red too, with `py/sql-injection`, and the
   alert also appears under **Security → Code scanning**.)
3. **Remove the file and push again:**
   ```bash
   git rm ci-demo/seeded_issue.py
   git commit -m "ci demo: remove seeded issue"
   git push
   ```
4. **Watch it go green.** The new CI run passes every job (CodeQL shows as skipped while
   the repo is private).

To rehearse locally before pushing:
```bash
hackathon-env/Scripts/python -m bandit -r bff/app services/occupancy-worker/worker ci-demo -ll   # exit 1: finds B608
hackathon-env/Scripts/python -m bandit -r bff/app services/occupancy-worker/worker -ll           # exit 0: clean
```

Talking point: the fix is a parameterised query,
`conn.execute("SELECT id, name FROM visitors WHERE name = ?", (name,))`, which is what the
real BFF does everywhere (psycopg `%s` parameters).
