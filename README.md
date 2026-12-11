# Patas & Cia — pet shop with wdc-cube

Fictional internal system of a pet shop chain with 4 branches, used as the reference application of the
[wdc-cube](https://www.npmjs.com/package/wdc-cube) architecture (places, presenters, scopes, address derived from
state). The views are in **Solid 2** with **Kobalte**. The same REST API (rules in `sources/backend`: `domain` and
`business`) has two backends, on top of the WDC persistence framework (`wdc-framework-*`, via local link to
`../wdc-cube-typescript/libs`). See [docs/plan-backends.md](docs/plan-backends.md).

## Two distributions

|               | Self-contained (`app-standalone`)                                  | Client-server (`app-spa` + `backend-nest`)                              |
| ------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| API           | the browser's own service worker                                   | NestJS 12 (Node)                                                        |
| Data          | memory (`wdc-framework-memory`), changes in a journal in IndexedDB | PostgreSQL 19 (`wdc-framework-sql` + `wdc-framework-persistence`, `pg`) |
| How to run it | `pnpm dev`                                                         | `docker compose up` (or local Nest + `pnpm dev:spa`)                    |

Users (password **`petshop`**): `ana` (manager), `bruno` (front desk), `carla` (veterinarian), `davi` (bath and
grooming), `elisa` (cashier).

> **Updating from an older version.** If you had opened an older version of the demo, the first load may return a
> one-time 404 until the browser picks up the new service worker: just reload the page.

### Self-contained

```bash
pnpm install
pnpm dev        # builds the presentation and the in-memory data, keeps the tsc -w running and starts Vite
```

Open <http://127.0.0.1:5181/>. Nothing but the browser: the API runs in the service worker.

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
demo clock is the local one; in compose, `PETSHOP_TZ`, default `America/Sao_Paulo`). The demo's simulated latency and
failure start turned off on the server (they are turned on in Settings → Demo).
`pnpm --filter petshop-backend-nest seed` seeds the database again.

**Framework libraries in Docker.** While `wdc-framework-*` are not on npm, the packages request them via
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
pnpm test       # presentation (no DOM) and the API HTTP suite (Node) over each backend
pnpm build
```

The API suite (`sources/backend/test`) runs the same battery (`test/common`) over each backend: the core router with
memory and with SQL on PGlite, and the **Nest application** (in process, over HTTP) on PGlite — always; and SQL and
Nest on a real PostgreSQL 19 when `PETSHOP_PG_URL` is set (each test works on a copy of a seeded template database,
dropped at the end):

```bash
docker run -d --rm --name petshop-pg -e POSTGRES_PASSWORD=petshop -p 55433:5432 postgres:19
PETSHOP_PG_URL=postgres://postgres:petshop@127.0.0.1:55433/postgres pnpm test
docker stop petshop-pg
```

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
                         neutral router (Request → Response), validation, API messages (en/pt/it), SVG images, and
                         createApi(backend), which assembles the application over any PetshopBackend
    memory/              petshop-backend-memory — storage adapter in memory (wdc-framework-memory: MemoryRepositoryBase,
                         one XxxRepositoryImpl per entity with its static QUERY), the tables and child tables,
                         journal (interface and in-memory version), MemoryBackend; depends only on domain and seed
    sql/                 petshop-backend-sql — storage adapter in PostgreSQL: schema (migrations, child tables), typed
                         tables and repositories on wdc-framework-sql (SqlRepositoryBase, one XxxRepositoryImpl per
                         entity with its static QUERY), seed loading, SqlBackend on wdc-framework-persistence;
                         depends only on domain and seed
    worker/              petshop-backend-worker — the service worker of the self-contained distribution: assembles
                         the API (business createApi over MemoryBackend, journal in IndexedDB)
    nest/                petshop-backend-nest — NestJS application on SQL: one controller per subject (the same
                         actions and Resources), session and role guard, per-request context, exception filter,
                         transactions; Dockerfile
    test/                petshop-backend-test — common HTTP suite (router over memory and SQL; Nest)
  frontend/
    presentation/        petshop-frontend-presentation — places, keys, presenters, scopes, domain (.ts only, no view)
    presentation-test/   petshop-frontend-presentation-test — presentation tests, no DOM (Vitest + wdc-cube-test)
    views-solid/         petshop-frontend-views-solid — Solid 2 + Kobalte views and the common startup (source code)
    app-standalone/      petshop-frontend-app-standalone — self-contained: views + API in the service worker
                         (`pnpm dev`, port 5181)
    app-spa/             petshop-frontend-app-spa — regular SPA: views + backend at /api (`pnpm dev:spa`, port 5182);
                         Dockerfile and nginx.conf of the `web` image
scripts/                 docker-prepare.mjs / docker-overrides.mjs (framework libraries in the Docker build)
compose.yaml             db (postgres:19) + api (Nest) + web (nginx)
```

- The **presentation** compiles with `tsc -b` to `lib/` (wdc-cube legacy decorators); the renderer and the tests read
  `lib/`.
- The **views** mirror the presentation tree in `src/modules` (`v-xxx.tsx`, each area with its `registerViews`,
  gathered in `view-catalog.ts`). A scope with no registered view shows up on screen as "Could not open: no view
  registered for …" (`components.noView` in the catalogs).

## License

MIT — see [LICENSE](LICENSE).
