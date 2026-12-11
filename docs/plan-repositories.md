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
   payments, visit events, cash movements, pet weights, customer phones, category relations), with delete-and-insert
   or diff of children, inside the request's transaction.
6. **Child tables instead of `jsonb`:** sale items, sale payments, visit services, visit events, cash movements,
   customer phones, pet weights, pet photos, category attributes and relations, campaign recipients, user units.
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
   became projections, `localized.ts` pieces that moved into the mappings.
