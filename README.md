# Patas & Cia — pet shop with wdc-cube

[![CI](https://github.com/mrcdom/wdc-cube-typescript-petshop/actions/workflows/ci.yml/badge.svg)](https://github.com/mrcdom/wdc-cube-typescript-petshop/actions/workflows/ci.yml)

Fictional internal system of a pet shop chain with 4 branches, used as the reference application of the
[wdc-cube](https://www.npmjs.com/package/wdc-cube) architecture (places, presenters, scopes, address derived from
state). The views are in **Solid 2** with **Kobalte**. The same REST API (rules in `sources/backend`: `domain` and
`resources`) runs the same SQL repositories in two places, on top of the WDC persistence framework
(`wdc-persistence-*`, via local link to `../wdc-cube-typescript/libs`): in the browser over PGlite (PostgreSQL in
WebAssembly) and in a server over PostgreSQL. See [docs/plan-backends.md](docs/plan-backends.md).

Beside SQL, an optional **search side** — a read model of SQL kept in step with the writes — answers the lists of
products, customers and pets, their panels and search boxes and, on Elasticsearch, the dashboard and the reports:
Elasticsearch 9 on the server, Orama in memory in the browser. See [docs/search.md](docs/search.md).

## Two distributions

|               | Self-contained (`app-standalone`)                                                                                      | Client-server (`app-spa` + `backend-nest`)                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| API           | in the browser: a service worker (served) or the page (from disk)                                                      | NestJS 12 (Node)                                                     |
| Data          | PGlite in IndexedDB (`wdc-persistence-sql` + `wdc-persistence-pglite`), the ready database copied at the first opening | PostgreSQL 19 (`wdc-persistence-sql` + `wdc-persistence-node`, `pg`) |
| Search        | Orama in memory (`wdc-persistence-orama`): the lists and their panels; built in the background at each start           | Elasticsearch 9 (`--profile search`), or none (everything over SQL)  |
| How to run it | `pnpm dev`; `pnpm package:standalone` (double-click `index.html`)                                                      | `docker compose up` (or local Nest + `pnpm dev:spa`)                 |

Users (password **`petshop`**): `ana` (manager), `bruno` (front desk), `carla` (veterinarian), `davi` (bath and
grooming), `elisa` (cashier).

> **Updating from an older version.** If you had opened an older version of the demo, the first load may return a
> one-time 404 until the browser picks up the new service worker: just reload the page.

### Self-contained

```bash
pnpm install
pnpm dev        # builds the presentation and the browser API (with the ready database), keeps tsc -w running and starts Vite
```

Open <http://127.0.0.1:5181/>. Nothing but the browser: the API runs in the service worker.

**How the data works in the browser.** The API is the server's: the same router, Resources and SQL repositories
(`petshop-backend-persistence`), over [PGlite](https://pglite.dev) (PostgreSQL in WebAssembly) with the
`wdc-persistence-pglite` transactions. The browser does not generate the seed: the build makes a **ready database**
(`petshop-backend-worker`, `build-image.mjs`: migrated and seeded with the build day as the anchor, the WAL in 1 MB
segments, `VACUUM FULL`; ≈10 MB gzip, ≈58 MB uncompressed) and the first opening copies it into IndexedDB
(`idb://petshop-v<seed version>`, a few hundred milliseconds); afterwards the database is resumed from IndexedDB. A
build with another seed version replaces the browser database with its own ready one (as the SQL backend reloads a seed
of another version); _Settings → Demo API → Restore the data_ generates the seed again in the browser, with today as the
anchor (a few seconds). PGlite is one PostgreSQL session: the host serves one request at a time
(`transactions.exclusive`), so simultaneous requests never share a transaction.

**The search index in the browser.** The lists of products, customers and pets, their panels and the search boxes
read an Orama index in memory (`petshop-backend-search`), built from PGlite each time the API starts, **in the
background**: the first screen does not wait; until it is built (≈2 s, the console logs each index's time) the same
screens answer over SQL, with the same answers, and the writes made meanwhile are indexed at the end. The dashboard and
the reports stay on SQL in the browser (the sales and the visits would take ≈210 MB more). `GET /api/_demo/state`
tells which engine answers (`search.engine`, `search.state`).

- **Served** (`pnpm dev`, `build/`): PGlite runs **inside the service worker**, one database for every tab of the site.
  PGlite's files (`pglite.wasm`, `pglite.data`, `initdb.wasm`) and the ready database go next to the page, under
  `assets/` (`vite-browser-files.ts`). When the browser stops the idle worker, the next request starts it again and
  waits for PGlite to read the database back (≈0.2 s).
- **From the disk** (below): PGlite runs in the page. Two tabs cannot hold the same database: a second tab says the pet
  shop is open in another one and offers to take it over; the first then closes its database and says it moved.

#### Self-contained folder (opens without a server)

```bash
pnpm package:standalone --zip
```

Builds `dist/petshop-standalone/` (and `dist/petshop-standalone.zip` with `--zip`): unzip it and open `index.html` with
a double click (`file://`) — no server, no internet. Tested in Chromium; meant for Chrome, Edge, Firefox and Safari. It
is the disk build of `app-standalone` (`vite.disk.config.ts`, `src/disk/`), which differs from the served one (`pnpm
dev`, `build/`):

- **one classic script** (`petshop.js`, IIFE, the dynamic imports inlined, images and fonts inlined, relative
  addresses): browsers refuse ES module scripts from `file://`;
- **the API runs in the page** (there is no service worker on `file://`): `fetch` of `./api/...` goes to the in-page
  router (`petshop-backend-worker/in-page-api`, the same host as the worker), with PGlite's files and the ready
  database inside the script, gzip-compressed in base64 (`fetch` does not read files from `file://`);
- **one tab at a time** holds the database (Web Locks): a second tab shows the notice and the take-over button;
- **images and files through it**: an `<img>` pointing at the API (generated drawings, signed photo addresses) gets the
  image as a blob address, taken where the view sets its `src`; the images inside `<iframe srcdoc>` (the campaign
  preview) become data addresses; a click on a link to the API (note attachments) downloads the file. The
  presentation and the views keep the API's addresses: only the platform layer (`src/disk/`) knows where the API runs;
- **storage**: the database and the server secret in IndexedDB, as in the worker; where the browser blocks it for
  local files, in memory (the ready database copied at each opening: the data and the secret start over). The session token and the address
  key stay in `sessionStorage`; the sealed screen addresses (`#/...?_e=`) work the same.

The served build (`pnpm --filter petshop-frontend-app-standalone build` → `build/`, the API in `sw.js`) stays for
`pnpm dev` and for publishing on a static site (`PUBLIC_BASE_PATH=/path/` for a subfolder).

### Client-server in Docker (Colima works)

```bash
pnpm install
pnpm docker:prepare            # packs the framework libraries into vendor/ (see below)
docker compose up -d --build   # db (postgres:19) → api (Nest) → web (nginx with the SPA)
```

Open <http://localhost:8080/>. On first start the API creates the schema and loads the seed (~2 s); changes are kept
in the `petshop_pgdata` volume (they survive `docker compose down`; `down -v` erases them). `pnpm docker:up` does both
steps.

> **Schema changes.** The schema is created once per volume (migration 1). After a change to the tables (such as the
> rename of the tables to English, or the lists moved to child tables), recreate the volume:
> `docker compose down -v && docker compose up -d --build`. A database with the lists still in `jsonb` stops the API at
> startup with that instruction.
> The in-browser demo regenerates on its own when the seed version changes; any other PostgreSQL database created
> with the old schema must be dropped and recreated by hand.

| Service | Image                                                                                                                | Host port                            |
| ------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `db`    | `postgres:19`, volume `pgdata`, healthcheck `pg_isready`                                                             | `127.0.0.1:5433` (`PETSHOP_DB_PORT`) |
| `api`   | `sources/backend/nest/Dockerfile`: Node 24 alpine + `dist/` (server in a single file), healthcheck `GET /api/health` | — (compose network only)             |
| `web`   | `sources/frontend/app-spa/Dockerfile`: nginx with the SPA build; `/api/` → `api:3000`                                | `8080` (`PETSHOP_WEB_PORT`)          |

API variables (`sources/backend/nest/src/main.ts`): `DATABASE_URL` (default
`postgres://postgres:petshop@127.0.0.1:5432/petshop`), `PG_POOL_MAX` (10), `PORT` (3000), `HOST` (0.0.0.0), `TZ` (the
demo clock is the local one; in compose, `PETSHOP_TZ`, default `America/Sao_Paulo`), `PETSHOP_URL_SECRET` (the
server secret, see [Security notes](#security-notes); compose passes the host's, e.g.
`export PETSHOP_URL_SECRET=$(openssl rand -base64 32)`; unset, a random one per start). The demo's simulated latency and
failure start turned off on the server (they are turned on in Settings → Demo).
`pnpm --filter petshop-backend-nest seed` seeds the database again.

**The search side in Docker.** `PETSHOP_ES_URL=http://search:9200 docker compose --profile search up -d --build` adds
Elasticsearch 9.5.7 (`search`, volume `esdata`): the API builds its indexes from PostgreSQL when missing, empty or of
another version (a few seconds), then keeps them in step with the writes through a table of the database
(`search_outbox`). `PETSHOP_ES_URL` and `PETSHOP_ES_INDEX_PREFIX` (default `petshop-`) are the API's; unset, everything
is answered over SQL. Each index is an alias (`petshop-products`) over a physical index named after the version of the
mappings: a release that changes one builds them all again into new indexes, moves the aliases onto them and deletes
the old ones. With Elasticsearch down, the API starts anyway (at once: a probe with no retries), answers over SQL and
builds the indexes once it answers; if it drops later, the API reads SQL and the writes answer at once, and the
indexes catch up when it is back. Several API processes over one database share the outbox: each row is claimed by
one of them, and a failure of one is retried by any.
See [docs/search.md](docs/search.md).

**Framework libraries in Docker.** While `wdc-persistence-*` are not on npm, the packages request them via
`link:../../../../wdc-cube-typescript/libs/...`, outside the build context. `pnpm docker:prepare`
(`scripts/docker-prepare.mjs`) runs `pnpm pack` on each one into `vendor/<name>.tgz` (ignored by git; `WDC_LIBS`
changes the source folder), and the Dockerfiles add, only inside the image, an `overrides` that swaps each library for
the package in `vendor/` (`scripts/docker-overrides.mjs`). Once they are published, just replace the `link:` with the
version and drop this step.

### Developing the SPA with Nest

```bash
docker compose up -d db                                                   # PostgreSQL only, on 127.0.0.1:5433
DATABASE_URL=postgres://postgres:petshop@127.0.0.1:5433/petshop pnpm dev:nest   # API on :3000
pnpm dev:spa                                                              # SPA on http://127.0.0.1:5182/, /api → :3000
```

`pnpm dev:nest` builds and bundles the backend and starts it (`petshop-backend-nest start:dev`); the SPA's Vite
forwards `/api` to `PETSHOP_API` (default `http://127.0.0.1:3000`).

### Verification

```bash
pnpm typecheck  # all packages
pnpm lint       # oxlint, type-aware (after typecheck: it reads the packages' lib/ declarations)
pnpm test       # presentation (no DOM) and the API HTTP suite (Node) over each backend
pnpm build
pnpm test:e2e   # after the build: Playwright (Chromium) and axe over both self-contained builds
```

The end-to-end tests (`sources/frontend/e2e`) open what `pnpm build` made — the served build with its service worker,
and the disk build from `file://` — and sign in, search, filter, sort, write and read back, and run axe's WCAG 2.1 A/AA
rules on every screen, in the light and the dark theme. Chromium is installed once with
`pnpm --filter petshop-frontend-e2e exec playwright install --only-shell chromium`. See [docs/e2e.md](docs/e2e.md).

The API suite (`sources/backend/test`) runs the same battery (`test/common`) over each backend: the core router over
SQL on PGlite as the browser runs it (one session, `wdc-persistence-pglite`; each test on a copy of the ready database
the build ships), and the **Nest application** (in process, over HTTP) on PGlite — always; and SQL and Nest on a real
PostgreSQL 19 when `PETSHOP_PG_URL` is set (each test works on a copy of a seeded template database, dropped at the
end). The presentation tests also run their in-process API on a copy of the ready database.

What a test copies is built **once per run**, in the projects' setup (`sources/backend/test/test/support/prepared.ts`,
`sources/frontend/presentation-test/global-setup.ts`), not once per file: the ready PGlite database (its data folder
written to a temporary file; each file reads it once), the Orama build (its writes recorded and replayed into each
store's own index, skipping the SQL reads), the PostgreSQL template database and, with Elasticsearch, the template
indexes (write-blocked, each store's indexes an `indices.clone` of them). Isolation is kept by copying: every store is
a PGlite over its own copy of the folder, its own `CREATE DATABASE … TEMPLATE`, its own Orama executor or its own
cloned indexes, dropped after the test; what was prepared is never opened for writing. A restore still seeds and
indexes the store again, as the application does.

With a search side the same battery runs again: **PGlite + Orama** always (and `test/search`: the index follows each
kind of write, the build in the background), and with `PETSHOP_PG_URL` and `PETSHOP_ES_URL` **PostgreSQL +
Elasticsearch** and **Nest + PostgreSQL + Elasticsearch** (each store with indexes of its own, deleted after the test;
`test/search/analytics-over-index.test.ts` compares the dashboard, the reports and the export over the index with
SQL's):

```bash
docker run -d --rm --name petshop-pg -e POSTGRES_PASSWORD=petshop -p 55433:5432 postgres:19
docker run -d --rm --name petshop-es -e discovery.type=single-node -e xpack.security.enabled=false \
  -e ES_JAVA_OPTS="-Xms512m -Xmx512m" -p 59200:9200 docker.elastic.co/elasticsearch/elasticsearch:9.5.7
export PETSHOP_PG_URL=postgres://postgres:petshop@127.0.0.1:55433/postgres PETSHOP_ES_URL=http://127.0.0.1:59200
pnpm test        # or one project at a time: npx vitest run --project 'petshop-backend-test (PostgreSQL + Elasticsearch)'
docker stop petshop-pg petshop-es
```

### Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push to `master` and every pull request. The
persistence libraries are linked from the framework by relative path and are not on npm, so each job checks out
[mrcdom/wdc-cube-typescript](https://github.com/mrcdom/wdc-cube-typescript) (`master`; a manual run can name another
ref) beside this repository, installs both and compiles the framework first (`.github/actions/setup`). Then:

- **check**: `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (the default projects) and `pnpm build`;
- **databases**: PostgreSQL 19 and Elasticsearch 9 as service containers, one step per project — PostgreSQL, Nest +
  PostgreSQL, PostgreSQL + Elasticsearch, Nest + PostgreSQL + Elasticsearch;
- **e2e**: `pnpm build`, Playwright's Chromium with its system libraries, `pnpm test:e2e`; on failure, the Playwright
  report and the traces as the `playwright-report` artifact.

## Security notes

It is a demo (the token is `demo.<id>.<random>` and protects little), but two things are done as a real application
would:

- **Screen addresses sealed per session.** The query of the address (`?_e=…`) is encrypted with the framework's
  history codec (`createHistoryCodec` from `wdc-cube/codec`, AES-SIV; the path stays plain by design). The key is
  issued by the server at sign-in (`UserSession.addressKey`: the HMAC of the token under the server secret, so it is
  new on each sign-in and the same when the session is read again), kept in `sessionStorage` next to the token and
  installed before the application starts, so F5 and Back keep working. A tampered envelope, or one sealed by another
  session (a link from someone else, an address from before a sign-out), opens the place in its default state; an
  address without an envelope (an old bookmark) opens as before. Before sign-in there is no key: a sealed deep link
  goes through the sign-in and opens the place in its default state. Sealing is not authorization: the presenters
  still validate what they read.
- **Uploaded files through signed addresses.** `GET /files/:id` has to be public (an `<img>` sends no token), so the
  server only serves addresses it signed:
  `files/<id>?exp=<epoch seconds>&sig=<base64url HMAC-SHA256(secret, "<id>.<exp>")>`, valid for an hour (`exp` rounded
  up to 10 minutes, so a file keeps the same address — and the browser cache — within that window). A missing,
  tampered or expired signature answers 403 (`files.forbidden`). The API responses carry the addresses (uploads, pet
  photos, note attachments, the pedigree); the client never builds one.
- **The server secret** signs both: `PETSHOP_URL_SECRET` in Nest/Docker; in the self-contained build the service
  worker (or the page, opened from the disk) draws one and keeps it in its IndexedDB; elsewhere (tests, a quick run) a random one per process. It never
  reaches the client.
- **Out of scope:** the demo's generated drawings (`/img/pet/…`, `/img/banner/…`, the unit logos) stay public: they are
  pictures derived from the seed, not uploaded content.

## Structure

```
sources/
  shared/
    api/                 petshop-shared-api — the action-based REST API: one class per route (client and server
                         base) with its parameters as typed fields declared by decorators (path, query, body,
                         part) and their codecs, types and errors of each subject, HttpClient
  backend/
    domain/              petshop-backend-domain — the data, without HTTP: data context, the beans (entities with
                         their relations), criteria (with the projection) and repositories (the framework's
                         interfaces), translation columns, PetshopBackend, and the business rules and reference
                         data that are not actions; one folder per subject (customer/, visit/...: bean, criteria,
                         repository and rules together). See docs/plan-repositories.md
    seed/                petshop-backend-seed — the demo data: deterministic generation of the whole database
                         from a seed and an anchor date, and its vocabulary (CEP directory, brands, coat colors)
    business/            petshop-backend-business — the server: the Resources (one per action), server session,
                         neutral router (Request → Response), validation, API messages (en/pt/it), SVG images
    persistence/         petshop-backend-persistence — PostgreSQL schema (migrations, child tables), typed tables and
                         repositories on wdc-persistence-sql (SqlRepositoryBase, one XxxRepositoryImpl per entity
                         with its static QUERY), seed loading, the ready database (buildPgliteImage); the backend
                         over a database: one PGlite session (wdc-persistence-pglite) or a Node pool (`./node`,
                         wdc-persistence-node)
    search/              petshop-backend-search — the search side, a read model of SQL: the documents and their
                         mappings, the indexers (SQL → documents) and the search repositories, one folder per
                         subject; over Orama in memory (main entry) or Elasticsearch (`./node`). See docs/search.md
    worker/              petshop-backend-worker — the API of the self-contained distribution, in the browser: the
                         persistence backend over PGlite in IndexedDB, created from the ready database it builds
                         (build-image.mjs → lib/image), with the Orama search side built in the background; the
                         service worker, and the same API run in the page (`in-page-api`, opened from the disk)
    nest/                petshop-backend-nest — NestJS application on SQL: one controller per subject (the same
                         actions and Resources), session and role guard, per-request context, exception filter,
                         transactions; Dockerfile
    test/                petshop-backend-test — common HTTP suite (router over SQL on PGlite and PostgreSQL; Nest;
                         with Orama and Elasticsearch), the search side's own tests (test/search)
  frontend/
    presentation/        petshop-frontend-presentation — places, keys, presenters, scopes, domain (.ts only, no view)
    presentation-test/   petshop-frontend-presentation-test — presentation tests, no DOM (Vitest + wdc-cube-test)
    views-solid/         petshop-frontend-views-solid — Solid 2 + Kobalte views and the common startup (source code)
    app-standalone/      petshop-frontend-app-standalone — self-contained: views + API in the service worker
                         (`pnpm dev`, port 5181); the disk build (`vite.disk.config.ts`): the API in the page;
                         PGlite's files and the ready database (`vite-browser-files.ts`)
    app-spa/             petshop-frontend-app-spa — regular SPA: views + backend at /api (`pnpm dev:spa`, port 5182);
                         Dockerfile and nginx.conf of the `web` image
    e2e/                 petshop-frontend-e2e — end-to-end and accessibility tests (Playwright, Chromium; axe) over
                         the self-contained builds, served and from the disk (`pnpm test:e2e`). See docs/e2e.md
scripts/                 docker-prepare.mjs / docker-overrides.mjs (framework libraries in the Docker build);
                         package-standalone.mjs (the self-contained folder that opens from the disk)
compose.yaml             db (postgres:19) + api (Nest) + web (nginx); `--profile search`: Elasticsearch 9
```

- The **presentation** compiles with `tsc -b` to `lib/` (wdc-cube legacy decorators); the renderer and the tests read
  `lib/`.
- The **views** mirror the presentation tree in `src/modules` (`v-xxx.tsx`, each area with its `registerViews`,
  gathered in `view-catalog.ts`). A scope with no registered view shows up on screen as "Could not open: no view
  registered for …" (`components.noView` in the catalogs).

## License

MIT — see [LICENSE](LICENSE).
