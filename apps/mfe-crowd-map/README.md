# @citypulse/mfe-crowd-map: Crowd & Map micro-frontend

Owns: Home and Explore screens, crowd badges, quieter-nearby suggestions (5 km rule), "Plan my time".
Talks only to BFF `/api/v1/attractions*` and `/api/v1/plan`.
Depends only on `@citypulse/shared`; navigation via callbacks from the shell.
