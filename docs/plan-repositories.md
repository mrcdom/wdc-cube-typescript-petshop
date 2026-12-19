# Plan: repositories following the WDC framework pattern

> **Update:** the in-memory backend (`sources/backend/memory`, `wdc-persistence-memory`) was removed; the SQL
> repositories run on the server and, over PGlite, in the browser. What this plan says about memory tells the history.

The data layer is rewritten to follow the pattern of the WDC framework (Java reference:
`wdc-cube-java/fontes/br.com.wdc.store/br.com.wdc.store.{domain,persistence}`; TypeScript port:
`wdc-cube-typescript/libs/persistence-{domain,sql,memory,node}`). Today the data layer uses one generic
repository per backend, driven by field lists; entities are the flat API types; nested lists are stored as `jsonb`.

## Decisions (approved by the owner)

1. **Domain beans.** `backend/domain` gets its own entity classes with declared relations — foreign keys as nested
   beans (`Pet.customer: Customer`, `Visit.pet: Pet`) and collections as lists (`Customer.pets: Pet[]`,
   `Sale.items: SaleItem[]`). The API contract types (`CustomerRow`, `SaleSummary`...) stay in `shared/api` as DTOs;
   resources convert bean → DTO.
2. **Framework repository interface only.** Each `XxxRepository extends Repository<Xxx, XxxCriteria, K>` from
   `wdc-persistence-domain`: `count`, `fetch(criteria, offset, limit)`, `fetchPage`, `fetchById(id, projection)`,
   `newProjection()`, `insert`, `update(newBean, oldBean, projection)`, `insertOrUpdate`, `delete(criteria)`. The
   criteria carry the projection (`withProjection`), as in Java. Our `list`/`save`/`create` go away; reading beyond
   `RowCap` is done by paging, or by a specific, documented repository method when a report needs it.
3. **One implementation per entity, per backend:** `XxxRepositoryImpl` in `backend/persistence` (extends `SqlRepositoryBase`,
   static `QUERY` built with `JsonQueryBuilder`) and in `backend/memory` (extends `MemoryRepositoryBase`, static
   `QUERY` built with `MemoryQueryBuilder`). The mapping reads top to bottom: fields (`addI64`, `addStr`...), then
   `lazy(qb => ...)` with the relations (`addBeanField` for FKs with `RelationKey`, `addBeanListField` for
   collections, each with its join condition and the child repository's conditions).
4. **Conditions in a dedicated section of each repository** (`static applyConditions(cq)` / a private
   `ApplyConditions` class translating the criteria with `CriterionTranslator`), reused by other repositories when
   their mapping filters a collection of this entity.
5. **Writes with projection:** `insert` writes the non-empty fields; `update(new, old, projection)` writes the
   projected fields that changed (`Repository.changed`); cascade where the entity owns the child rows (sale items and
   payments, visit events, cash movements, pet weights, customer phones, category relations, supplier contacts,
   purchase order items), with delete-and-insert
   or diff of children, inside the request's transaction.
6. **Child tables instead of `jsonb`:** sale items, sale payments, visit services, visit events, cash movements,
   customer phones, pet weights, pet photos, category attributes and relations, campaign recipients, user units,
   supplier contacts, purchase order items.
7. **Translated columns** stay (`name`, `name_pt`, `name_it`): in SQL the field's column getter is the expression
   `COALESCE(name_<lang>, name)` for the request's language; on write, the language's column (rules of
   `localized.ts`).
8. **Same in both backends**, proven by the HTTP suite (memory, PGlite, Nest + PGlite, PostgreSQL 19) and by a
   repository conformance suite per entity run on memory and SQL.

## Phases

1. **Base and reference** (one agent): domain beans and the framework interfaces for all entities; `SqlRepositoryBase`
   / `MemoryRepositoryBase`; the new schema with child tables (seed version bump); seed loading through the
   repositories' `insert`; the **customer/pet** subject end to end (`CustomerRepositoryImpl`, `PetRepositoryImpl`,
   `UnitRepositoryImpl`, breeds/species, vaccines, medical notes, files) in both backends, with their resources
   converted to projections; a section "How to convert a subject" in this file.
2. **The other subjects in parallel**, following the recipe: schedule (services, visits), catalog (categories,
   products), stock (levels, movements), suppliers (suppliers, purchase orders), sales and cash, campaigns, users,
   reports (which read through projections).
3. **Cleanup:** the generic `SqlRepository`/`MemoryRepository`, field lists, `stored-row`, `shared-data` helpers that
   became projections, `localized.ts` pieces that moved into the mappings; the reports' sums as repository aggregates.

All three phases are done (see "Phase 3: done", the final structure and the consolidated framework gaps).

## Phase 1: done

The base and the reference subject are in place; the HTTP suite passes unchanged on memory, PGlite, Nest + PGlite,
PostgreSQL 19 and Nest + PostgreSQL 19, plus a repository conformance suite (`sources/backend/test/test/repositories`)
on memory, PGlite and PostgreSQL.

- **Domain (all entities):** the beans with their relations (`customer/customer.ts`, `customer/customer_phone.ts`...,
  re-exported by `beans.ts`); every `XxxCriteria extends PetshopCriteria<Xxx>` (criterion fields, `projection` /
  `withProjection`, `orderBy`, `anyOf`); every `XxxRepository extends Repository<Xxx, XxxCriteria, K>` with its
  namesake defaults object (`newProjection`, `fetchById`: the Java interface's default methods). `fetchByKey` and
  `fetchAll` (`repository_defaults.ts`). `CHILD_LISTS` (`child_lists.ts`) declares the child tables.
- **Bases:** `SqlRepositoryBase` (`sources/backend/persistence/src/base`) and `MemoryRepositoryBase`
  (`sources/backend/memory/src/base`): the request's executor/tables and context, running a statement in the request's
  scope (`QueryScope` / `MemoryScope`: the language and the reference day the static mappings read), the slice of a
  fetch over the key (`slice`), `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom`, the date and JSON column
  helpers (`isoDate`, `isoMinute`, `jsonText`, `json`), the translatable columns (`translated`, `languageColumn`,
  `setTranslated`) and the cascade over owned child tables (`insertChildren`, `replaceChildren`,
  `deleteChildrenWhere` / `deleteChildren`), plus `fetchPage` and `insertOrUpdate`.
- **Schema:** the child tables of §6 (`customer_phones`, `pet_weights`, `pet_photos`, `user_units`, `visit_services`,
  `visit_events`, `category_attributes`, `category_relations`, `sale_items`, `sale_payments`, `cash_movements`,
  `campaign_recipients`), keyed by the parent and the position (`pos`, from 1), `COLLATE "C"` on text, translation
  columns on translatable items (`note`, `note_pt`, `note_it`); the same tables in memory (`MemoryDb.children`, key
  `<parent>/<pos>`). A child row's change counts as its parent's (the `demo_change` triggers, the journal size).
  `SEED_VERSION` 5. A database with the old schema stops the API at startup with the instruction to recreate it.
- **Seed loading:** the documented bulk path (`sql/src/load-seed.ts`, `memory/src/backend.ts#loadSeed`): the seed
  goes straight to the tables, the lists split into the child tables. Through the repositories' `insert` it would be
  one statement per record and per item (see the measurements).
- **Converted (both backends):** `UnitRepositoryImpl`, `SpeciesRepositoryImpl`, `BreedRepositoryImpl`,
  `CustomerRepositoryImpl` (+ `CustomerPhoneMapping`), `PetRepositoryImpl` (+ `PetWeightMapping`,
  `PetPhotoMapping`), `VaccineRepositoryImpl`, `MedicalNoteRepositoryImpl`, `FileRecordRepositoryImpl`, and the read
  mapping of the users (`UserMapping`, for `MedicalNote.vet` and `FileRecord.user`). The customers and pets resources
  fetch with projections and convert bean → DTO (`shared-data/customer_rows.ts`, `pet_rows.ts`, `unit_rows.ts`,
  `pets/medical_note_mapping.ts`); the other subjects' reads of these entities were moved to the new interface.

### The temporary bridge

The subjects not converted yet keep the generic repository, over the **new** schema: `SqlRepository`
(`sql/src/repository.ts`, the layouts of `sql/src/collections`, now with `children`: the lists read by a correlated
`jsonb_agg` over the child table, written by delete-and-insert) and `MemoryRepository` (`memory/src/repository.ts`
over `AssembledSource`, the records with their lists gathered back from the child tables, cached by the tables'
versions). `PetshopRepo` types them as before (`SequencedRepository<ApiType, XxxCriteria>`), under the comment
`// TEMPORARY: subject not converted yet`; so do `PersistenceBackend.open`, `MemoryBackend.open`, the memory `MAPPINGS`
(`BridgedName`) and the bridge's files. Converting a subject removes it from those places.

### Measurements (MacBook, PostgreSQL 19 in Colima, Nest built, pt-BR, median of 10)

| Route                          | Before (jsonb, generic) | After (projections) |
| ------------------------------ | ----------------------: | ------------------: |
| `/customers`                   |                 10.1 ms |              9.1 ms |
| `/customers?sort=balance:desc` |                  4.7 ms |              3.0 ms |
| `/customers?q=silva`           |                  9.0 ms |              9.1 ms |
| `/customers?situation=debtor`  |                 26.5 ms |             26.4 ms |
| `/customers/1`                 |                203.2 ms |              1.9 ms |
| `/pets`                        |                 26.1 ms |             18.0 ms |
| `/pets?q=rex`                  |                 32.8 ms |             27.5 ms |
| `/pets/1`                      |                  2.2 ms |              1.6 ms |
| `/customers/1/pets`            |                  2.4 ms |              2.2 ms |

- Seed load on PostgreSQL (`demo_meta.seed_ms`): 1.73 s → 2.04 s (≈240 thousand more rows, in the child tables). In
  memory (the worker's start): ≈0.36 s → ≈0.54 s.
- The customers and pets of the seed through the repositories' `insert` (19 302 rows with their phones and weighings):
  4.8 s on PostgreSQL, ≈0.25 ms a row; the whole seed (≈350 thousand rows) would take more than a minute, hence the
  bulk path.
- What it took to not get slower: the fetch is cut over the key (`SqlRepositoryBase.slice`: with the plain `LIMIT` /
  `OFFSET`, PostgreSQL builds the JSON of every row it skips or sorts: the page of 1000 pets at offset 2600 took 38 ms,
  12 ms cut over the key); the rows' JSON is parsed with the native `JSON.parse` (`SqlRepositoryBase.fetchBeans`); the
  list searches read only what they filter and sort by (the pets with the keys of their relations, the names read
  apart; the customers' phones only for a numeric word) and the page's rows come in one more query.

### Missing in the framework (worked around in the pet shop)

- **The root query's slice** (`JsonQuery.select` + `LIMIT`/`OFFSET`) projects the rows it skips; the child
  collections are already cut before projecting (`selectOrdered`). Worked around by `SqlRepositoryBase.slice`.
- **`parseJsonText` is slow** (about twice `JSON.parse`, four times in the Nest bundle with `keepNames`, which wraps
  the parser's closures created on every call). Worked around by `JSON.parse` + `JsonNumber` in `fetchBeans` (fine
  without `addDec`).
- **No JSON field kind** in `JsonQueryBuilder` (memory has the generic `addField`): the `jsonb` values (unit hours,
  medical note attachments) are mapped as text (`jsonText`) and parsed by the setter (`json`).
- **No ambient context for a static mapping**: a column getter receives only the table, so the request's language
  and reference day reach `QUERY` through `QueryScope` / `MemoryScope` (synchronous scopes); `setExecutor` is not used
  (the repositories run the rendered statement on their own executor), and `MemoryQueryBuilder.setTable` gets a source
  that looks the table up in the scope's database (`MemoryScope.source`).
- **No multi-row insert**: the cascades insert child rows one by one (the seed uses its own bulk statement).
- **`RelationKey` with a null foreign key** builds the child bean without its key (`{}`): resources test
  `relation?.id != null`, and writes send `{}` to clear a reference.

## Phase 2: schedule (done)

- **Converted (both backends):** `ServiceRepositoryImpl` (translatable name, the prices as a JSON value; `delete`
  refuses a service some visit uses) and `VisitRepositoryImpl` (+ `VisitServiceMapping`, `VisitEventMapping`):
  relations `unit`, `pet`, `professional` (`UserMapping`), `services[].service`, `events[].user`, and back from the
  child rows (`visit`). A visit's service lines filter by a `ServiceCriteria` on the collection (the line whose service
  matches). Ordering `VisitOrderBy.BY_START` (start, professional, key).
- **Cascade:** the services rewritten when projected and changed; the events compared by position (the changed ones
  updated with the note in the request's language column, the new ones inserted, the missing ones deleted), so the
  other languages of the timeline are kept. `VisitEvent.noteTexts` (write-only) writes a note generated by the API in
  the three columns (the rescheduling note).
- **Resources:** `shared-data/service_rows.ts`, `visit_rows.ts` (`visitRowProjection()`: the schedule's row in one
  query); the reads of the other subjects moved (customer history, pet/customer/user delete guards, dashboard,
  reports, sale items).
- Nest + PGlite (MacBook, median of 10): `/visits?unit=1` 71.3 → 4.5 ms; a week 540 → 13.5 ms; a month 703 → 40.6 ms;
  `/visits/free-slots` 117 → 65 ms; `/customers/1/history` 6.5 → 4.0 ms; `/reports/visits-by-weekday` 329 → 111 ms;
  `/services` 1.1 → 1.1 ms; `/visits/1` 1.4 → 1.8 ms.
- **Missing in the framework:** a bean field's join gets no criteria (only collections carry one), so filtering a
  child list by the related entity's criteria is a hand-made `EXISTS` with an alias of its own (memory: a criterion
  condition that looks the row up); no positional diff of an owned list (only delete-and-insert, which would rewrite
  the translation columns); a relation projected beyond its key loses the foreign key when the related row is missing.

## How to convert a subject

The recipe followed by phase 1; the customers are the example. Work subject by subject (all the entities of the
subject, both backends, the subject's resources and the reads of other subjects), keeping the HTTP suite green.

### 1. Domain (`sources/backend/domain/src/<entity>/`)

The bean, the criteria and the repository interface already exist for every entity; review them against what the
resources need.

- **Bean** (`customer.ts`): every field optional and `declare`d (no own `undefined` properties); a foreign key is a
  nested bean, a collection a list, an owned child list a bean of its own (`CustomerPhone`: parent, `position`,
  item). Derived read-only values may be fields (`petCount`, `situation`), documented as such.
- **Criteria** (`customer_criteria.ts`): `extends PetshopCriteria<Customer>`, one method per criterion field
  (`this.comparable`, `this.text`, `this.own` for a criterion of its own class), and the provisioned orderings as a
  const (`VaccineOrderBy.MOST_RECENT_FIRST`), each breaking ties by the key.
- **Repository** (`customer_repository.ts`): `interface XxxRepository extends Repository<Xxx, XxxCriteria, K> {}` and
  the namesake object with `newProjection()` (scalars + `{ id }` of the foreign keys, no lists) and
  `fetchById(repository, id, projection)` (`fetchByKey` over the key criterion); the doc comment states the rules
  (writes, cascade, delete guard, derived fields).

Before / after:

```ts
// before: the API type was the entity; the repository the generic one
export type CustomerRepository = SequencedRepository<Customer, CustomerCriteria>;

// after
export class Customer {
  declare id?: number;
  declare name?: string;
  declare phones?: CustomerPhone[]; // child table customer_phones
  declare referredBy?: Customer; // foreign key as a bean
  declare unit?: Unit;
  declare pets?: Pet[];
  declare petCount?: number; // derived, read-only
  // ...
}
export interface CustomerRepository extends Repository<Customer, CustomerCriteria, number> {}
export const CustomerRepository = {
  newProjection(): Customer {
    return { id: PV.i64, name: PV.str /* ... */, referredBy: { id: PV.i64 }, unit: { id: PV.i64 } };
  },
  fetchById(repository: CustomerRepository, id: number | null | undefined, projection?: Customer | null) {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new CustomerCriteria().customerId().eq(id), projection);
  },
} as const;
```

### 2. SQL (`sources/backend/persistence/src/<entity>/`)

- **Typed tables**: `en_customer.ts` (`class EnCustomer extends Table`, `EN_CUSTOMER`, `SQ_CUSTOMER`; columns in
  upper case, names as in the DDL) and one per child table (`en_customer_phone.ts`, with `POS`).
- **`customer_repository_impl.ts`**: `class CustomerRepositoryImpl extends SqlRepositoryBase<Customer,
CustomerCriteria, number> implements CustomerRepository`, top to bottom:
  1. `static readonly QUERY` (`JsonQueryBuilder`, under `// prettier-ignore`, one line per field and relation, aligned
     in columns: the "Mappings" convention of CLAUDE.md): alias, bean and table factories, `setOrdering`,
     `setProjectionCheck`; the fields in the short form (`addI64('id', (t) => t.ID)`, `addEnm(name, VALUES, column)`
     with the values of `column_values.ts`; dates through `isoDate`/`isoMinute`, translatable text through
     `(t, ctx) => translated([t.NAME, t.NAME_PT, t.NAME_IT], ctx)`, `jsonb` through `addJson`, a child table's values
     through `addValueListField`, derived values as expressions reading the query's ambient values, `ctx.ambient`); then
     `lazy((qb) => qb.addBeanField(...).addBeanListField(...))` with the relations given the related **repository**
     (the library adds its `applyConditions(cq)` to the join) and a join stating only the correlation; owned lists
     through their `XxxMapping` (no repository: `customer_phone_mapping.ts`).
  2. `static checkProjection`, `static orderingOf(t, criteria: unknown, ctx)` (unknown criteria: by key).
  3. The conditions section: `static applyConditions(cq)` (what a relation to this entity applies to the criteria it
     carries), `static conditions(t, criteria, ctx)`, and the `ApplyConditions` class (`CriterionTranslator.and`
     of one `translate` per criterion field, the `anyOf` groups) — private, or in a file of its own when the
     repository grows (`XxxConditions`, `sale_conditions.ts`).
  4. The repository: `newProjection`/`fetchById` delegate to the defaults; `count` → `countWhere` (with the criteria's
     projection: its filtered relations restrict the count); `fetch` → `fetchWhere` (the library filters, orders and
     cuts the slice over the key, the `RowCap` rules); `insert` (`nextval`, the non-empty fields,
     `setTranslated(..., true)`, `insertChildren`: one multi-row insert); `update(new, old, projection)`
     (`Repository.changed` per field, `setTranslated(..., false)`, `replaceChildren` or `diffChildren` when the list is
     projected and changed); `delete` (refuses empty criteria, `deleteChildrenWhere` before the rows). A statement built
     by hand (a delete, a guard) takes its conditions' context from `queryContext()`.
- The subject's layout in `sql/src/collections` stays (the seed loading and the schema test read it).

```ts
// prettier-ignore
static readonly QUERY: JsonQuery<Customer, EnCustomer> = new JsonQueryBuilder<Customer, EnCustomer>()
  .setAlias('c')
  .setBeanFactory(() => new Customer())
  .setTableFactory((alias) => EN_CUSTOMER.as(alias))
  .setOrdering((t, criteria, ctx) => CustomerRepositoryImpl.orderingOf(t, criteria, ctx))
  .addI64('id',        (t) => t.ID)
  .addStr('createdAt', (t) => isoMinute(t.CREATED_AT))
  // derived, read-only: the situation on the reference day (the query's ambient)
  .addEnm('situation', CUSTOMER_SITUATION_VALUES, (t, ctx) => situationExpr(t, ctx.ambient.day))
  .lazy((qb) => qb
    .addBeanField    ('unit', UnitRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.UNIT_ID), (k) => k.addI64('id', (t) => t.UNIT_ID))
    .addBeanListField('pets', PetRepositoryImpl,  (cq) => cq.child.CUSTOMER_ID.eq(cq.parent.ID)))
  .build();
```

### 3. Memory (`sources/backend/memory/src/<entity>/`)

The same class shape over `MemoryRepositoryBase`, with `MemoryQueryBuilder`:

- `.setTable((ctx) => ctx.ambient.db.tables.customers)` (child tables: `ctx.ambient.db.child('customer_phones')`); the
  fields read the stored row (`r.unitId`, translatable through `(r, ctx) => translated(r, 'name', ctx)`, JSON values
  through `addJson`); relations given the repository, with `{ parent, child }` joins (indexed) and
  `MemoryRelationKey`; the conditions section is `static applyConditions(qb)` registering the criteria
  (`addKeyCriterion` for the key, `addCriterion`, `addCriterionCondition`), called from
  `.lazy((qb) => CustomerRepositoryImpl.applyConditions(qb))`: a relation to this entity filters with them.
- The repository: `QUERY.fetch(criteria, projection, { offset, limit, ...this.options() })` and
  `QUERY.count(criteria, { projection, ...this.options() })`; writes on `this.db.tables.x` (`insert`, `patch` with
  the changed fields) and the cascade helpers on `this.db.child(...)` (`insertAll`, `diffChildren`). An index read
  outside the mapping (a delete guard) goes through `tableIndex(table, valueOf)`.

### 4. Wiring

`PersistenceBackend.open` and `MemoryBackend.open` create `new XxxRepositoryImpl(executor | db, context)`; `PetshopRepo` types
the field with the new interface (out of the `TEMPORARY` block); export the classes from each package's `index.ts`.

### 5. Resources

- Projections and bean → DTO next to the subject (`shared-data/customer_rows.ts`): `customerRecordProjection()` (the
  API record), `customerRowProjection()` (the row: unit name, pet count, situation), `customerOf`, `customerRowOf`,
  `customerBeanOf` (DTO → bean for the writes), `customerRowsOf(repo, ids, day)` (the rows of a page, in order).
- Reads: `fetchById(id, projection)`; a list the client pages: `fetch(criteria.withProjection(p), offset, limit)`; an
  internal scan: `fetchAll(repo.x, criteria)` (pages of the `RowCap`), with only the fields it filters/sorts by, then
  the page's rows by id.
- Writes: `insert(bean)` (the id comes back in the bean); `update(newBean, oldBean, projection)` with the projection
  of the fields the action may change (`customerRecordProjection()`; the balance: `{ id, balance }`); `delete(criteria)`
  after the checks.
- The other subjects' reads of the entity: same rules (`unitById`, `customerNames`...).

```ts
// before (CustomerGetResource): the record, then the row joined in the service (pets, units, last activity)
const customer = await findCustomer(caller, id);
return this.outcome({ customer: await customerRow(caller.repo, customer, today(caller)) });

// after: one query, the row projection
const customer = await customerRow(caller.repo, id, today(caller)); // fetch with customerRowProjection() → customerRowOf
if (!customer) throw fail(CustomerErrors.NotFound, 'notFound.customer');
return this.outcome({ customer });
```

### 6. Tests and checks

- A conformance file per subject in `sources/backend/test/test/repositories` (runs on memory, PGlite and PostgreSQL):
  projections at several depths, relations both ways, the subject's conditions reused in another mapping's
  collection, the orderings, paging and the `RowCap`, insert/update with projection and cascade, rollback, delete
  guards, the projection check. See `customer-repository.test.ts`, `pet-repository.test.ts`,
  `taxonomy-repository.test.ts`.
- The repository-level tests of `test/common`, `test/memory`, `test/sql` move to the new interface (`fetchAll`
  instead of `list`, `update(new, old)` instead of `save`, `insert` instead of `create`).
- The HTTP suite unchanged and green on every backend (`pnpm test`; with `PETSHOP_PG_URL`, PostgreSQL 19); measure
  the subject's list routes on Nest + PostgreSQL before and after.

### Remaining subjects (phase 2)

| Subject        | Entities (owned child lists in parentheses)                                                       |
| -------------- | ------------------------------------------------------------------------------------------------- |
| users          | `User` (`UserUnit`), `Password`; `UserMapping` becomes `UserRepositoryImpl`                       |
| schedule       | `Service`, `Visit` (`VisitService`, `VisitEvent`)                                                 |
| catalog        | `Category` (`CategoryAttribute`, `CategoryRelation`), `Product`                                   |
| stock          | `StockLevel` (key product × unit), `StockMovement`                                                |
| suppliers      | done: `Supplier` (`SupplierContact`), `PurchaseOrder` (`PurchaseOrderItem`); see below            |
| sales and cash | `Sale` (`SaleItem`, `SalePayment`), `CashRegister` (`CashMovement`)                               |
| campaigns      | `Campaign` (`CampaignRecipient`)                                                                  |
| reports        | no entity of their own: read through the projections of the others (`report_table.ts`, dashboard) |

### Suppliers: done

- `SupplierRepositoryImpl` (+ `SupplierContactMapping`; relations `contacts`, `products`, `orders`; derived
  `productCount`, `openOrderCount`) and `PurchaseOrderRepositoryImpl` (+ `PurchaseOrderItemMapping`; relations
  `supplier`, `unit`, `items`, `item.product`, `item.order`; `PurchaseOrderOrderBy.MOST_RECENT_FIRST`), both backends.
  The contacts and the items moved from `jsonb` to child tables (`supplier_contacts`, `purchase_order_items`, the
  product without a foreign key), `SEED_VERSION` 6. The products are read through a temporary `ProductMapping` (read
  only, as `UserMapping`) until the catalog converts.
- The other subjects' reads of the suppliers (product rows, stock, product validation) go through `supplierNames` /
  `supplierName` (`shared-data/supplier_rows.ts`). `memo` takes any repository: the memory `SupplierRepositoryImpl`
  offers `version()` (the table plus its contacts), so the product listing stays cached in memory.
- Responses identical to before (every supplier and its orders, the lists, writes; memory, PGlite and Nest + PGlite),
  now also byte for byte between memory and SQL (`jsonb` reordered the keys of the contacts and items).
- Nest + PGlite, median of 10 (before → after): `/suppliers` 14.0 → 5.9 ms, `?q=ltda` 7.0 → 5.2 ms,
  `?sort=openOrders:desc` 12.4 → 5.3 ms, `/suppliers/1/purchase-orders` 3.8 → 1.6 ms, `/suppliers/2/purchase-orders`
  3.3 → 1.6 ms; `/suppliers/1` 0.7 → 1.0 ms (the contacts' child table: ≈0.1 ms more per record than the inline
  `jsonb`); `/products` and `/stock` unchanged (131 ms, 75 ms).
- Framework gap: a `RelationKey` is lost when the projection asks for more than the key and the joined row is missing
  (an order item whose product was deleted comes without `product`); the purchase order listing reads the keys again
  for those orders.

### Stock: done

- `StockLevelRepositoryImpl` (key product × unit; relations `level.product`, `level.unit`) and
  `StockMovementRepositoryImpl` (relations `movement.product`, `movement.unit`, `movement.user`;
  `StockMovementOrderBy.MOST_RECENT_FIRST`), both backends; no owned child table. The product, its category and supplier
  are read through TEMPORARY mappings (`ProductMapping`, `CategoryMapping`, `SupplierMapping`, like `UserMapping`), to
  be replaced by the catalog's and suppliers' `XxxRepositoryImpl.QUERY`.
- Criteria beyond the columns: `alert()` (derived: out of stock or below the minimum), `expires()`, `categoryId()` (the
  product's): `/stock?alert=1`, `/stock?category=` and the dashboard's alerts (two `count`s) filter in the database.
- `StockLevelRepository.totalsByProduct(criteria)`: the documented internal read (one aggregate, no `RowCap`) of the
  catalog's rows and the stock value report; paging 5000 levels of a unit took 2.5 times one query on PGlite.
- The fetch of the levels is cut over the composite key (`(product_id, unit_id) IN (keys)`), as `slice` does over one.
- `memo` accepts any repository and uses `version()` when the implementation offers it (the in-memory levels do).
- Measurements (Nest + PGlite, median of 15, before → after, alternated runs on the same machine): `/stock?unit=1`
  73–78 → 64 ms; `?alert=1` 67–73 → 10–11 ms; `?category=1` 70–78 → 36–38 ms; `/stock/movements?unit=1` 3.0–3.5 →
  2.2 ms; `/products?unit=1` 80–85 → 75 ms; `/products/7` 2.5 → 1.9 ms; `/dashboard` 187–192 → 118–119 ms;
  `/reports/stock-value` 121 → 65 ms. The names of the category and supplier stay out of the stock row's projection
  (they come from the short lists): as nested beans they cost a subselect per row, 97 ms instead of 58 ms for 5000 rows.
- Framework gaps: `Select` has no `GROUP BY` (appended by a small `Statement`); no slice over a composite key; a nested
  bean costs a correlated subselect per row even for a 60-row table.

## Phase 2: merged

The seven subjects (users, campaigns, schedule, suppliers, catalog, stock, sales and cash) are on `master`; every
collection of `PetshopRepo` is an `XxxRepositoryImpl` in both backends. `SEED_VERSION` 7.

- The temporary read-only mappings (`UserMapping`, `ProductMapping`, `CategoryMapping`, `SupplierMapping`,
  `StockLevelMapping` and their partial `en_*` tables) are gone: every relation reads through the owner's
  `XxxRepositoryImpl.QUERY` and `applyConditions`.
- `SaleItem.product` / `SaleItem.service`: relations by kind (`ref_id` without a foreign key: the join also tests
  `kind`; no key shortcut). The items' names (sale detail, receipt, the payment's stock error) come from them
  (`saleItemsNamedProjection`, `saleItemName`); the dashboard's best sellers read their names in one query.
- Deleting a user takes the changed password in both backends (SQL: `ON DELETE CASCADE`; memory: the repository).
- The memory bridge (`MemoryRepository`, `AssembledSource`, `queries/`) is removed: no collection was left.

### What remained of the bridge

Removed in phase 3 (below).

## Phase 3: done

### Removed

- SQL: `repository.ts` (`SqlRepository`), `sql-conditions.ts`, `stored-row.ts`, `column-values.ts`, the generic
  repository's child-row insert, `CRITERIA` (`tables.ts`) and the `criteria` of every `collections/*.ts` layout, the
  typed-table factory of the layouts (`PetshopTable`, `TableMapping.table`/`as`/`keys`; the sequence is now
  `TableMapping.sequenced`). The layouts stay: the seed loading writes them and the schema test checks them.
- Domain: `repositories.ts`' generic types (`PetshopRepository`, `SequencedRepository`, their files);
  `VersionStamp` moved to its own file (`version_stamp.ts`, what `memo` reads). From `localized.ts`: `localize`,
  `delocalize` and their helpers, `DEFAULT_LOCALE` (the mappings read with `localizedValue` / `translated` and write
  with `columnOf`).
- Resources: `userNames` (unused). The other `shared-data` files are the subjects' projections, bean ↔ DTO
  conversions and shared lookups, one file per subject.

### Report aggregations in the repositories

The reports and the dashboard no longer page whole collections to sum them in the resource. The sums over the large
tables are documented repository methods (one statement, no `RowCap`: one entry per group), implemented in both
backends and covered by `test/repositories/aggregate-repository.test.ts` (each one against the same sums made over the
beans, its order, empty criteria, a write seen by the next read):

| Method                                 | Groups (order)                                           | Read by                                            |
| -------------------------------------- | -------------------------------------------------------- | -------------------------------------------------- |
| `SaleRepository.totalsByDay`           | day × unit × seller: count, Σ total, first sale          | sales by unit / by seller, states, dashboard       |
| `SaleRepository.paymentTotals`         | method: Σ amount                                         | sales by method                                    |
| `SaleRepository.productTotals`         | unit × product: lines, Σ quantity, Σ revenue, first line | catalog, bought together, dashboard's best sellers |
| `VisitRepository.countsByDay`          | day × first service: count                               | visits by weekday                                  |
| `VisitRepository.serviceLines`         | unit × service × pet size: lines, first line             | service revenue                                    |
| `VisitRepository.visitedPetsByBreed`   | breed: distinct pets                                     | pets by species                                    |
| `StockLevelRepository.totalsByProduct` | product: Σ quantity, Σ minimum, Σ positive (phase 2)     | catalog rows, stock value                          |

- The "first sale / first line" of a group keeps the order the old code produced when it read the sales unit by unit
  in key order (ties in the sorts by value keep the order of first appearance): `inScopeOrder` and `productSums`
  (`reports/report_mapping.ts`) merge the per-unit groups in the scope's unit order.
- The customers per state are two small reads per unit (`count` and the first key); the dashboard's next visits read
  only `{ id, start, status }` of the upcoming ones; the catalog report reads the whole product list once (cached per
  version in memory): in memory an `IN` of 2 243 keys took 230 ms, a linear search per row (framework gap below).
- SQL: `SqlRepositoryBase.aggregate` + `GroupedSelect` (a `Select` followed by `GROUP BY` / `ORDER BY` over the select
  list's positions); memory: `QUERY.rows(criteria)` grouped by hand, ordered with `MemoryRepositoryBase.compareKeys`
  (SQL's ascending order, `null` last).
- Responses identical: every report and the dashboard captured before and after (3 users, 3 languages, every period,
  every unit and a foreign one, the report parameters: 1 437 responses, statuses included), byte for byte on memory
  and on PGlite, and identical between the two backends; the HTTP suite unchanged.

### Measurements (MacBook, ana, pt-BR; median of 15 before, 21 after; Nest built)

| Route                                | Memory before | Memory after | Nest + PGlite before | Nest + PGlite after |
| ------------------------------------ | ------------: | -----------: | -------------------: | ------------------: |
| `/reports/sales-by-unit`             |       12.5 ms |       2.4 ms |              64.8 ms |              6.5 ms |
| `/reports/sales-by-unit?period=6m`   |       83.3 ms |       5.7 ms |               388 ms |             21.3 ms |
| `/reports/sales-by-method`           |       12.5 ms |       2.3 ms |              63.1 ms |              3.8 ms |
| `/reports/sales-by-seller`           |       12.1 ms |       2.3 ms |              63.8 ms |              7.1 ms |
| `/reports/states`                    |       13.2 ms |       2.6 ms |              69.2 ms |              7.0 ms |
| `/reports/catalog`                   |        244 ms |       4.6 ms |              80.2 ms |               55 ms |
| `/reports/catalog?period=6m`         |        467 ms |      14.9 ms |               418 ms |              113 ms |
| `/reports/referrals`                 |       10.4 ms |      10.5 ms |               5.5 ms |              5.5 ms |
| `/reports/stock-value`               |        4.5 ms |       4.5 ms |              36.5 ms |             39.5 ms |
| `/reports/service-revenue`           |        153 ms |       3.5 ms |              45.1 ms |             10.0 ms |
| `/reports/pets-by-species`           |        158 ms |       2.9 ms |              47.9 ms |              4.0 ms |
| `/reports/visits-by-weekday`         |       31.9 ms |       7.4 ms |               106 ms |             24.4 ms |
| `/reports/bought-together`           |       41.3 ms |      11.5 ms |               185 ms |             60.9 ms |
| `/reports/bought-together?period=6m` |       83.0 ms |      18.1 ms |               389 ms |             92.4 ms |
| `/reports/weight?pet=1`              |        0.1 ms |       0.1 ms |               0.7 ms |              0.8 ms |
| `/dashboard`                         |       33.1 ms |      19.4 ms |               107 ms |             56.4 ms |
| `/dashboard?unit=1`                  |       12.4 ms |       8.7 ms |              35.9 ms |             22.6 ms |
| `/campaigns/1`                       |        0.4 ms |       0.1 ms |               1.9 ms |              1.1 ms |
| `/campaigns/2`                       |        0.5 ms |       0.1 ms |               2.8 ms |              1.1 ms |
| `/visits/1`                          |        0.4 ms |       0.4 ms |               1.2 ms |              1.1 ms |
| `/suppliers/1`                       |        0.1 ms |       0.0 ms |               1.0 ms |              0.9 ms |

- What is left in the reports is the aggregate itself: `productTotals` over a month (≈8 000 item lines) takes 26 ms
  on PGlite without the order of first appearance, 32 ms with it (`array_agg(pos ORDER BY ...)[1]`).
- `stock-value` was already an aggregate (phase 2); its time is the product costs read with it.

### The slowdowns of phase 2

- **`/campaigns/:id`: fixed.** The record read the recipients as a list of beans (one JSON object per recipient);
  it now reads the derived `Campaign.recipientIds` (one `json_agg` of the keys in order; in memory, the child rows'
  keys). The writes keep the `recipients` list (`campaignRecordProjection`); the record is read with
  `campaignReadProjection`. 1.9 / 2.8 ms → 1.1 ms.
- **Memory `/reports/service-revenue` and `/dashboard`: fixed** by the aggregates (153 → 3.5 ms; 33 → 19 ms).
- **`/visits/1` and `/suppliers/1`: not changed.** Both are at the floor of a Nest + PGlite request (a one-row read,
  `/reports/weight`, takes 0.7–1.1 ms); what they cost more than the old single `jsonb` row is one correlated subselect
  per relation and per child list (the pet with its customer, the services, the professional, the events; the
  contacts), which only the framework can turn into joins (gap below).

### Verification

`pnpm clean && pnpm typecheck` (0 errors); `pnpm test` twice (memory, PGlite, Nest + PGlite: 844 tests) and with
PostgreSQL 19 (`PETSHOP_PG_URL`, 1 106 tests, Nest + PostgreSQL included); `pnpm build`; in the browser (`pnpm dev`)
the dashboard, every report tab and the customer's address edit enabling Save (a presentation test covers it:
`customer-detail.test.ts`); Docker (`docker compose up`, Nest + PostgreSQL 19) healthy, dashboard and reports.

## Phase 4: framework fixes adopted (done)

The framework (`wdc-cube-typescript/libs`, branch `persistence-port`) fixed the thirteen gaps below with one API for
SQL and memory; the pet shop adopted them, and every `static QUERY` is written in the compact style (CLAUDE.md,
"Mappings"). Responses are identical: the bench routes and their variants (166 requests in pt-BR and en-US: the lists,
records, every report and period) byte for byte before and after on memory, PGlite and PostgreSQL 19; the HTTP suite
unchanged.

### Workarounds removed

- **Ambient values (gap 6).** `QueryScope` / `MemoryScope` are gone. `QueryAmbient` is declared once in
  `domain/query_ambient.ts` (language, reference day); the memory base adds the database. Each repository passes
  `{ ambient }` with its queries (`options()`); column getters, conditions and orderings read `ctx.ambient`
  (`translated(columns, ctx)`, the customer situation's day); the memory row sources are
  `setTable((ctx) => ctx.ambient.db.tables.x)`, and the indexes read outside a mapping go through `tableIndex`.
- **Slices (gaps 1, 2).** `SqlRepositoryBase.slice` and the stock levels' composite slice: `fetchWhere` hands the order
  and slice to the library (cut over the key, a composite key as a row value).
- **JSON (gaps 3, 4).** `fetchBeans`' `JSON.parse` path is the library's; `jsonText` + `json` are `addJson` (unit
  hours and holidays, product tags, service prices, medical note attachments; memory `addJson` instead of `addField`).
- **Value list (gap 5).** `Campaign.recipientIds` is an `addValueListField` (projected by `[PV.i64]`).
- **Relation criteria (gap 8).** A visit's lines by the services' criteria: `service: PV.filtered(projection,
serviceCriteria)` (the line mapping's hand-made `EXISTS` and the memory criterion condition are gone); the stock of a
  category: the product relation filtered by `ProductCriteria.categoryId` (`StockLevelCriteria.categoryId` removed). A
  repository's `count` passes the criteria's projection, so its filtered relations restrict the count too.
- **Null and missing relations (gap 9).** The `relation?.id != null` tests are presence tests; the purchase orders no
  longer read the product keys again (`keepProductKeys`). The conformance tests now expect no bean for a null key and
  the key for a missing row.
- **Aggregates (gap 10).** `GroupedSelect` and the memory aggregates grouped by hand are gone. SQL: `aggregate()` where
  the groups are few (`paymentTotals`, `serviceLines`), `Select.groupBy` with plain columns where they are thousands
  (`totalsByDay`, `productTotals`, `countsByDay`, `visitedPetsByBreed`, `totalsByProduct`: `aggregate()` builds and
  parses one JSON object per group, 3–5 ms more at 8 000 groups). Memory: all seven through `MemoryQuery.aggregate`
  (`compareKeys` removed). The first line of a group in (sale or visit, position) order is one comparable number
  (`key × 10⁶ + position`) where `aggregate()` measures it.
- **Owned lists (gaps 11, 12).** The visit events, cash movements and category attributes are written by
  `diffChildren` (both backends); the cascades insert their child rows in one statement (`insertInto(t).values`,
  memory `insertAll`).
- **Memory `IN` (gap 13).** The key criteria are `addKeyCriterion` (an `EQ`/`IN` on the key reads by key).

### Kept, and why

- **The seed loader's `unnest`** (the framework's `insertInto(t, columns).select(unnestTable(...))`,
  `table/child-rows.ts`): one array parameter per column, per batch of 4 000 rows. Measured against the
  `jsonb_to_recordset` it replaced (one JSON parameter per batch) and a multi-row `valuesTable` (batches under
  PostgreSQL's 65 535 bound parameters), the whole load, median of 3 to 5: PGlite 3.01 s (JSON) → 2.77 s (`unnest`),
  5.45 s (`VALUES`); PostgreSQL 19 2.17 s → 1.96 s, 3.39 s. Larger batches change nothing.
- **Hand-made `EXISTS` for criteria over child tables** (a sale's `productId` and `paymentMethod`, a user's `unitId`):
  `ProjectionValues.filtered` covers to-one relations, these are lists.
- **The catalog report's cached product list** (memory): with the indexed `IN` of the products sold the report took
  31.8 ms instead of 17.5 ms in memory (the whole list cached per version costs nothing on a hit); in SQL both cost
  the same.
- **Lateral joins only for the products** (`base/correlated_json_dialect.ts`, `setDialect` on the other mappings). The
  library reads a relation projected beyond its key through `LEFT JOIN LATERAL`: a long list with relations at its root
  gains (`/products` 70 → 53 ms on PostgreSQL), but a relation inside a collection becomes a hash join run once per
  parent row (`/visits` for a week 10.5 → 19.6 ms on PostgreSQL; a month on PGlite 38 → 101 ms) and a one-row read pays
  the planning of the joins (`/visits/1`, `/sales/1`, `/customers/1/history`: +0.3 to 1.5 ms).
  Since the framework reads a relation inside a collection, and every relation of a one-row read (`limit: 1`, as
  `fetchById` and `fetchOne` ask), as a correlated subquery — the lateral join only for the rows of a list or a page
  (wdc-cube-typescript #85) — the correlated dialect is gone and every mapping uses the framework's dialect.

### Framework observations (proposals)

1. **Lateral joins inside collections** — done in the framework (#85): a to-one relation inside a collection, and in a
   one-row read, is a correlated scalar subquery; the lateral join only for the rows of a list or a page.
2. **`aggregate()` reads one JSON object per group**: plain columns would avoid the JSON built per group and parsed per
   row (3–5 ms at 8 000 groups). A group key given as an expression reads as raw JSON unless its `kind` is given: a
   text key needs `{ over, kind: 'str' }`.
3. **Memory per-row cost**: `project()` runs a `MemoryQueryContext` per row and `projectsBeyond` per relation and row;
   in memory `/stock` went 31 → 34 ms and `/sales?period=30d` 34 → 37 ms (the lists of 5 000 levels and 1 000 sales).

### Measurements

MacBook; Nest in process, bundled with `keepNames`; ana, pt-BR; median of 21, the servers before and after running
side by side and the requests alternated; PostgreSQL 19 in Colima, both servers on the same database.

| Route                        | PostgreSQL before | PostgreSQL after | PGlite before | PGlite after |
| ---------------------------- | ----------------: | ---------------: | ------------: | -----------: |
| `/customers`                 |           11.1 ms |          10.9 ms |       13.5 ms |      13.6 ms |
| `/customers/1`               |            2.6 ms |           2.7 ms |        3.2 ms |       3.0 ms |
| `/pets`                      |           20.0 ms |          19.4 ms |       28.9 ms |      27.4 ms |
| `/visits (unit 1, a week)`   |           10.6 ms |          10.4 ms |       14.1 ms |      13.5 ms |
| `/visits/1`                  |            2.1 ms |           2.1 ms |        2.3 ms |       2.3 ms |
| `/suppliers`                 |            3.5 ms |           3.5 ms |        6.6 ms |       6.7 ms |
| `/suppliers/1`               |            1.8 ms |           1.7 ms |        1.6 ms |       1.7 ms |
| `/products`                  |           70.4 ms |          53.4 ms |       99.5 ms |      73.9 ms |
| `/stock`                     |           44.4 ms |          41.7 ms |       67.7 ms |      64.7 ms |
| `/sales?period=30d`          |           45.2 ms |          43.4 ms |       66.1 ms |      63.7 ms |
| `/campaigns/1`               |            2.1 ms |           2.2 ms |        1.6 ms |       1.7 ms |
| `/dashboard`                 |           26.8 ms |          26.9 ms |       64.4 ms |      64.0 ms |
| `/reports/sales-by-unit`     |            4.1 ms |           4.1 ms |        7.9 ms |       8.4 ms |
| `/reports/sales-by-method`   |            2.8 ms |           2.8 ms |        6.2 ms |       6.2 ms |
| `/reports/sales-by-seller`   |            4.8 ms |           4.7 ms |        9.5 ms |       9.6 ms |
| `/reports/states`            |            5.1 ms |           5.1 ms |        9.6 ms |       9.8 ms |
| `/reports/catalog`           |           26.6 ms |          25.3 ms |       60.1 ms |      59.6 ms |
| `/reports/referrals`         |            5.0 ms |           4.9 ms |        6.4 ms |       6.5 ms |
| `/reports/stock-value`       |           21.7 ms |          21.0 ms |       41.8 ms |      38.3 ms |
| `/reports/service-revenue`   |            6.5 ms |           6.1 ms |       10.0 ms |       8.1 ms |
| `/reports/pets-by-species`   |            3.7 ms |           4.0 ms |        4.5 ms |       4.4 ms |
| `/reports/visits-by-weekday` |           14.7 ms |          14.6 ms |       23.6 ms |      23.8 ms |
| `/reports/bought-together`   |           24.3 ms |          25.4 ms |       65.4 ms |      62.7 ms |
| `/reports/weight?pet=1`      |            2.2 ms |           2.2 ms |        1.2 ms |       1.2 ms |

- `/reports/bought-together` and `/reports/pets-by-species` alternate within ±1 ms between runs (22.7 / 22.7 and
  4.9 / 5.0 ms in a run of 41); `/visits?unit=2` for a month: PostgreSQL 27.5 → 26.5 ms, PGlite 36.6 → 35.9 ms.
- Memory (the worker, in process; median of 15, two alternated runs): lists and reports faster (`/customers` 12.7 →
  4.3 ms, `/dashboard` 116 → 67 ms, the sales reports 15 → 9 ms), except `/stock` 31 → 34 ms and `/sales` 34 → 37 ms
  (observation 3), `/reports/catalog` 17 → 19.5 ms (`productTotals` scans the items instead of the period's sales'
  index) and `/visits` for a week 7.1 → 8.0 ms.

### Verification

`pnpm clean && pnpm typecheck` (0 errors); `pnpm test` twice (memory, PGlite, Nest + PGlite: 844 tests) and with
PostgreSQL 19 (`PETSHOP_PG_URL`: 1 106 tests, Nest + PostgreSQL included); `pnpm build`; in the browser (`pnpm dev`,
the worker in memory) every section and report tab, an owner edited and saved in the screen, and one write per subject
through the app's API (pet, medical note, visit and its event, sale with payment, cash movement, service, product,
stock movement, supplier, campaign, categories, unit); Docker (`docker compose up`, Nest + PostgreSQL 19) healthy, the
dashboard at `localhost:8080` and a supplier written and read back. The repository reads of the resources follow the
"Reading from a repository" convention (CLAUDE.md): one criterion per line, inline projections, `fetchById` /
`fetchOne`.

## The product list in the repository (done)

`GET /products` no longer reads the 5000 products (6 queries of 1000 rows with every level) to filter, sort and page
them in the service: the resource reads the category tree (cached per version in memory, once per request in SQL),
one `count` and the page's rows.

- **Criteria** (`ProductCriteria`): `categoryId().in(the category and its descendants)`, `tags().all(tags)`
  (`ContainsAllCriterion`: SQL `tags @> '["tag"]'` per tag; memory `includes`), `price().between(a, b)`,
  `stockStatus()` and `alert()` (derived: the levels' rule over the sums), `active()`, `supplierId()`,
  `search().words(q)` (`WordsCriterion`: each normalized word in the name, the SKU, the EAN or the category's name, in
  the request's language) and `stockOf(unitId)`, the unit the stock criteria, the ordering by `stock` and the derived
  fields sum (none: every unit; the repositories pass it to the mapping as the ambient's `stockUnitId`).
- **Ordering** (`productOrderBy(terms)`, `PRODUCT_ORDER_FIELDS`): `id`, `sku`, `name`, `categoryName` (the
  category's name in the language), `price`, `cost`, `stock` (the sum), `supplierName`, `active`, each ascending or
  descending, ties by ascending id; an empty text last ascending (first descending), as the service's `sortBy`.
- **Derived fields** `Product.stock` and `Product.minimum`: SQL a per-product subquery over the levels (the key's
  index) for the projected rows, the levels' sums joined once where they filter or order (below); memory the sums per
  product and unit, cached per version of the levels.

  ```ts
  // derived, read-only: the sums of the stock levels (of the criteria's unit, the query's ambient)
  .addI32('stock',   (t, ctx) => stockQuantityExpr(t, ctx.ambient.stockUnitId))
  .addI32('minimum', (t, ctx) => stockMinimumExpr(t, ctx.ambient.stockUnitId))
  ```

- **The texts as the service compared them.** The service sorted with `Intl.Collator('pt-BR', { sensitivity: 'base',
numeric: true })` and searched in `normalize(...)` (no accents, lowercase). `sortKey(text)` (`domain/util/text.ts`)
  is a text whose code-point order is the collation's: the lowercase base letter (and the collation's expansions,
  `ß` → `ss`), one code below the digits per punctuation class of the collation, a run of digits as its length and
  significant digits (`9` < `10`, `007` = `7`). It agrees with the collator on every name, SKU, EAN, category and
  supplier of the seed in the three languages, and on 500 000 random pairs of texts mixing accents, digits,
  punctuation and symbols (`test/memory/sort-key.test.ts` keeps 50 000 of them).
- **Stored in SQL, computed in memory.** Computing the key or the search text in the query (a `translate` over every
  accented letter) took 250 ms for the 5000 products, so SQL stores them next to the text, written by the same
  functions: `name_sort`, `name_pt_sort`, `name_it_sort`, `name_search`... (`NULL` for an empty text, so
  `COALESCE(name_pt_sort, name_sort)` follows `translated`), `sku_sort`, `sku_search`, `ean_search` on the products,
  the name's on the categories (sort and search) and the suppliers (sort). Migration 3 adds them, `SEED_VERSION` 8
  loads the seed again; the repositories write them with the text (`setTranslated(..., collated)`, `setCollated`),
  the seed loading through the layout's `collated` declaration (`table/collated.ts`). Memory computes them with the
  same functions, cached per stored row and language (`product_texts_memory.ts`).
- `productRows` (the whole list) is gone; `productRowProjection()` reads `stock` and `minimum` instead of the levels.

Responses identical: 1 438 responses before and after (`/products` with each filter alone and combined, every order
field both ways and in pairs, pages and sizes past the end, searches with accents, uppercase, digits, SKUs, EANs and
category names, unit and every unit, wrong parameters; 3 users, 3 languages; the records; writes followed by reads)
byte for byte on memory, PGlite, PostgreSQL 19, Nest + PGlite and Nest + PostgreSQL 19. New tests:
`repositories/product-list-repository.test.ts` (each criterion and ordering against the computation over the beans,
the writes that change a key) and `common/router-products.test.ts` (the route against the list computed over every
row).

Measurements (MacBook; ana, pt-BR; median of 21 after 3 warm-ups; Nest in process):

| Route                                   | Memory before | Memory after | Nest + PGlite before | Nest + PGlite after | Nest + PostgreSQL before | Nest + PostgreSQL after |
| --------------------------------------- | ------------: | -----------: | -------------------: | ------------------: | -----------------------: | ----------------------: |
| `/products`                             |        7.7 ms |       4.0 ms |              73.9 ms |              4.0 ms |                  54.1 ms |                  4.1 ms |
| `/products?unit=1`                      |        7.5 ms |       3.7 ms |              59.7 ms |              3.9 ms |                  46.3 ms |                  4.4 ms |
| `/products?q=ração`                     |        2.6 ms |       2.2 ms |              73.8 ms |              5.3 ms |                  54.5 ms |                  5.2 ms |
| `/products?category=1`                  |        3.5 ms |       1.9 ms |              69.2 ms |              3.4 ms |                  50.5 ms |                  4.0 ms |
| `/products?stock=alert&sort=stock:desc` |        0.2 ms |       0.6 ms |              64.9 ms |             17.7 ms |                  48.2 ms |                 11.0 ms |
| `/products?sort=categoryName:asc`       |        3.2 ms |       3.1 ms |              68.5 ms |             18.9 ms |                  51.5 ms |                 13.7 ms |
| `/products?tags=caes,premium`           |        0.6 ms |       0.5 ms |              66.1 ms |              4.6 ms |                  47.2 ms |                  4.7 ms |
| `/products?price=10..50`                |        2.4 ms |       1.6 ms |              67.0 ms |              3.2 ms |                  48.0 ms |                  3.8 ms |
| `/products?page=50`                     |        7.8 ms |       3.8 ms |              73.1 ms |              4.2 ms |                  56.2 ms |                  4.4 ms |
| `/products/7`                           |        0.1 ms |       0.1 ms |               1.7 ms |              1.7 ms |                   2.5 ms |                  2.4 ms |

- The stock filters and the orderings by `stock` and `categoryName` cost one subquery per product (the levels'
  sums, the category's key) over the 5000 products, in the count and in the page's slice (done next: by join).
- Memory `stock=alert&sort=stock:desc` went 0.2 → 0.6 ms: the list was cached whole per version (the filter ran over
  the cached rows); now the repository scans the table twice (the count and the page, ≈0.2 ms each: the floor of a
  memory scan of 5000 rows, the same for `active` or `price`).

### The stock sums and the category/supplier sort keys by join (done)

The stock filters (`stock=ok|low|out_of_stock|alert`) and the orderings by `stock`, `categoryName` and `supplierName`
evaluated a correlated subquery per product over the 5000 products, in the count and in the slice. They now read the
other side once, and only in the statements that ask for it, through **joins on demand**, added to the framework
(`wdc-persistence-sql`):

- `new JsonJoin(name, (t, ctx, alias) => ({ table, on }))` declares a table joined to the mapping's row; a column
  getter, condition or ordering asks for it with `ctx.join(t, JOIN)`, and the library joins it (`LEFT JOIN … ON …`)
  to the select that reads that table — the slice's, the count's, an aggregate's, a collection's — once however many
  times it is asked. A statement built by hand takes the joins with `ctx.attachJoins(select, table)` (the products'
  `delete`, whose keys' select may filter by the stock); a fetch or count refuses a join no select of it reads.
- Why on demand, not a join declared on the mapping: the same mapping serves the page's projection (50 rows, where the
  correlated sums are cheaper: 0.3 ms against 2 ms for the join), the count (no ordering) and the slice (filter and
  order over every row); only the callbacks know which expression a statement needs, and the joined table depends on
  the request (the ambient's unit).
- **The root slice joins its keys** (framework): the page is `FROM (SELECT id AS _k1, <sort> AS _o1 … ORDER BY _o1
LIMIT …) k JOIN products ON id = k._k1 ORDER BY k._o1`, ordered by the values the slice ordered by, instead of
  `WHERE id IN (…)` ordered by the ordering's expressions again: a joined or summed sort value is not computed again
  for the page (the stock join there cost another 2 ms).

```ts
// product_stock_sql.ts: the levels' sums of the criteria's unit, aggregated once
export const STOCK_SUMS = new JsonJoin('stock', (t: EnProduct, ctx, alias) => {
  const l = EN_STOCK_LEVEL.as(`${alias}_sl`);
  const unitId = ctx.ambient.stockUnitId;
  const sums = new StockSums(
    select(l.PRODUCT_ID.as('product_id'), sql`sum(${l.QUANTITY})`.as('quantity'), sql`sum(${l.MINIMUM})`.as('minimum'))
      .from(l)
      .where(unitId === undefined ? null : l.UNIT_ID.eq(unitId))
      .groupBy(l.PRODUCT_ID),
    alias,
  );
  return { table: sums, on: sums.PRODUCT_ID.eq(t.ID) };
});

// product_repository_impl.ts: the orderings
case 'categoryName': return translatedOf(categorySortOf(ctx.join(t, CATEGORY)), ctx);
case 'supplierName': return ctx.join(t, SUPPLIER).NAME_SORT;
case 'stock':        return stockQuantityJoined(t, ctx); // coalesce(pr2_stock.quantity, 0)
```

`?stock=alert&sort=stock:desc`, the slice (the count has the same join and condition):

```sql
-- before: two subqueries per product (the status, the sum), and the sum again for the page
SELECT … FROM products pr1 … WHERE pr1.id IN (
  SELECT pr2.id FROM products pr2
  WHERE ((SELECT CASE … sum(quantity) … END FROM stock_levels WHERE product_id = pr2.id) <> 'ok') = $1
  ORDER BY (SELECT coalesce(sum(quantity), 0) FROM stock_levels WHERE product_id = pr2.id) DESC, pr2.id LIMIT $2)
ORDER BY (SELECT coalesce(sum(quantity), 0) FROM stock_levels WHERE product_id = pr1.id) DESC, pr1.id
-- after: the levels aggregated once; the page ordered by the slice's values
SELECT … FROM (
  SELECT pr2.id AS _k1, coalesce(pr2_stock.quantity, 0) AS _o1, pr2.id AS _o2 FROM products pr2
  LEFT JOIN (SELECT product_id, sum(quantity) quantity, sum(minimum) minimum FROM stock_levels GROUP BY product_id)
    pr2_stock ON pr2_stock.product_id = pr2.id
  WHERE (CASE WHEN coalesce(pr2_stock.quantity, 0) <= 0 THEN 'out_of_stock'
              WHEN pr2_stock.quantity < pr2_stock.minimum THEN 'low' ELSE 'ok' END <> 'ok') = $1
  ORDER BY _o1 DESC, _o2 ASC LIMIT $2) k3
JOIN products pr1 ON pr1.id = k3._k1 … ORDER BY k3._o1 DESC, k3._o2 ASC
```

Responses identical: the 1 438 responses of the previous step, byte for byte, on memory, PGlite and PostgreSQL 19. New
tests: the framework's `JsonJoin.test.ts` (ordering a slice by a joined table, a derived aggregate in a filter, an
ordering and a count, joined once; absent when not asked; inside a collection, sliced or not; a statement built by
hand) and the products' delete by the derived stock (`product-list-repository.test.ts`).

Measurements (MacBook; ana, pt-BR; median of 21 after 3 warm-ups; Nest in process):

| Route                                   | Nest + PGlite before | Nest + PGlite after | Nest + PostgreSQL before | Nest + PostgreSQL after |
| --------------------------------------- | -------------------: | ------------------: | -----------------------: | ----------------------: |
| `/products`                             |               4.0 ms |              3.5 ms |                   4.6 ms |                  3.7 ms |
| `/products?unit=1`                      |               4.1 ms |              3.5 ms |                   4.5 ms |                  4.0 ms |
| `/products?q=ração`                     |               5.4 ms |              4.9 ms |                   4.8 ms |                  4.7 ms |
| `/products?category=1`                  |               3.4 ms |              3.0 ms |                   3.6 ms |                  3.6 ms |
| `/products?stock=alert&sort=stock:desc` |              16.6 ms |             10.8 ms |                   9.7 ms |                  7.6 ms |
| `/products?stock=low`                   |              15.6 ms |             10.7 ms |                   9.6 ms |                  7.5 ms |
| `/products?sort=stock:asc`              |               9.5 ms |              6.7 ms |                   6.4 ms |                  5.2 ms |
| `/products?sort=categoryName:asc`       |              17.2 ms |              3.6 ms |                  12.2 ms |                  3.5 ms |
| `/products?sort=supplierName:desc`      |              20.1 ms |              3.4 ms |                  14.3 ms |                  3.4 ms |
| `/products?unit=1&stock=alert`          |              12.9 ms |              7.4 ms |                   8.7 ms |                  6.2 ms |
| `/products?page=50`                     |               3.8 ms |              3.8 ms |                   3.7 ms |                  3.8 ms |

- The stock filters stay above the other routes: the 20 000 levels are aggregated once per statement (≈2 ms on
  PostgreSQL 19, hash or sorted, with or without a covering index), and a filtered page has two statements (the count
  and the slice). Going lower needs the sums stored (a column kept by the writes of the levels) or the count and the
  page in one statement; neither was done.
- Memory (unchanged, 0.6 ms for `stock=alert&sort=stock:desc`): the count and the page each scan the 5000 products
  over the cached sums; caching the filtered list per criteria and version would bring back the 0.2 ms at the cost of
  a cache keyed by every criterion, for 0.4 ms. Left as is.

### The stock read without aggregation (done)

The stock filters still aggregated the 20 000 levels in each statement (the count and the slice, ≈2 ms each). The
list no longer aggregates anything when it reads:

- **One unit** (`stockOf(unitId)`): the key of `stock_levels` is `(product_id, unit_id)`, so a product has at most one
  level in the unit: the level is joined by its key (`UNIT_LEVEL`, `LEFT JOIN stock_levels ON product_id = id AND
unit_id = $unit`), `coalesce(…, 0)` without one, for the page's `stock`/`minimum`, the status, the alert and the
  ordering. The "sum" of one row or none is that row's value or 0: the same results.
- **Every unit**: the sums stored on the product, `products.stock_total` and `products.minimum_total` (migration 4,
  `NOT NULL DEFAULT 0`, filled from the levels; `SEED_VERSION` 9). The page reads the columns; the filters and the
  ordering by `stock` read them over the 5000 products (≈0.4 ms a statement).
- **Kept in one place, in the write's transaction**: `StockLevelRepositoryImpl.insert`, `update` (when the quantity or
  the minimum changed) and `delete` (the products of the deleted levels read before) recompute the touched products'
  totals in one statement, `UPDATE products SET stock_total = (SELECT coalesce(sum(quantity), 0) FROM stock_levels tl
WHERE tl.product_id = products.id), minimum_total = (…) WHERE id IN (…)` (the correlated form, not `UPDATE … FROM
(SELECT … GROUP BY)`, so a product left without levels gets 0). Every stock write of the API goes through them: the
  movements and stock counts (`setStockQuantity`), the level's edit, a sale paid and cancelled, a purchase order
  received (`setStockQuantity`/`saveStockLevel`), a product created or imported (`insertProduct`: a level per unit),
  a product deleted (`repo.stock.delete`). The seed loading (also the demo's reset) fills them after the levels
  (`FILL_STOCK_TOTALS`).
- **Not a change of the product**: the demo journal (`demo_change`) recorded every update of `products`; its trigger
  is now `demo_track_update_except` (old and new transition tables), which journals a product only when a column
  other than the totals changed. A stock movement journals its level and movement, as before and as memory.
- **Memory** keeps its sums per product and unit cached per version of the levels (the same answers).
- No index and no stored status: the filters scan 5000 narrow-enough rows in ≈0.4 ms; an index on
  `(stock_total, id)` or a covering `stock_levels (unit_id, product_id) INCLUDE (quantity, minimum)` saved ≈0.2 ms.

`?stock=alert&sort=stock:desc` (every unit), the slice (the count has the same condition, no join):

```sql
SELECT … FROM (
  SELECT pr2.id AS _k1, pr2.stock_total AS _o1, pr2.id AS _o2 FROM products pr2
  WHERE (CASE WHEN pr2.stock_total <= 0 THEN 'out_of_stock'
              WHEN pr2.stock_total < pr2.minimum_total THEN 'low' ELSE 'ok' END <> 'ok') = $1
  ORDER BY _o1 DESC, _o2 ASC LIMIT $2) k3
JOIN products pr1 ON pr1.id = k3._k1 … ORDER BY k3._o1 DESC, k3._o2 ASC
-- with ?unit=1: LEFT JOIN stock_levels pr2_stock ON pr2_stock.product_id = pr2.id AND pr2_stock.unit_id = $1,
-- coalesce(pr2_stock.quantity, 0) and coalesce(pr2_stock.minimum, 0) in place of the totals
```

Responses identical: the 1 438 responses of the previous steps, byte for byte, on memory, PGlite and PostgreSQL 19.
New test: `test/sql/stock-totals.test.ts` (PGlite and PostgreSQL): after the seed's load, a movement, a stock count,
a level's edit, a sale paid and cancelled, a purchase order received, a product created, imported and deleted, the
stored totals equal the levels' sums for every product; the touched product's `stock`/`minimum` in the list (every
unit and the unit) and the counts and the alert page of each status equal the levels' aggregation; a movement journals
no product.

Measurements (MacBook; ana, pt-BR; median of 21 after 3 warm-ups; Nest in process; before and after run back to back;
the writes on PostgreSQL the mean of three such pairs):

| Route                                             | Nest + PGlite before | Nest + PGlite after | Nest + PostgreSQL before | Nest + PostgreSQL after |
| ------------------------------------------------- | -------------------: | ------------------: | -----------------------: | ----------------------: |
| `/products`                                       |               3.5 ms |              3.7 ms |                   4.1 ms |                  3.7 ms |
| `/products?unit=1`                                |               3.8 ms |              3.8 ms |                   4.1 ms |                  3.9 ms |
| `/products?q=ração`                               |               5.0 ms |              4.8 ms |                   4.5 ms |                  4.4 ms |
| `/products?category=1`                            |               3.0 ms |              3.6 ms |                   3.4 ms |                  3.6 ms |
| `/products?stock=alert&sort=stock:desc`           |              11.5 ms |              4.0 ms |                   7.2 ms |                  3.4 ms |
| `/products?stock=low`                             |              11.1 ms |              3.5 ms |                   7.8 ms |                  3.2 ms |
| `/products?sort=stock:asc`                        |               6.9 ms |              3.4 ms |                   4.9 ms |                  3.1 ms |
| `/products?unit=1&stock=alert`                    |               7.8 ms |              6.0 ms |                   6.3 ms |                  5.3 ms |
| `/products?unit=1&sort=stock:desc`                |               5.2 ms |              4.1 ms |                   5.1 ms |                  4.5 ms |
| `/products?page=50`                               |               3.8 ms |              3.9 ms |                   4.4 ms |                  4.3 ms |
| `POST /stock/movements`                           |               2.4 ms |              2.0 ms |                   3.8 ms |                  4.2 ms |
| `POST /sales/:id/payments`                        |               2.6 ms |              2.7 ms |                   4.7 ms |                  5.2 ms |
| `PUT /suppliers/:id/purchase-orders/:id` received |               2.1 ms |              2.2 ms |                   4.1 ms |                  4.4 ms |

- The writes take one statement more per level written (the totals' `UPDATE`): ≈0.3 ms on PostgreSQL over TCP, lost
  in the noise on PGlite.
- `?unit=1&stock=alert` stays above the others: the unit's 5000 levels are joined (hashed) to the 5000 products in
  the count and the slice (≈1.4 ms each on PostgreSQL), against ≈0.4 ms for the stored totals. Storing per unit would
  be the levels themselves; left as is.

Verification: `pnpm clean && pnpm typecheck` (0); `pnpm test` twice (128 files, 872 tests); with PostgreSQL 19 (180
files, 1149 tests); `pnpm build`; Docker (`docker compose down -v && up -d --build`, healthy; migration 4 applied):
the products screen filtered by "with alert" (542 at São Paulo), a stock movement in of 50 on a product with 1, the
list showing 51 and the alert count 541, every product's totals equal to its levels' sums, and the demo journal with
the level and the movement only.

## The page and the total in one read (done)

The libraries were renamed (`wdc-framework-*` → `wdc-persistence-*`; `framework-persistence` is now
`persistence-node`) and `ReadOnlyRepository` gained `fetchAndCount(criteria, offset, limit)`: the slice and the total
in one go. The bases answer it with the default (`count`, then `fetch`); the product and customer repositories, the
ones a list pages, override it with the libraries' single read (SQL `SqlRepositoryBase.fetchAndCountWhere` over
`JsonQuery.fetchAndCount`: the count as a scalar subquery in the page's select list; memory
`MemoryQuery.fetchAndCount`: one pass over the rows).

`GET /products` and `GET /customers` (when the order is one the repository reproduces) read the requested page and
the total at once; a page past the last still becomes the last, read again only in that case. The responses are
byte-for-byte the same. Medians of 21 requests (ms; the median of three runs each), Nest in process:

| Route                                                       | PostgreSQL 19 before → after | PGlite before → after |
| ----------------------------------------------------------- | ---------------------------: | --------------------: |
| `/products`                                                 |                  4.46 → 4.21 |           4.36 → 4.27 |
| `/products?stock=alert&sort=stock:desc`                     |                   4.19 → 3.8 |           4.53 → 4.22 |
| `/products?q=ração`                                         |                  5.56 → 5.08 |            5.9 → 5.77 |
| `/customers?sort=balance:desc`                              |                   3.23 → 2.9 |           3.26 → 3.05 |
| `/customers?situation=debtor&sort=createdAt:desc&page=1`    |                44.08 → 42.89 |         60.08 → 57.67 |
| `/customers` (name order: sorted in the service, unchanged) |                 9.97 → 10.41 |         12.45 → 12.25 |
| `/products?page=999` (past the last page)                   |                   4.96 → 7.2 |           5.04 → 7.77 |

The past-the-end case pays one more statement (the empty slice, then the count again and the last page), the price
of not counting first; every in-range page is one statement fewer.

`wdc-persistence-pglite` (`PgliteTransactionService`) is not adopted: the tests' `PglitePool` is a `ConnectionPool`
under the server's own `TransactionServiceImpl` (`AsyncLocalStorage`, one connection per transaction) so that the
PGlite runs exercise the same stack as PostgreSQL, Nest included; the library replaces the transaction service itself
with a single flow for the browser, where a concurrent request joins the running one. The standalone build keeps
its memory backend.

## Final structure

- `backend/domain`: per subject (`customer/`...) the bean, its criteria, the repository interface with its defaults
  object, the aggregate result types (`sale/sale_day_totals.ts`...) and the subject's rules; at the root, the shared
  pieces: `petshop_criteria.ts`, `repository_defaults.ts` (`fetchByKey`, `fetchAll`), `child_lists.ts`,
  `localized.ts` (`TRANSLATABLE`, `columnOf`, `localizedValue`), `version_stamp.ts`, `petshop-repo.ts`,
  `query_ambient.ts` (the `QueryAmbient` of both backends), `column_values.ts` (the enumerated columns' values).
- `backend/persistence`: `base/` (`SqlRepositoryBase`); per subject the typed tables
  (`en_*.ts`), `xxx_repository_impl.ts` and the owned lists' mappings; `collections/` + `tables.ts` + `table/` (the
  layouts the bulk seed load writes and the schema test checks); `migrations.ts` + `schema/`; `load-seed.ts`;
  `backend.ts`.
- `backend/memory`: `base/` (`MemoryRepositoryBase`, which adds the database to `QueryAmbient`; `tableIndex`); per
  subject `xxx_repository_impl.ts` and the
  mappings; `tables.ts` (`MemoryDb`, child tables), `journal.ts`, `backend.ts` (with the seed load).
- `backend/business`: `shared-data/` (per subject: projections, bean ↔ DTO, shared lookups; `memo`);
  `reports/` (the scope, the aggregates' merge in the scope's order, the reports and the dashboard).
- `backend/test/test/repositories`: the conformance suite (one file per subject, plus the aggregates).

## Framework gaps (phases 1–3, consolidated)

Each one was worked around in the pet shop and proposed for `wdc-cube-typescript/libs`; all thirteen are fixed in the
framework (branch `persistence-port`) and adopted in phase 4 (below), where each workaround's fate is listed.

1. **The root query's slice projects the rows it skips** (`JsonQuery.select` + `LIMIT`/`OFFSET`): cut over the key in
   a subquery before projecting, as `selectOrdered` does for collections (pet shop: `SqlRepositoryBase.slice`).
2. **No slice over a composite key**: the same cut with `(a, b) IN (...)` (pet shop: the stock levels' fetch).
3. **`parseJsonText` is slow** (2× `JSON.parse`, 4× in a bundle with `keepNames`): a fast path with `JSON.parse` when
   the projection has no `addDec` field (pet shop: `SqlRepositoryBase.fetchBeans`).
4. **No JSON field kind in `JsonQueryBuilder`**: `addJson(name, get, set, column)` reading the value as JSON (pet
   shop: `jsonText` + `json`, for unit hours, attachments, recipient keys).
5. **No list-of-values field over a child table**: `addValueListField` (`json_agg(column ORDER BY pos)`; memory: the
   child rows' values), so a list of keys is not one object per row (pet shop: `Campaign.recipientIds`).
6. **No ambient context for a static mapping** (a column getter receives only the table): a query context passed to
   the getters (language, reference day) (pet shop: `QueryScope` / `MemoryScope`).
7. **To-one relations are correlated subselects per row**, even for a 60-row table: render them as `LEFT JOIN` (or a
   lateral join) with the object built once (pet shop: names of small tables read apart; `/visits/1` keeps the cost).
8. **A bean field's join takes no criteria** (only collections carry one): accept the related entity's criteria and
   generate the `EXISTS` (pet shop: hand-made `EXISTS` with an alias of its own; memory: a criterion condition).
9. **`RelationKey` and missing rows**: a null foreign key builds `{}`, and a relation projected beyond its key loses
   the key when the joined row is missing: `null` for a null key, and the key kept from the column otherwise (pet
   shop: `relation?.id != null` tests; the purchase orders read the keys again).
10. **No `GROUP BY` in `Select`, and no aggregate over a mapping**: `Select.groupBy(...)` / `having(...)`, and an
    aggregate builder in both libraries (group keys and sums over the mapping's columns, with the criteria's
    conditions) (pet shop: `GroupedSelect`, and the memory aggregates grouped by hand).
11. **No positional diff of an owned list** (only delete-and-insert, which rewrites the translation columns): a
    `diffChildren` helper updating the changed positions, inserting the new and deleting the missing (pet shop: the
    visit events).
12. **No multi-row insert**: `insertInto(t).values(rows)` for the cascades and bulk loads (pet shop: child rows one by
    one; the seed loads through an `unnestTable`).
13. **The memory `IN` is a linear search per row** (`given.some(...)`): a `Set` for primitive values, the key's index
    for an `IN` on the key (pet shop: the catalog report reads the whole product list).
