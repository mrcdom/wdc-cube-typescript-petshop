# Project

wdc-cube demonstration pet shop. **Public, MIT** repository.

- Language: everything in the repository is in English — code, identifiers, comments, docs and commit messages.
  On-screen text lives in the message catalogs (`pt-BR`, `en-US`, `it-IT`); seed data keeps its per-language
  columns. Domain terms follow [docs/glossary.md](docs/glossary.md).
- Follow the `cube-architecture` skill (in `.claude/skills/`) for everything that touches places, presenters, scopes
  and views.
- Views: Solid 2 + `@kobalte/core`, our own CSS. The presentation does not know the view (no DOM, no UI imports).
- Before finishing: `pnpm format && pnpm typecheck && pnpm test`. Formatting only through the project's Prettier
  (`.prettierrc.json` at the root); never `npx prettier` without it.

## Organization

- Projects with TypeScript sources live in `sources/<role>/<project>`, with the role in the package name: `shared`
  (backend and frontend), `backend` (server/worker only), `frontend` (browser only). E.g.: `sources/backend/domain` →
  `petshop-backend-domain`. A `frontend` package never depends on a `backend` one (exception:
  `frontend/app-standalone`, which embeds `backend/worker`); `shared` depends on neither.
- `backend/domain` describes and stores data (context, entities, criteria, repositories) and holds the business
  rules and reference data that are not actions (customer situation, campaign audience, opening hours...), one folder
  per subject (`customer/`: criteria, repository and its rules); it knows nothing of HTTP, session, actions or demo
  data. `backend/seed` is the demo data (the deterministic generation and its vocabulary); it depends on the domain,
  never the other way around. `backend/resources` are the server actions (`XxxVerbResource`), the router, validation
  and the API messages; it depends on the domain (and on the seed only for the demo's fake services: CEP lookup,
  drawings), never the other way around.

## Mappings

- A `static QUERY` block (SQL `JsonQueryBuilder`, memory `MemoryQueryBuilder`) is kept out of the formatter: it is
  preceded by `// prettier-ignore`.
- One line per field and per relation, the arguments aligned in columns; derived fields carry a comment above them.
- Shorthands first: `addXxx(name, column)`, `addEnm(name, VALUES, column)` (the values in `column_values.ts`),
  `addJson`, `addValueListField(name, { table, value, kind, where, orderBy })`; relations
  `addBeanField/addBeanListField(name, XxxRepositoryImpl, join, key?)` with the join stating only the correlation
  (`(cq) => cq.child.ID.eq(cq.parent.UNIT_ID)`; memory `{ parent, child }`). A relation given the repository applies
  that repository's conditions (SQL `applyConditions`, memory its criterion mappings) to the criteria the relation
  carries; child mappings (`XxxMapping`) have none. The long forms only for the exceptions (a property of another name,
  a computed value).
- Column getters, conditions and orderings read the request through the query's ambient values (`ctx.ambient`: the
  language, the reference day, the memory database), never through a global.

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

## One unit per file

- Each class, component, entity or action has its own file, named after it. A subject with several units becomes a
  folder (`customer/customer_criteria.ts`, `customer_repository.ts`, `customer_situation.ts`; `v-pet-record/` with
  one file per tab).
- Exception: small types that only make sense together (a type and its helpers; the constants of an enumeration) may
  share a file; an `index.ts` only re-exports.
- CSS lives next to the component it styles (`v-pet-photos.css` beside `v-pet-photos.tsx`); what is theme and common
  (tokens, reset) lives in a base CSS.
- Message catalogs: one file per subject and language (`messages/pets/pt-BR.ts`).
- A file growing beyond ~300 lines is a sign it holds more than one unit: split it by subject.
