# Plan: two backends (service worker and NestJS + PostgreSQL 19)

The pet shop now has two distributions with the same REST API and the same rules:

- **self-contained** (`app-standalone`): views + API in a service worker, in-memory data with a journal in IndexedDB;
- **client-server** (`app-spa` + `sources/backend/nest`): a regular SPA that talks to a NestJS backend on PostgreSQL 19
  (Docker, via Colima on this machine).

The business rules exist only once (`core`), on top of repository interfaces. Each backend implements the repositories
with a library of the framework ported from Java (`wdc-persistence-*`, in `wdc-cube-typescript/libs`, branch
`persistence-port`).

> **Self-contained on PGlite (current):** the in-memory backend (`sources/backend/memory`, `wdc-persistence-memory`)
> was removed. The self-contained distribution runs the server's SQL repositories (`sources/backend/persistence`) over
> PGlite in the browser, with the `wdc-persistence-pglite` transactions: in the service worker (served) or in the page
> (from the disk), from a ready database the build makes (migrated and seeded, copied into IndexedDB at the first
> opening). Where the text below speaks of memory, the journal or the IndexedDB journal, it tells the history; the
> README describes how it works now.

> **Data layer (superseded):** the generic repositories described below (`SqlRepository`, the in-memory one,
> `localize`/`delocalize`, the field lists with their criteria) were replaced by one repository per entity in the
> framework pattern and removed; see [plan-repositories.md](plan-repositories.md).

> **Folders and packages (reorganization):** the projects are in `sources/{shared,backend,frontend}`. The old `core`
> (`petshop-core`) was split into `sources/backend/domain` (`petshop-backend-domain`: data, criteria, repositories,
> seed) and `sources/backend/business` (`petshop-backend-business`: Resources, router, session, i18n); `data-memory`
> is `sources/backend/memory`, without the service worker, which went to `sources/backend/worker`; `data-sql` is
> `sources/backend/persistence`; `backend-nest` is `sources/backend/nest`; `api-test` is `sources/backend/test`. Later the
> seed left the domain: the business rules and reference data it held (customer situation, campaign audience, service
> categories, opening hours, sale and cash totals, tag labels, user avatar) went to the domain (each one
> now in its subject's folder, e.g. `sources/backend/domain/src/customer/customer_situation.ts`), and the demo data generation became `sources/backend/seed` (`petshop-backend-seed`, depends on the domain; memory,
> SQL, the resources' fake services and the tests depend on it). The text below keeps the names of the time where it
> tells the history.

> **Names in English:** the routes, collections, tables and codes quoted below (`/tutores`, `atendimentos`,
> `'cancelado'`, `GET /api/saude`…) are the Portuguese ones of the time; they have since been renamed to English
> (`/customers`, `visits`, `'cancelled'`, `GET /api/health`…) — see [glossary.md](glossary.md).

## Packages

| Package                                                    | Contents                                                                                                                                                                                                                                                                                                        | Depends on                           |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `api` (`petshop-shared-api`)                               | the action-based REST API (replaced `contract`; see `docs/plan-action-api.md`)                                                                                                                                                                                                                                  | —                                    |
| `presentation`, `views-solid`, `app-standalone`, `app-spa` | as today                                                                                                                                                                                                                                                                                                        | api                                  |
| `core` (`petshop-core`)                                    | persistent entities, `XxxCriteria` and `XxxRepository` per entity; services (the rules of today's resources, asynchronous, in a transaction); input validation; API messages (en/pt/it); seed generation; the Resources (one per action of `petshop-shared-api`) and the `Request → Response` router            | api, wdc-persistence-domain          |
| `sources/backend/memory`                                   | repositories on `wdc-persistence-memory`, journal (IndexedDB and memory), the service worker                                                                                                                                                                                                                    | core, wdc-persistence-memory         |
| `sources/backend/persistence`                              | SQL schema (migrations), typed tables, repositories on `wdc-persistence-sql`, seed loading                                                                                                                                                                                                                      | core, wdc-persistence-sql            |
| `sources/backend/nest`                                     | NestJS application: per-area controllers that call the `core` services, session and role guard, language (`Accept-Language`), exception filter → `{ code, message }`; transactions through `wdc-persistence-node` (`pg`); `Dockerfile` and `compose.yaml` (postgres:19 + backend + nginx serving the `app-spa`) | core, data-sql, wdc-persistence-node |

The `sources/shared/api/` of that time (the in-memory server) ceased to exist: what was a rule went to `core`, the
in-memory storage to `sources/backend/memory`. Today `sources/shared/api/` is a different package, `petshop-shared-api`
(the actions).

## Decisions

- **Same API on both sides, proven by tests:** today's HTTP tests (`api/test`) become a common suite that runs against
  the `core` router with `sources/backend/memory` and against `sources/backend/nest` (PGlite in CI; PostgreSQL 19
  with `PETSHOP_PG_URL`).
- **Translatable texts:** columns per language (`name`, `name_pt`, `name_it`). The request language is part of the
  execution context (in Nest, `AsyncLocalStorage`; in the worker, one request at a time). On reading, the mapping's
  field is the expression `COALESCE(name_pt, name)` (SQL) or the equivalent function (memory); on writing, the
  repository writes the language's column, with the same rules as today (`store/localized.ts`).
- **Text ordering:** text columns with `COLLATE "C"`, like the memory; "by name" orderings shown on screen use the
  language's comparison in the service when the volume is small (as today).
- **Seed:** the same deterministic generation for both; PostgreSQL loads it on first start (or via
  `pnpm --filter backend-nest seed`), the memory when it opens.
- **Transactions:** every request that writes runs in `required`; in the worker, inside the memory's `exclusive()`.
- **Files (photos, attachments):** worker in IndexedDB (as today); Nest in a `bytea` table (simple, fits the demo).

## Phases

1. ✅ `core` + `sources/backend/memory` with the worker: the self-contained distribution works the same again, now on
   top of the framework (today's HTTP suite passes without changing results).
2. ✅ `sources/backend/persistence` (schema, repositories) + HTTP suite on PGlite.
3. ✅ `sources/backend/nest` + Docker compose + `app-spa`; HTTP suite against Nest on PostgreSQL 19; browser test. The
   typed services and per-area controllers came with the action-based API (`docs/plan-action-api.md`): one controller
   per subject, and the generic adapter went away.
4. Documentation (README, `docs/survey.md`).

## Status of phase 1 (base ready)

```
core/          (today sources/backend/domain + sources/backend/business) — neutral router (route.ts, router.ts, server.ts), http/query/validate, API i18n,
               util, images, seed (deterministic seed), resources (the routes)
  src/         context.ts (RepoContext: language, today/now, user), criteria.ts (21 XxxCriteria),
               repositories.ts (21 XxxRepository + common rules), petshop-repo.ts (PetshopRepo, FileStore,
               PetshopBackend, DemoControl), schema.ts (stored rows, with translation columns), localized.ts
sources/backend/memory/   petshop-backend-memory (worker.ts and idb-journal.ts today in sources/backend/worker) — tables.ts (MemoryTables + per-language criteria mapping),
               repository.ts (generic MemoryRepository), backend.ts (MemoryBackend: seed + journal, onCommit,
               exclusive; createMemoryApi), journal.ts / idb-journal.ts, worker.ts
sources/backend/test/      petshop-backend-test — the common HTTP suite (core router + data-memory) and the base tests
```

Decisions made in the base:

- **Keys:** `number` (table sequence; `create` gives the next id), `string` for species, and for stock the key
  `StockLevelKey { productId, unitId }` — in memory the table stores by the numeric key `stockKey(...)` (the journal's
  one, compatible); in SQL it will be a composite primary key.
- **`list(criteria)` without a cap:** internal reading by the services (stock, sales, reports). `fetch` follows the
  `RowCap` (without `limit`, more than 1000 rows is an `InvalidRequestException`). Listings to the client remain
  paginated.
- **Projection:** the whole entity (the demo does not trim fields); `update` writes the whole entity, `save` inserts or
  replaces and returns the entity as the context sees it.
- **Order:** without `orderBy`, the table's (insertion order), same as the previous `all()` — results do not change.
- **Transaction per request:** in the core's `Server.dispatch`, every route that is not a GET runs in
  `repo.transactions.required(...)`. An error midway (including a validation `HttpError`) undoes what the request
  wrote (before, it stayed written); the commit writes to the journal (`onCommit`) before the response goes out. The
  simulated latency happens outside the serving turn; in the worker, serving runs in `exclusive()`.
- **Language:** `RepoContext.locale` comes from `Accept-Language`; the repositories deliver and write in the language
  (the core's `localize`/`delocalize`). Criteria on translatable text compare in the language (the memory queries are
  built per language). `data.withLocale('pt-BR')` gives the same data in another language (content generated in a
  fixed language).

## How to migrate an area

Migrated areas: `session`, `units`, `demo`, `files`. Remaining: `customers`, `schedule`, `catalog`, `sales`, `reports`,
`campaigns` (each in `sources/backend/business/src/resources/<area>.ts`). **All have already migrated** (the `ctx.db`
adapter was removed); the walkthrough stays as a reference for new areas. Step by step for an area:

1. **Replace `ctx.db` with `ctx.repo` in the area's file.** Each collection has its repository
   (`especies` → `species`, `racas` → `breeds`, `tutores` → `customers`, `vacinas` → `vaccines`,
   `prontuario` → `medicalNotes`, `servicos` → `services`, `atendimentos` → `visits`, `categorias` → `categories`,
   `fornecedores` → `suppliers`, `produtos` → `products`, `estoque` → `stock`, `movimentos` → `stockMovements`,
   `pedidos` → `purchaseOrders`, `vendas` → `sales`, `caixas` → `cashRegisters`, `campanhas` → `campaigns`,
   `arquivos` → `fileRecords`, `unidades` → `units`, `usuarios` → `users`, `senhas` → `passwords`). Everything is
   asynchronous: `run` becomes `async run` and the helper functions return `Promise`.

   | Before (`ctx.db`)                             | After (`ctx.repo`)                                                                              |
   | --------------------------------------------- | ----------------------------------------------------------------------------------------------- |
   | `c('x').get(id)` (`undefined`)                | `await x.fetchById(id)` (`null`)                                                                |
   | `c('x').all()`                                | `await x.list(new XCriteria())`                                                                 |
   | `c('x').by('field', v)` / `all().filter(...)` | `await x.list(new XCriteria().field().eq(v))` (filter in memory what the criteria do not cover) |
   | `c('x').all().find(...)` by natural key       | `(await x.fetch(criteria, 0, 1))[0]`                                                            |
   | `c('x').all().some(...)`                      | `(await x.count(criteria)) > 0`                                                                 |
   | `insert('x', fields)`                         | `await x.create(fields)`                                                                        |
   | `put('x', record)` / `patch(...)`             | `await x.save({ ...record, ...fields })`                                                        |
   | `remove('x', id)`                             | `await x.delete(new XCriteria().xId().eq(id))`                                                  |
   | `ctx.server.now()` / `today()`                | `ctx.repo.context.now()` / `today()`                                                            |
   | legacy `unitOf` / `assertUnit`                | `await unitOf(ctx)` / `await assertUnit(ctx, id)`                                               |
   | `ctx.server.journal.putBlob/getBlob`          | `ctx.repo.files.put/get`                                                                        |

2. **Missing criterion:** add the method in `sources/backend/domain/src/criteria.ts` (in the entity's class) and
   the mapping in `sources/backend/memory/src/tables.ts` (`addCriterion(name, column)`; translatable text with
   `t('field')`; list with `anyItem`). A criterion that is set but has no mapping is refused (error), never ignored.
3. **Common helpers: use `resources/shared-data.ts`** (`customerRow`, `petRow`, `visitRow`, `saleRow`, `productRow`,
   `categoryPath`, `userName`, `lastActivity`, `memo`...): they take `ctx.repo` and return `Promise`
   (`await customerRow(ctx.repo, c, today)`). `memo(repo, key, [repo.visits, ...], async () => ...)` caches by version
   only if all the given repositories offer `version()` (the memory does; SQL does not, and then it always
   recomputes); list in `deps` every collection the computation reads. `memo` stores the promise: simultaneous calls
   (`Promise.all` of rows) share the same computation.
4. **No `throw` after writing expecting the write to stay:** the request runs in a transaction and the error undoes
   it. Validating before writing is still the norm.
5. **Run** `pnpm typecheck && pnpm test`. The HTTP suite (`sources/backend/test`) is the proof: the responses do not
   change.

Example (from `units.ts`, `DELETE /usuarios/:id`):

```ts
// before
run(ctx) {
  const user = getUser(ctx);
  if (user.id === ctx.user.id) throw conflict('units.deleteSelf');
  const now = absMinutes(ctx.server.now());
  const future = ctx.db.c('atendimentos').by('professionalId', user.id).some((v) => v.status !== 'cancelado' && absMinutes(v.start) > now);
  if (future) throw conflict('units.userHasVisits');
  ctx.db.remove('usuarios', user.id);
  ctx.db.remove('senhas', user.id);
  return undefined;
},

// after
async run(ctx) {
  const user = await getUser(ctx);
  if (user.id === ctx.user.id) throw conflict('units.deleteSelf');
  const now = absMinutes(ctx.repo.context.now());
  const visits = await ctx.repo.visits.list(new VisitCriteria().professionalId().eq(user.id).status().ne('cancelado'));
  if (visits.some((v) => absMinutes(v.start) > now)) throw conflict('units.userHasVisits');
  await ctx.repo.users.delete(new UserCriteria().userId().eq(user.id));
  await ctx.repo.passwords.delete(new PasswordCriteria().userId().eq(user.id));
  return undefined;
},
```

And `POST /usuarios`: `ctx.db.c('usuarios').all().some((u) => u.login === login)` became
`(await ctx.repo.users.count(new UserCriteria().login().eq(login))) > 0`, and `ctx.db.insert('usuarios', {...})` became
`await ctx.repo.users.create({...})`.

## Status of phase 2 (data-sql)

`sources/backend/persistence/` (petshop-backend-persistence): `migrations.ts` (schema in versioned migrations, `migrate(executor)`),
`tables.ts` (wdc-persistence-sql typed tables, field ↔ column mapping and criteria), `repository.ts` (`SqlRepository`,
the same behavior as the in-memory repository), `backend/persistence_backend.ts` (`PersistenceBackend`: transactions from
`TransactionServiceImpl`, executor from `TransactionAwareConnectionProvider` with `DataGuard`, seed loading, demo,
`bytea` files).

- **jsonb × child tables:** nested lists and objects (sale items and payments, events, cash movements, weights,
  phones, contacts, relations...) were kept in `jsonb`. Superseded by [plan-repositories.md](plan-repositories.md)
  §6: the lists of the records are child tables now; only the values nothing filters on stay in `jsonb`.
- **Order:** `ORDER BY` the key; for species (textual key), the `pos` column (identity = insertion order).
- **Demo changes:** `demo_change`, through statement triggers (transition tables), silenced during loading.
- **Loading:** one `INSERT ... SELECT FROM unnest($1::bigint[], $2::text[], ...)` per batch of 4000 rows (it was a
  `jsonb_to_recordset($1)`, 4% to 8% slower): ~2.0 s on PostgreSQL 19, ~2.8 s on PGlite, with the child tables
  (plan-repositories).
- **Suite:** `sources/backend/test/test/common` runs on memory, PGlite and (with `PETSHOP_PG_URL`) PostgreSQL;
  `test/memory` and `test/sql` are each one's own tests. Each test database is a copy of a seeded template.
- **PGlite is a single session:** no core flow uses `requiresNew`; startup (migration + loading) runs in a `required`.

Adjustments to the core (assumptions only the memory sustained):

- `memo` without `version()` caches the computation during the request (before, it recomputed on every call:
  `customerRow` for 2400 customers reread visits and sales 2400 times).
- `productRows` reads categories, suppliers and stock once (`productRowsOf`), instead of several reads per product.
- The dashboard no longer uses the sentinel `'...T23:59\u0000'` (PostgreSQL rejects the null character): "after today"
  is `start >= tomorrow`.

## Status of phase 3 (backend-nest + Docker)

```
sources/backend/nest/  petshop-backend-nest
  src/create-app.ts                 createPetshopApp({ pool, ... }): PersistenceBackend + core Server + AppModule
  src/main.ts / seed.ts             startup (pg.Pool from DATABASE_URL, waits for the database, migrates/seeds) / seed again
  src/app.module.ts                 global providers, middleware, guard, interceptors and filter; areas in order
  src/request-context.ts            AsyncLocalStorage: language, clock, user → RepoContext → PetshopRepo
  src/request-context.middleware.ts opens the context and reads the body (Nest's parser is turned off)
  src/session.guard.ts              token `Bearer demo.<id>.<x>`, profiles (the action's in `@Action`, or `@Public`/`@Profiles`)
  src/interceptors.ts               Outcome's Response → Express; simulated latency/failure; `required` transaction
  src/http-error.filter.ts          `{ code, message }` with the neutral router's statuses
  src/actions.ts                    @Action, @CurrentSession, @Deps, @Input; execute fills the action's fields (no pipes)
  src/session/, src/units/          typed controllers (@Get/@Post/@Put/@Delete, @Param, @Body, @Headers)
  src/health.controller.ts          GET /api/saude (compose healthcheck)
  src/<subject>/                    one controller per subject (@Action, @CurrentSession, @Deps → core Resource)
  src/fallback.controller.ts        404/405 with the neutral router's messages
  build.mjs                         esbuild: dist/main.js with everything inside (the image has no node_modules)
  Dockerfile
sources/frontend/app-spa/Dockerfile, nginx.conf      `web` image
compose.yaml                        db (postgres:19, volume, healthcheck) → api (healthy) → web (:8080)
scripts/docker-*.mjs                framework libraries through vendor/ in the image build
```

Decisions:

- **Core × Nest boundary (history; resolved by the action-based API, `docs/plan-action-api.md`: each route is an
  action with a Resource in the core and a method in a Nest controller; the generic adapter went away).** In phase 3,
  extracting the services of every area at once would mean rewriting the core's ~100 routes (≈3 thousand lines) in a
  phase that is about infrastructure. It ended up like this:
  - `sources/backend/business/src/services/` — functions `(caller: Caller, id: number, body: Body) → Promise<ContractType>`
    with the validation and the rules; `Caller = { repo, user }` (the neutral router's `Ctx` also works). Done:
    **session** (`sessionService`) and **units/users** (`unitService`, with the profiles in `UNIT_PROFILES`). The
    neutral router of these areas became transport only (`resources/session.ts`, `resources/units.ts`), and Nest has
    its own controllers that call the same functions.
  - The other areas (customers, schedule, catalog, sales, campaigns, reports, files, demo) go through
    `CoreRoutesController` (`@All('*path')`, registered last), which finds the route in the core's table and runs
    `run(ctx)` with a `Ctx` built from the request. It is not a shell: the request goes through the same Nest pipeline
    (per-request context, guard with the core route's profiles, simulation, transaction, filter). What it lacks is
    Nest "seeing" each route (decorators, OpenAPI documentation, per-parameter pipes).
  - **To finish, per area:** move the functions from `resources/<area>.ts` to `services/<area>.ts` with a typed
    signature (no `Ctx`: numeric ids, body as `Body`, queries as a filter object read by a transport function common
    to the worker and Nest), leave the core route as transport, create `src/<area>/` in Nest with the controllers.
    Routes that return a `Response` (files, SVG, CSV, the tasks' 202) need a neutral result type
    (`{ status, type, body }`) or `@Res()` in the controller. The slow tasks (`Server.tasks`) and the demo
    (`backend.demo`) can become Nest providers. When all have migrated, the generic adapter goes away.
- **Per-request context:** `AsyncLocalStorage` with the language (`Accept-Language`), the clock (from the core's
  `Server`: the tests pin today/now) and the user; the data is opened in it (`backend.open(RepoContext)`) and reopened
  with the user when the guard authenticates.
- **Body:** Nest's parser is turned off; the middleware reads the whole body and tries JSON without looking at the
  `Content-Type` (the neutral router's rule). Only those that require an object reject malformed JSON.
- **Transaction:** an interceptor; every request that is not a GET runs in `repo.transactions.required` (the
  framework's `TransactionServiceImpl`). The core's `Response` is only written to Express after the commit.
- **Demo simulation** turned off by default on the server (`SERVER_DEMO_CONFIG`, only on the first load; the
  configuration stored in the database prevails).
- **Bundling:** the core and the data are published with extensionless relative imports ("Bundler" resolution), which
  Node does not follow. tsc generates `lib/` (types; the API suite reads it) and esbuild generates `dist/main.js` with
  everything inside, including Nest and pg (3.6 MB): the final image is `node:24-alpine` + `dist/`.
- **Framework libraries in Docker:** `vendor/` via `pnpm pack` + `overrides` only in the image (see the README).
- **Classic builder:** the Colima Docker on this machine has no buildx; the Dockerfiles use no BuildKit features
  (mount cache).
- **Proof:** `sources/backend/test` runs `test/common` against the in-process Nest (free port, `fetch`) on PGlite
  (always) and PostgreSQL 19 (`PETSHOP_PG_URL`).

One-by-one reads (pointed out in phase 2), measured on Nest + PostgreSQL 19 and solved with batch versions of the rows
(`customerRows`, `petRows`, `saleRows`, and `/estoque` reading products, categories and suppliers once):

| Route                               | Before | After                        |
| ----------------------------------- | ------ | ---------------------------- |
| `GET /tutores` (2400)               | 1.3 s  | 0.2 s                        |
| `GET /pets` (3600)                  | 5.1 s  | 0.03 s                       |
| `GET /vendas`, `/vendas/exportacao` | 16 s   | 0.1 s                        |
| `GET /estoque` (5000)               | 5.1 s  | 0.03 s                       |
| `GET /produtos`                     | 0.04 s | (already batched in phase 2) |

The other GET routes stayed below 0.1 s. Solved later:

- **Concurrent queries on the same connection.** pg warned (`DeprecationWarning`: "client.query() when the client is
  already executing a query", refused in pg 9) because of `Promise.all` of core reads inside transactions (login,
  customer rows, reports...): all use the transaction's connection, which runs only one query at a time. The
  `PersistenceBackend` executor now queues the queries of each connection (`sources/backend/persistence/src/serial-executor.ts`): the
  core stays neutral (outside a transaction the parallelism through the pool is real), and the time does not change
  (the connection was already sequential; pg queued by itself). The natural place would be the `PgConnection` of
  `wdc-persistence-node`. The suite on PostgreSQL fails if pg receives a query with another in the queue
  (`sources/backend/test/test/support/backends.ts`).
- **Customer situation in the query.** `CustomerCriteria.situation()` (on the day of `on(day)`) and the `orderBy`
  order (`situation`, `balance`, `createdAt`, `id`, with the id as tiebreaker): SQL translates it into an expression
  (balance, registration and the latest activities in index-backed subqueries, `customer-situation.ts`); the memory
  computes it with the latest activity cached by the tables' version. `GET /tutores` asks the repository for just the
  page when there is no search and the order is one of these; otherwise it filters in the repository and sorts in the
  service (text in Portuguese order). Seed loading runs `ANALYZE` (without statistics, the per-row subqueries did not
  use the indexes).

| Route (Nest + PostgreSQL 19)                  | Before | After |
| --------------------------------------------- | ------ | ----- |
| `GET /tutores` (name)                         | 246 ms | 10 ms |
| `GET /tutores?situacao=devedor`               | 266 ms | 23 ms |
| `GET /tutores?situacao=inativo&sort=name:asc` | 240 ms | 21 ms |
| `GET /tutores?sort=situation:asc`             | 226 ms | 24 ms |
| `GET /tutores?q=silva`                        | 226 ms | 9 ms  |

The others (`/vendas`, `/pets`, `/estoque`, `/produtos`, `/painel`, reports) stayed the same with the queue.
