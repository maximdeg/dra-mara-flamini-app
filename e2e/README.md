# Visual-regression suite

Full-page screenshot tests (Playwright) that guard the design system against
unintended visual regressions. They complement the per-screen DOM snapshots in
the Vitest suite — those track structure; these track pixels.

## Prerequisites

1. **A local MongoDB**, never the real database in `.env`. The e2e server is
   pinned to `mongodb://localhost:27017`, database `maraflamini-e2e` (see
   `playwright.config.ts`; set `E2E_MONGODB_URI` to use another). With Docker:
   ```
   npm run db:e2e              # first time: creates the container
   docker start mara-mongo-e2e # later runs
   ```
2. **A seeded test Professional** for the admin specs to sign in
   (`mara@example.com` / `change-me`, from `.env.e2e`):
   ```
   npm run seed:professional:e2e
   ```
3. **The chromium browser** for Playwright:
   ```
   npx playwright install chromium
   ```

The Playwright `webServer` builds nothing itself — it runs `npm run start`, so
build first: `npm run build`.

## Running

```
npm run test:visual          # compare against committed baselines
npm run test:visual:update   # regenerate baselines (after an intended change)
```

## Coverage

- **public** (`public.spec.ts`): home, sign-in, booking form (initial), booking
  form (Self-Pay Practice → Deposit shown).
- **public-mobile** (`public-mobile.spec.ts`): the same stable public views
  (home, sign-in, booking initial) at a phone viewport (iPhone-13, 390×844),
  each also asserting no horizontal overflow. Guards the mobile pass (#20/#21).
- **Ver mis turnos** (in both public specs): the request form, the neutral
  answer after a non-matching submit, and the list behind a fixed link that
  `seed.setup.ts` writes to the e2e database (dates in 2000 and 2099, so it
  never drifts). The e2e server runs with `MY_APPOINTMENTS_ENABLED=true` and no
  WhatsApp token, so a run never sends a real message.
- **admin** (`admin.spec.ts`, authenticated): appointments list, calendar (pinned
  to a fixed past month so "today" never drifts the baseline).

## Notes & gotchas

- **Baselines are platform-specific.** Playwright tags each baseline with the OS
  + browser (e.g. `…-chromium-win32.png`). Regenerate on the platform you assert
  on; a Linux CI needs its own baselines (generate them there, ideally in the
  Playwright Docker image).
- **Stability is by design.** We only screenshot views that don't drift:
  collapsed native selects hide the day-to-day booking window; the calendar uses a
  fixed month; the appointments list is pinned to a fixed empty date window
  (`?from=2000-01-01&to=2000-01-01`) so it renders the same empty state on any
  database — it no longer assumes the `appointments` collection is empty.
- **Confirmation page (`/cita/[id]`) is intentionally not covered here.** Its
  content is date-driven (the Appointment date sits inside the booking window and
  moves daily) and needs a seeded Appointment per Status. A stable baseline would
  require a pinned clock + fixtures; until then its structure is covered by the
  `appointment-details` DOM snapshot in the Vitest suite (slice 03).
