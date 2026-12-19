# End-to-end and accessibility tests

`sources/frontend/e2e` (`petshop-frontend-e2e`) drives the **self-contained builds** in Chromium with
[Playwright](https://playwright.dev) and checks each main screen with [axe](https://github.com/dequelabs/axe-core)
(`@axe-core/playwright`). It builds nothing: it opens what `pnpm build` leaves in `sources/frontend/app-standalone`.

## Running them

```bash
pnpm build                                                                   # both builds: build/ and build-disk/
pnpm --filter petshop-frontend-e2e exec playwright install --only-shell chromium   # once per Playwright version
pnpm test:e2e
```

- Missing builds stop the run at once, saying to run `pnpm build` first. A change to the views needs a new build
  (`pnpm --filter petshop-frontend-app-standalone build` is enough when only the views changed).
- One spec, one build or one test: `pnpm --filter petshop-frontend-e2e exec playwright test products --project=disk`,
  `-g 'renamed'`. `--headed` or `--ui` to watch it.
- A failure keeps its trace and screenshot in `sources/frontend/e2e/test-results/`, and the HTML report in
  `playwright-report/`: `pnpm --filter petshop-frontend-e2e exec playwright show-report`.
- The whole run takes about three minutes on a laptop (58 tests, one worker).

## The two builds

Each spec runs twice, once per Playwright project:

- **served** — `build/` behind a tiny static server (Node's `http`, started by the global setup on a free port of
  `127.0.0.1`, a secure context where service workers register): the API runs in the service worker.
- **disk** — `build-disk/index.html` opened from `file://`: the API runs in the page.

Every test opens its own browser context, and with it its own database (the ready one copied into IndexedDB, or into
memory) and its own Orama index, built in the background: tests never share state, and one worker is all they need
(the machine runs one browser at a time).

## What they check

- **Sign-in** (`sign-in.spec.ts`), in pt-BR and in en-US (the context's locale is the browser's language): ana with
  the demo password lands on the dashboard; a wrong password is refused; signing out goes back.
- **Products** (`products.spec.ts`), with the index ready: a search narrows the list; a tag applied — the list total
  is the tag's count and the top-level categories add up to it; a suggestion chosen with the keyboard (arrows, Enter)
  becomes the search; the stock column is the chosen unit's, the list sorts by it both ways, and the record's stock at
  that unit agrees; a product renamed is found by its new name (a write the index follows) and no longer by the old
  one.
- **Owners** and **pets** (`customers.spec.ts`, `pets.spec.ts`): a panel's choice (a status; a size) — the list total
  is its count and the other panel's counts (the stores; the species) add up to it; a search; a record and its tabs.
- **Dashboard and reports** (`analytics.spec.ts`): every card; every report tab; Best sellers' categories add up to its
  total.
- **`GET /api/_demo/state`** (`demo-state.spec.ts`): the search side is Orama, `ready` after the background build,
  with every product, owner and pet indexed.
- **Accessibility** (`accessibility.spec.ts`): axe with the WCAG 2.1 A and AA rules on the sign-in, the dashboard, the
  product list with the suggestions open, a product's record, the owners and an owner's record, the pets and a pet's
  record, the reports (and their Best sellers tab), once nothing on the page is `aria-busy`. No rule is excluded.

## How they are written

- The controls are found by role and accessible name, never by CSS class; the names come from the presentation's own
  message catalogs (`test/support/texts.ts` reads them from its sources), so no on-screen text is repeated in the
  tests.
- No fixed waits: each step waits for a state — a heading, a total, `aria-busy="false"`, `aria-selected`, the search
  state polled from the API.
- A test fails on any uncaught error in the page.
