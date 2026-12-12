# @citypulse/mfe-wallet: Wallet (Pass) micro-frontend

Owns: timed tickets, rotating QR, ticket states, booking, entry history. Talks only to BFF `/api/v1/tickets*`.
Exports `PassScreen` and `ActivePassCard` (a widget the shell places on Home).
Depends only on `@citypulse/shared`; never imports another MFE or the router (the shell passes navigation callbacks).
