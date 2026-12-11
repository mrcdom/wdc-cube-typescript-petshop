# Plan: repositories following the WDC framework pattern

The data layer is rewritten to follow the pattern of the WDC framework (Java reference:
`wdc-cube-java/fontes/br.com.wdc.store/br.com.wdc.store.{domain,persistence}`; TypeScript port:
`wdc-cube-typescript/libs/framework-{domain,sql,memory,persistence}`). Today the data layer uses one generic
repository per backend, driven by field lists; entities are the flat API types; nested lists are stored as `jsonb`.

## Decisions (approved by the owner)

1. **Domain beans.** `backend/domain` gets its own entity classes with declared relations — foreign keys as nested
   beans (`Pet.customer: Customer`, `Visit.pet: Pet`) and collections as lists (`Customer.pets: Pet[]`,
   `Sale.items: SaleItem[]`). The API contract types (`CustomerRow`, `SaleSummary`...) stay in `shared/api` as DTOs;
   resources convert bean → DTO.
2. **Framework repository interface only.** Each `XxxRepository extends Repository<Xxx, XxxCriteria, K>` from
   `wdc-framework-domain`: `count`, `fetch(criteria, offset, limit)`, `fetchPage`, `fetchById(id, projection)`,
   `newProjection()`, `insert`, `update(newBean, oldBean, projection)`, `insertOrUpdate`, `delete(criteria)`. The
   criteria carry the projection (`withProjection`), as in Java. Our `list`/`save`/`create` go away; reading beyond
   `RowCap` is done by paging, or by a specific, documented repository method when a report needs it.
3. **One implementation per entity, per backend:** `XxxRepositoryImpl` in `backend/sql` (extends `SqlRepositoryBase`,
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
- **Bases:** `SqlRepositoryBase` (`sources/backend/sql/src/base`) and `MemoryRepositoryBase`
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
`// TEMPORARY: subject not converted yet`; so do `SqlBackend.open`, `MemoryBackend.open`, the memory `MAPPINGS`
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

### 2. SQL (`sources/backend/sql/src/<entity>/`)

- **Typed tables**: `en_customer.ts` (`class EnCustomer extends Table`, `EN_CUSTOMER`, `SQ_CUSTOMER`; columns in
  upper case, names as in the DDL) and one per child table (`en_customer_phone.ts`, with `POS`).
- **`customer_repository_impl.ts`**: `class CustomerRepositoryImpl extends SqlRepositoryBase<Customer,
CustomerCriteria, number> implements CustomerRepository`, top to bottom:
  1. `static readonly QUERY` (`JsonQueryBuilder`): alias, bean and table factories, `setOrdering`,
     `setProjectionCheck`; the fields (`addI64`/`addStr`/`addBit`/`addEnm`...; dates through `isoDate`/`isoMinute`,
     translatable text through `translated([t.NAME, t.NAME_PT, t.NAME_IT])`, `jsonb` through `jsonText`/`json`, derived
     values as expressions); then `lazy(qb => ...)` with the relations: `addBeanField` with the join, the child's
     `applyConditions(cq)` and the `RelationKey`; `addBeanListField` with the join and the child's conditions; owned
     lists through their `XxxMapping.QUERY` (no repository: `customer_phone_mapping.ts`).
  2. `static checkProjection`, `static orderingOf(t, criteria: unknown)` (unknown criteria: by key).
  3. The conditions section: `static applyConditions(cq)` (for the mappings that filter a collection of this entity),
     `static conditions(t, criteria)`, and the private `ApplyConditions` class (`CriterionTranslator.and` of one
     `translate` per criterion field, the `anyOf` groups).
  4. The repository: `newProjection`/`fetchById` delegate to the defaults; `count` → `countWhere`; `fetch` →
     `fetchBeans` + `slice` (and `RowCap`); `insert` (`nextval`, the non-empty fields, `setTranslated(..., true)`,
     `insertChildren`); `update(new, old, projection)` (`Repository.changed` per field, `setTranslated(..., false)`,
     `replaceChildren` when the list is projected and changed); `delete` (refuses empty criteria,
     `deleteChildrenWhere` before the rows).
- The subject's layout in `sql/src/collections` stays (the seed loading and the schema test read it).

```ts
static readonly QUERY: JsonQuery<Customer, EnCustomer> = new JsonQueryBuilder<Customer, EnCustomer>()
  .setAlias('c')
  .setBeanFactory(() => new Customer())
  .setTableFactory((alias) => EN_CUSTOMER.as(alias))
  .setOrdering((t, criteria) => CustomerRepositoryImpl.orderingOf(t, criteria))
  .addI64('id', (b) => b.id, (b, v) => (b.id = v), (t) => t.ID)
  .addStr('createdAt', (b) => b.createdAt, (b, v) => (b.createdAt = v), (t) => isoMinute(t.CREATED_AT))
  .addEnm('situation', (b) => b.situation, (b, v) => (b.situation = v), 'active', parseSituation,
    (t) => situationExpr(t, QueryScope.current().day))
  .lazy((qb) => {
    qb.addBeanField('unit', (b) => b.unit, (b, v) => (b.unit = v), UnitRepositoryImpl.QUERY,
      (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
      (key) => key.addI64('id', (t) => t.UNIT_ID));
    qb.addBeanListField('pets', (b) => b.pets, (b, v) => (b.pets = v), PetRepositoryImpl.QUERY,
      (cq) => cq.where(cq.getChildTable().CUSTOMER_ID.eq(cq.getSuperTable().ID), PetRepositoryImpl.applyConditions(cq)));
  })
  .build();
```

### 3. Memory (`sources/backend/memory/src/<entity>/`)

The same class shape over `MemoryRepositoryBase`, with `MemoryQueryBuilder`:

- `.setTable(MemoryScope.source((db) => db.tables.customers))` (child tables: `db.child('customer_phones')`); the
  fields read the stored row (`r.unitId`, translatable through `translated(r, 'name')`, values through `addField`);
  relations with `{ parent, child }` joins (indexed) and `MemoryRelationKey`; the conditions section is
  `static applyConditions(qb)` registering the criteria (`addCriterion`, `addCriterionCondition`), called from
  `.lazy((qb) => CustomerRepositoryImpl.applyConditions(qb))`: a collection of this entity in another mapping filters
  with it.
- The repository: queries inside `this.inScope(() => QUERY.fetch(criteria, projection, offset, limit))`; writes on
  `this.db.tables.x` (`insert`, `patch` with the changed fields) and the cascade helpers on `this.db.child(...)`.
- Remove the collection from `memory/src/queries` (`MAPPINGS`, `BridgedName`).

### 4. Wiring

`SqlBackend.open` and `MemoryBackend.open` create `new XxxRepositoryImpl(executor | db, context)`; `PetshopRepo` types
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

## Final structure

- `backend/domain`: per subject (`customer/`...) the bean, its criteria, the repository interface with its defaults
  object, the aggregate result types (`sale/sale_day_totals.ts`...) and the subject's rules; at the root, the shared
  pieces: `petshop_criteria.ts`, `repository_defaults.ts` (`fetchByKey`, `fetchAll`), `child_lists.ts`,
  `localized.ts` (`TRANSLATABLE`, `columnOf`, `localizedValue`), `version_stamp.ts`, `petshop-repo.ts`.
- `backend/sql`: `base/` (`SqlRepositoryBase`, `QueryScope`, `GroupedSelect`); per subject the typed tables
  (`en_*.ts`), `xxx_repository_impl.ts` and the owned lists' mappings; `collections/` + `tables.ts` + `table/` (the
  layouts the bulk seed load writes and the schema test checks); `migrations.ts` + `schema/`; `load-seed.ts`;
  `backend.ts`.
- `backend/memory`: `base/` (`MemoryRepositoryBase`, `MemoryScope`); per subject `xxx_repository_impl.ts` and the
  mappings; `tables.ts` (`MemoryDb`, child tables), `journal.ts`, `backend.ts` (with the seed load).
- `backend/resources`: `shared-data/` (per subject: projections, bean ↔ DTO, shared lookups; `memo`);
  `reports/` (the scope, the aggregates' merge in the scope's order, the reports and the dashboard).
- `backend/test/test/repositories`: the conformance suite (one file per subject, plus the aggregates).

## Framework gaps (phases 1–3, consolidated)

Each one worked around in the pet shop; the proposal is for `wdc-cube-typescript/libs`.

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
    one; the seed has its own `jsonb_to_recordset` statement).
13. **The memory `IN` is a linear search per row** (`given.some(...)`): a `Set` for primitive values, the key's index
    for an `IN` on the key (pet shop: the catalog report reads the whole product list).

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

### 2. SQL (`sources/backend/sql/src/<entity>/`)

- **Typed tables**: `en_customer.ts` (`class EnCustomer extends Table`, `EN_CUSTOMER`, `SQ_CUSTOMER`; columns in
  upper case, names as in the DDL) and one per child table (`en_customer_phone.ts`, with `POS`).
- **`customer_repository_impl.ts`**: `class CustomerRepositoryImpl extends SqlRepositoryBase<Customer,
CustomerCriteria, number> implements CustomerRepository`, top to bottom:
  1. `static readonly QUERY` (`JsonQueryBuilder`): alias, bean and table factories, `setOrdering`,
     `setProjectionCheck`; the fields (`addI64`/`addStr`/`addBit`/`addEnm`...; dates through `isoDate`/`isoMinute`,
     translatable text through `translated([t.NAME, t.NAME_PT, t.NAME_IT])`, `jsonb` through `jsonText`/`json`, derived
     values as expressions); then `lazy(qb => ...)` with the relations: `addBeanField` with the join, the child's
     `applyConditions(cq)` and the `RelationKey`; `addBeanListField` with the join and the child's conditions; owned
     lists through their `XxxMapping.QUERY` (no repository: `customer_phone_mapping.ts`).
  2. `static checkProjection`, `static orderingOf(t, criteria: unknown)` (unknown criteria: by key).
  3. The conditions section: `static applyConditions(cq)` (for the mappings that filter a collection of this entity),
     `static conditions(t, criteria)`, and the private `ApplyConditions` class (`CriterionTranslator.and` of one
     `translate` per criterion field, the `anyOf` groups).
  4. The repository: `newProjection`/`fetchById` delegate to the defaults; `count` → `countWhere`; `fetch` →
     `fetchBeans` + `slice` (and `RowCap`); `insert` (`nextval`, the non-empty fields, `setTranslated(..., true)`,
     `insertChildren`); `update(new, old, projection)` (`Repository.changed` per field, `setTranslated(..., false)`,
     `replaceChildren` when the list is projected and changed); `delete` (refuses empty criteria,
     `deleteChildrenWhere` before the rows).
- The subject's layout in `sql/src/collections` stays (the seed loading and the schema test read it).

```ts
static readonly QUERY: JsonQuery<Customer, EnCustomer> = new JsonQueryBuilder<Customer, EnCustomer>()
  .setAlias('c')
  .setBeanFactory(() => new Customer())
  .setTableFactory((alias) => EN_CUSTOMER.as(alias))
  .setOrdering((t, criteria) => CustomerRepositoryImpl.orderingOf(t, criteria))
  .addI64('id', (b) => b.id, (b, v) => (b.id = v), (t) => t.ID)
  .addStr('createdAt', (b) => b.createdAt, (b, v) => (b.createdAt = v), (t) => isoMinute(t.CREATED_AT))
  .addEnm('situation', (b) => b.situation, (b, v) => (b.situation = v), 'active', parseSituation,
    (t) => situationExpr(t, QueryScope.current().day))
  .lazy((qb) => {
    qb.addBeanField('unit', (b) => b.unit, (b, v) => (b.unit = v), UnitRepositoryImpl.QUERY,
      (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
      (key) => key.addI64('id', (t) => t.UNIT_ID));
    qb.addBeanListField('pets', (b) => b.pets, (b, v) => (b.pets = v), PetRepositoryImpl.QUERY,
      (cq) => cq.where(cq.getChildTable().CUSTOMER_ID.eq(cq.getSuperTable().ID), PetRepositoryImpl.applyConditions(cq)));
  })
  .build();
```

### 3. Memory (`sources/backend/memory/src/<entity>/`)

The same class shape over `MemoryRepositoryBase`, with `MemoryQueryBuilder`:

- `.setTable(MemoryScope.source((db) => db.tables.customers))` (child tables: `db.child('customer_phones')`); the
  fields read the stored row (`r.unitId`, translatable through `translated(r, 'name')`, values through `addField`);
  relations with `{ parent, child }` joins (indexed) and `MemoryRelationKey`; the conditions section is
  `static applyConditions(qb)` registering the criteria (`addCriterion`, `addCriterionCondition`), called from
  `.lazy((qb) => CustomerRepositoryImpl.applyConditions(qb))`: a collection of this entity in another mapping filters
  with it.
- The repository: queries inside `this.inScope(() => QUERY.fetch(criteria, projection, offset, limit))`; writes on
  `this.db.tables.x` (`insert`, `patch` with the changed fields) and the cascade helpers on `this.db.child(...)`.
- Remove the collection from `memory/src/queries` (`MAPPINGS`, `BridgedName`).

### 4. Wiring

`SqlBackend.open` and `MemoryBackend.open` create `new XxxRepositoryImpl(executor | db, context)`; `PetshopRepo` types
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

### What remains of the bridge (phase 3)

- SQL: `repository.ts` (`SqlRepository`, exported, no longer instantiated), `sql-conditions.ts`, `stored-row.ts`,
  `CRITERIA` in `tables.ts` and the `criteria` of each `collections/*.ts` layout (the layouts themselves stay: the
  seed loading and the schema read them).
- Domain: `repositories.ts` (`PetshopRepository`, `SequencedRepository`), used only by `SqlRepository`.
- The reports (`report_table.ts`, `report_mapping.ts`, dashboard) already read through the repositories, but still
  page whole collections (`fetchAll`) and aggregate in the resource.
