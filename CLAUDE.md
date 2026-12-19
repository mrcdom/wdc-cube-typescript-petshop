# Project

wdc-cube demonstration pet shop. **Public, MIT** repository.

- Language: everything in the repository is in English — code, identifiers, comments, docs and commit messages.
  On-screen text lives in the message catalogs (`pt-BR`, `en-US`, `it-IT`); seed data keeps its per-language
  columns. Domain terms follow [docs/glossary.md](docs/glossary.md).
- Follow the `cube-architecture` skill (in `.claude/skills/`) for everything that touches places, presenters, scopes
  and views.
- Views: Solid 2 + `@kobalte/core`, our own CSS. The presentation does not know the view (no DOM, no UI imports).
- Security: the screens' address is sealed per session — the server issues `UserSession.addressKey` at sign-in
  (HMAC of the token under the server secret), the client keeps it in `sessionStorage` next to the token and the root
  installs `createHistoryCodec(key)` before `kickStart`; sign-out removes it. Another key or a tampered envelope opens
  the place in its default state; a plain address still opens.
- Security: uploaded files are served only through addresses the server signs (`files/<id>?exp=…&sig=…`, `FileUrls`
  over the server secret; 403 otherwise). The API responses carry them (`url`, `photoUrl`, `photos`, `attachments`);
  the client never builds a file's address. The generated drawings (`/img/...`) stay public.
- Before finishing: `pnpm format && pnpm typecheck && pnpm test`. Formatting only through the project's Prettier
  (`.prettierrc.json` at the root); never `npx prettier` without it.

## Organization

- Projects with TypeScript sources live in `sources/<role>/<project>`, with the role in the package name: `shared`
  (backend and frontend), `backend` (server/worker only), `frontend` (browser only). E.g.: `sources/backend/domain` →
  `petshop-backend-domain`. A `frontend` package never depends on a `backend` one (exceptions:
  `frontend/app-standalone`, which embeds `backend/worker`, and `frontend/presentation-test`, which runs the API in
  process over `backend/persistence`); `shared` depends on neither.
- `backend/domain` describes and stores data (context, entities, criteria, repositories) and holds the business
  rules and reference data that are not actions (customer situation, campaign audience, opening hours...), one folder
  per subject (`customer/`: criteria, repository and its rules); it knows nothing of HTTP, session, actions or demo
  data. `backend/seed` is the demo data (the deterministic generation and its vocabulary); it depends on the domain,
  never the other way around. `backend/business` is the backend's business layer, structured as actions: the server
  actions' implementations (`XxxVerbImpl extends ApiImpl<XxxVerb>`, the class that actually performs a business
  operation ends in `Impl`), the router,
  validation and the API messages; the name says the role, not the technique. It depends on the domain (and on the
  seed only for the demo's fake services: CEP lookup, drawings), never the other way around.
- `backend/persistence` is the pet shop's persistence mechanisms: today repositories over a relational database
  (PostgreSQL / PGlite through `wdc-persistence-sql`), tomorrow possibly over other technologies (Elasticsearch,
  Cassandra...), each with its framework support library. The name says the purpose, not a technology. The same
  repositories run on the server (a Node pool, `wdc-persistence-node`: the `./node` entry, kept out of the browser
  builds) and in the browser (one PGlite session, `wdc-persistence-pglite`: each request one flow,
  `transactions.exclusive`). There is no in-memory backend.
- `backend/search` is the search side, a read model of SQL: the documents and their mappings (`DocMappingBuilder` of
  `wdc-persistence-elastic`, one folder per subject: `product/`), the indexers (SQL → documents, read through the
  domain's repositories, never the tables) and the search repositories (the domain's read interfaces over the index,
  `ProductSearchRepository` for `PetshopRepo.productList`), behind the domain's `SearchBackend`. Over Orama in memory
  (the main entry) or Elasticsearch (the `./node` entry, kept out of the browser builds). The persistence takes it as
  an option (`PersistenceBackendOptions.search`) and never depends on it; its repositories report the keys they write
  (`SqlRepositoryBase.changed`), indexed after the commit.
- `backend/worker` is the browser host of the self-contained distribution: the persistence backend over PGlite in
  IndexedDB, created from the ready database it builds (`build-image.mjs`), in the service worker or in the page.

## Mappings

- A `static QUERY` block (SQL `JsonQueryBuilder`) is kept out of the formatter: it is preceded by `// prettier-ignore`.
- One line per field and per relation, the arguments aligned in columns; derived fields carry a comment above them.
- Shorthands first: `addXxx(name, column)`, `addEnm(name, VALUES, column)` (the values in `column_values.ts`),
  `addJson`, `addValueListField(name, { table, value, kind, where, orderBy })`; relations
  `addBeanField/addBeanListField(name, XxxRepositoryImpl, join, key?)` with the join stating only the correlation
  (`(cq) => cq.child.ID.eq(cq.parent.UNIT_ID)`). A relation given the repository applies that repository's conditions
  (`applyConditions`) to the criteria the relation carries; child mappings (`XxxMapping`) have none. The long forms
  only for the exceptions (a property of another name, a computed value).
- Column getters, conditions and orderings read the request through the query's ambient values (`ctx.ambient`: the
  language, the reference day), never through a global.

## Reading from a repository

- Each read (`fetch`, `fetchAll`, `fetchOne`, `fetchPage`, `fetchById`, `count`) is one statement preceded by
  `// prettier-ignore` (that statement only).
- The criteria as a chain, one criterion per line (`.unitId().eq(unitId)`), then `.withOrderBy(...)` and
  `.withProjection(...)`; the projection inline in the call, one field per line when it does not fit on one, the values
  aligned in columns.
- No `if` around a criterion: `eq`/`ne`/`gt`/`le`/`in`... with `null`/`undefined` add nothing. Keep the `if` only where
  the meaning differs (`in([])` matches nothing).
- By key: `fetchById(id, projection)`; the first row: `fetchOne(repository, criteria)` (next to `fetchAll`), not
  `const [x] = await r.fetch(c, 0, 1)`.
- A named projection (`xxxProjection()`) only when two or more reads share it; it keeps the same aligned layout, one
  field per line, under `// prettier-ignore`.

## Actions

- An action's parameters are typed fields of its class, each with a decorator saying how it travels and its codec
  (`codecs/`): `@path('id', id)`, `@query('q', text)`, `@body(object)` (the whole JSON body, field `fields`),
  `@part('file', files)` (uploads). The action files are out of the formatter (`.prettierignore`): the fields aligned
  by hand in a column, each one's JSDoc just above it. The response shape is `static reply`
  (`Reply.body('page')`, `Reply.empty()`, `Reply.task('taskId')`); override `decode`/`encode` only for another shape.
- The class passes itself as the second type parameter (`extends RestAction<X.Outcome, X>`), so the caller gives the
  fields in the constructor: `new ProductQuery({ search, unit: 1, size: 50 }).run(session)` (no setters).
- `run(session)` hands the action to its class's listener: the network on the client (nothing changes in the
  frontend); on a server, its implementation, installed first thing at the boot (`installServerApi`, in `createApi`
  and `createPetshopApp`). The implementation (`XxxVerbImpl extends ApiImpl<XxxVerb>`, constructor `super(XxxVerb)`,
  stateless: one for every request) does its work in `execute(action, session)`, reading only `action.<field>` and
  its context from the `ServerSession` (`session.repo`, `session.server`); it answers with `action.outcome(...)`.
- The conversion and the validation of the request live in the codecs (a field that does not decode fails when it is
  read); the JSON body is validated through `received(action.fields)`.
- The worker (`actionRoute`) and Nest receive a request as the client runs an action: a new action of the class,
  filled from the request (`filled(new XxxVerb(), input)`), run with the request's `ServerSession`
  (`action.run(session)`: its listener, the implementation) and its Outcome adapted to REST by the action's `encode`
  (`replyOf(action, outcome)`). The controllers know the actions, not the implementations.
- The server's own code runs other actions as the client does, in the process: `new XxxVerb({ … }).run(session)` with
  its `ServerSession` — no request, no profile check, no codecs again, in the caller's context (its transaction). A
  client session in the server's JavaScript context (the disk build's page API, the tests) still goes over the
  network.
- A list's allowed values and sortable fields live in the contract (`PRODUCT_SORT_FIELDS`, `SALE_STATUSES`...).

## One unit per file

- Each class, component, entity or action has its own file, named after it. A subject with several units becomes a
  folder (`customer/customer_criteria.ts`, `customer_repository.ts`, `customer_situation.ts`; `v-pet-record/` with
  one file per tab).
- Exception: small types that only make sense together (a type and its helpers; the constants of an enumeration) may
  share a file; an `index.ts` only re-exports.
- CSS lives next to the component it styles (`v-pet-photos.css` beside `v-pet-photos.tsx`); what is theme and common
  (tokens, reset) lives in a base CSS.
- Message catalogs: one file per subject and language (`messages/pets/pt-BR.ts`).
- A file growing beyond ~300 lines is a sign it holds more than one unit: split it by subject. A repository's
  criteria → conditions (`XxxConditions`, `sale_conditions.ts`), its aggregates (`XxxAggregates`, over the
  repository's `SqlReading`) and its derived SQL (`product_stock_sql.ts`) go to files of their own; a presenter's
  segment to a child presenter, a collaborator that receives the scope explicitly (`PosSearch`, `ProductListPanel`)
  or a module of pure functions (`product-list-filters.ts`).
- Exception: the seed's vocabulary (`backend/seed`: `catalog/tree.ts`, `names.ts`, `taxonomy.ts`) is data — tables of
  names and categories, not units — and may pass ~300 lines.
