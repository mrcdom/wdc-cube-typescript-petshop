# Plan: a search backend beside SQL (Elasticsearch, Orama in the browser)

Goal: show the persistence framework over a text base — word search, facets, autocomplete, aggregates, cursors and
streams — on the pet shop's real screens, with the same domain contract the SQL repositories answer.

## The shape

**SQL stays the source of truth; the search index is a read model.** The pet shop is transactional (a sale lowers the
stock and enters the cash register, a register closes, stock totals are kept in the same transaction, keys are unique,
pets belong to customers). A search engine has no transaction across documents, no join and reads a write only after a
refresh, so the writes stay in PostgreSQL and the index is written from it. This is how search engines are used in
practice, and it shows each engine doing what it is good at.

| Mode (configuration `search`) | Index                               | Where                                 |
| ----------------------------- | ----------------------------------- | ------------------------------------- |
| `none` (today)                | —                                   | everything over SQL                   |
| `elastic`                     | Elasticsearch 9 (`elasticExecutor`) | the Nest server, the tests with a URL |
| `orama`                       | Orama in memory (`oramaExecutor`)   | the self-contained build, the tests   |

The screens and the API do not depend on the mode: the business layer reads through the domain's contract
(criteria, projections, `distinctValues`, `aggregate`, `fetchAfter`, `stream`), and the mode chooses which repository
answers it. A feature that the index serves also works over SQL (the framework's SQL repositories answer the same
contract), so `none` keeps working and is the oracle of the tests.

## Projects

- **`sources/backend/search`** (`petshop-backend-search`): the documents and their mappings (`DocMappingBuilder`,
  one folder per subject), the indexers (SQL → documents) and the search repositories (`XxxSearchRepository`,
  implementing the domain's read interfaces). Depends on the domain and on `wdc-persistence-elastic`; never on the SQL
  persistence (the indexers read through the domain's repositories, with projections, so they do not know the tables).
- **Executors:** `wdc-persistence-elastic`'s `elasticExecutor` in a `./node` entry (kept out of the browser builds, as
  the persistence's `node_database`), `wdc-persistence-orama` in the browser entry.
- **`backend/persistence`**: the backend receives an optional search side (`PersistenceBackendOptions.search`) and
  opens the repo with the search repositories beside the SQL ones.

## Keeping the index in step

- **Full indexing:** after the seed loads (and on a demo restore), from SQL, by `stream`/`fetchAfter` with a large
  step, in `bulk`s of up to 10 000. In the self-contained build, at the database's opening, from PGlite.
- **After each write:** the implementations that write a subject register, in the request's transaction, the keys they
  touched; `transactions.afterCommit` reindexes them (one read by key, one `bulk`), with `refresh: 'wait_for'` so the
  next screen reads its own write. A failure to index is logged and leaves the key for the next full indexing; it never
  undoes the committed write.
- **The journal** (`demo_change`) already records the keys changed after the load; a check in the tests compares it
  with what was reindexed.

## Phases

Each phase ends with `pnpm format && pnpm typecheck && pnpm test`, the suites on PGlite + Orama and, with a URL, on
PostgreSQL 19 + Elasticsearch 9; and the self-contained build checked in the browser. One commit per phase.

1. **Infrastructure and the catalog's list.** The `search` project, the configuration, `docker compose` with
   Elasticsearch 9, the product document (name and category in the three languages, SKU, EAN, tags, price, cost,
   supplier, active, stock totals and status, with `words`, `fold` and `sort` subfields), full indexing and the sync
   after the catalog's and the stock's writes. `ProductQuery` over the index when the mode is not `none`: the same
   answers as SQL (the route test's oracle runs on both).
2. **The catalog's panel.** New actions over the same criteria: the facets of the list (`distinctValues` of category,
   tags, supplier and stock status, each without its own filter, with counts; price ranges by `Group.ranges`) and an
   autocomplete of names and SKUs. The product list's filter panel and search box use them (presenter, scope, view).
3. **Customers and pets.** Their documents (customer with phones, unit and situation; pet with customer, species and
   breed in the language), their lists over the index (the folded search of today, now `matchingWords`), the
   customer picker's autocomplete, and counts by species, unit and situation in the panels.
4. **Analytics.** Sales and visits as facts (one document per sale with its items as a nested list; one per visit).
   The dashboard and the reports over `aggregate`: periods by `date_histogram`, top products within each category
   (top-N within a top-N), revenue as `sumOf`, distinct customers. Exports of sales by `stream`.
5. **The self-contained build.** Orama in the service worker and in the page, built from PGlite at the opening, within
   a measured memory budget; the documents kept to what the screens search. Documentation: an architecture note
   (`docs/search.md`), the README, the glossary.

## Phase 1 in detail: the product list over the index

**The product document** (one per product; `products` index), written from SQL in the three languages:

| Field(s)                                                                          | From                                                                              | Used for                                                                                                                                                   |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `sku`, `ean`, `tags`, `price`, `cost`, `active`, `categoryId`, `supplierId` | the record                                                                        | filters, the row                                                                                                                                           |
| `name`, `line` × `en`/`pt`/`it`                                                   | the record read in each language (`repo.withLocale`), fallbacks applied           | the row in the request's language                                                                                                                          |
| `nameSort` × 3, `skuSort`, `categorySort` × 3, `supplierSort`                     | `sortKey` of the text as read (the SQL sort keys' rule)                           | the order, by code point (as SQL's `COLLATE "C"` over the keys)                                                                                            |
| `nameSearch` × 3, `skuSearch`, `eanSearch`, `categorySearch` × 3                  | `Words.fold` of the text as read (`wdc_fold`'s rule)                              | the search: `containingFolded(Words.fold(word))` on a `fold` subfield                                                                                      |
| `supplierName`                                                                    | the supplier                                                                      | the row                                                                                                                                                    |
| `levels: [{ unitId, quantity, minimum, status }]` (nested)                        | the stock levels, **one per unit** (a unit without a level: 0, 0, `out_of_stock`) | the unit's stock: filter by status (`nested`), order by quantity (`nested(...).asc('quantity', { where: unit, missing: 0 })`), the row's stock and minimum |
| `stockTotal`, `minimumTotal`, `status`                                            | the stored totals and their status                                                | the same, of every unit                                                                                                                                    |

The search reads each language through its own mapping (the `name` of the bean from `name_pt` for `pt-BR`...), as
SQL reads its translated columns; the row's stock and minimum come from the unit's element of `levels` (or the totals).

**Domain:** `PetshopRepo.productList` — the products as the list reads them (`fetch`, `fetchAndCount`, `count` of
`ProductCriteria`): the search repository when the backend has a search side, the SQL repository otherwise.
`ProductQueryImpl` (and the POS search) read it; nothing else changes.

**The search side** (`petshop-backend-search`): `SearchBackend` (the domain's interface: `open(repo)` → the readers;
`changed(collection, keys)`; `rebuild(repo)`), built over an `EsExecutor` (`elasticExecutor` in `./node`,
`oramaExecutor` in the browser entry). The persistence's backend takes it as an option and opens the repo with it.

**Keeping it in step:** the SQL repositories report their writes (`SqlRepositoryBase.changed(collection, keys)`):
products (insert, update, delete — the keys read before a delete by criteria), stock levels (their products), categories
and suppliers (their products, resolved at indexing). The first report in a transaction schedules one
`transactions.afterCommit` task, which reads the touched products from SQL and writes them in one `bulk` (a product no
longer found is deleted from the index), with `refresh: 'wait_for'`. A unit created reindexes every product (a level
per unit). The seed's load and the demo's restore rebuild the index. A failure is logged; the committed write stands.

**Tests:** a vitest project `PGlite + Orama` runs the backend suite with `search: 'orama'`, and with
`PETSHOP_ES_URL` a `PostgreSQL + Elasticsearch` one; the product route test's oracle (the list computed over every
row) checks the index's answers; a test checks the index follows each kind of write (product, stock movement and
count, sale paid and cancelled, purchase order received, category and supplier renamed, unit created, demo restored).

### Phase 1 as built: what changed from the above

- **`SearchBackend`** has `ready(repo)` besides `open`, `changed` and `rebuild` (create the index when missing, build
  it when empty: the server's start), and `changed(repo, changes)` takes the request's repo (the indexer reads SQL
  through it) and every key of the transaction at once (`SearchChanges`, by collection). A stock level's write reports
  its products (`changed('products', ...)`); a unit deleted reindexes every product too.
- **The flush:** each report asks for `afterCommit` (not only the first of a transaction): the first task to run
  takes every key of the request (`WrittenKeys`, one per request's repo) and the others find none. The service does not
  tell a rolled-back transaction, so "schedule once" would lose the keys of a request's later transaction; this way a
  rolled-back transaction's keys are read again at the request's next commit, which is harmless. The index's writes
  are serial in the search side, so two commits are indexed in their order.
- **The document** also holds `alert` (the totals' and each level's), so the `alert` criterion is a term like SQL's
  `status <> 'ok'`, and the levels carry `alert` and `status`.
- **The full indexing** reads the products by key in steps of 1 000 (`productId().in(...)`), not by `stream`: the SQL
  repositories' `fetchAfter`/`stream` page by offset anyway. Each step reads the record and the totals in English, the
  texts in Portuguese and Italian, and the levels; then a `bulk` of `save`s, the last one with `refresh: true`, and the
  documents of products no longer there deleted.
- **The window:** `max_result_window` is 50 000 (`PRODUCTS_MAX_RESULT_WINDOW`); a page past the last product answers
  nothing, as over SQL, also past the window (the total first).
- **Configuration:** no `search: 'none' | 'elastic' | 'orama'` value in the backend; the backend takes the search side
  (`PersistenceBackendOptions.search`), and who builds it chooses: Nest's `main.ts` with `PETSHOP_ES_URL` (and
  `PETSHOP_ES_INDEX_PREFIX`, `petshop-` by default), the tests with `PETSHOP_SEARCH` (`orama`, `elastic`). `docker
compose --profile search` adds Elasticsearch 9.5.7.
- **Tests:** the projects are `PGlite + Orama` (always) and, with `PETSHOP_PG_URL` and `PETSHOP_ES_URL`,
  `PostgreSQL + Elasticsearch` and `Nest + PostgreSQL + Elasticsearch`. Each store has its own search side (an Orama
  index, or Elasticsearch indices named after the store and deleted after the test), shared by the APIs over it.
  `test/search/index-follows-writes.test.ts` compares the list over the index with the list over SQL after each kind of
  write (also a product renamed in Italian, a product deleted and a level edited).

## Phase 2 in detail: the catalog's panel

The product list already offers a category tree and a tag cloud with counts, but the counts are fixed (every
product). The panel becomes faceted: each count is of the products the **other** filters select, so it reads "how many
I get if I add this one". And the search box suggests.

**Contract (`petshop-shared-api`, catalog):**

- `ProductFacetsGet` — `GET /products/facets`, the same filter fields as `ProductQuery` (unit, category, tags, price,
  stock, active, supplier, q), no order or page. Answers `{ total, categories: { id, count }[], tags: { tag, count }[],
stock: { status, count }[], prices: { min, max, count }[] }`. Each facet leaves its own filter out
  (`Criteria.without`); `categories` holds each category's own products (the presentation sums the descendants for the
  tree); `stock` the statuses of the unit's stock (or every unit's) plus `alert`; `prices` the buckets of a fixed list
  in the contract (`PRICE_BUCKETS`, in cents).
- `ProductSuggest` — `GET /products/suggest?q=…&unit=…`: up to 8 suggestions `{ kind: 'name' | 'sku', value, count }`
  for the search box: names (in the request's language) and SKUs that start with the text, then those that have it
  (the domain's `distinctValues` with `text`), over the active products of the unit's other filters.

**Domain and repositories:** `ProductListRepository` gains `distinctValues` (the domain's `DistinctValuesRepository`)
over `categoryId`, `tags`, `name` and `sku`, and keeps `count`. The search repository answers them with the
framework's `distinctValues` (Orama and Elasticsearch); the SQL repository with the framework's SQL `distinctValues`,
and the tags (a JSON list in SQL) by a statement of its own over `jsonb_array_elements_text`. The stock statuses and
the price buckets are counts (one per status, one per bucket), which every engine answers — Orama has no aggregates
and no distinct values inside a nested list.

**Presentation and views:** the list loads the facets beside the page (one more request, in parallel, the newest
winning); the tree shows each category's count with its descendants, the tag cloud the tag counts (a tag with none
greyed out, still removable when selected), the stock choice its counts, the price filter its buckets as quick picks
with counts; the search box offers the suggestions as the person types (debounced, the newest winning; Enter or a
click applies). Messages in the three catalogs. Presentation tests over the in-process API.

**Tests:** the facets and the suggestions against an oracle computed over every row (the route test's pattern), on
SQL, PGlite + Orama and PostgreSQL + Elasticsearch: each facet without its own filter, in each language.

### Phase 2 as built: what changed from the above

- **`PRICE_BUCKETS`** are disjoint, both ends included, in cents (up to R$ 19,99; 20–49,99; 50–99,99; 100–199,99;
  200–600), within the list's price filter; a quick pick sets the price filter to the bucket.
- **`ProductSuggest`** takes the list's other filters (unit, category, tags, price, stock, supplier) besides `q`, and
  always reads the active products. The names and the SKUs are merged by rank (starts with the text, then has it), the
  names first within a rank.
- **`ProductListRepository.distinctValues`** answers `PRODUCT_DISTINCT_FIELDS` (`categoryId`, `tags`, `name`, `sku`)
  and refuses any other. On SQL, `name` and `sku` go through the framework's `distinctValues`. `categoryId` goes
  through `aggregate`, because the mapping reads the category as a relation. `tags` has a statement of its own
  (`product_distinct_values.ts`). On the index, the name (each language's) and the SKU gained a `fold` subfield: an
  index built before needs a rebuild.
- **The facets** run as twelve reads side by side: the total, two domains, four stock counts and five bucket counts.
  Categories and tags leave their own filter out with `Criteria.without`. The stock and the price facets build the
  criteria again with the facet's value in its place.
- **Presentation:** the list asks for the facets only when the filters or the unit change, not the page, the size or
  the order. A failure drops the counts, and the panel falls back to the catalog's counts; the grid is untouched. The
  search box is a dedicated child (`ProductSearchBoxPresenter`). It asks for suggestions 250 ms after the last key
  (2 characters at least), and each key, an applied search or Escape silences the older answers. The highlighted
  option is view state.
- **The Elasticsearch index carries its version** (`petshop-products-<hash of its mapping and settings>`): this
  phase's `fold` subfields change the mapping, which cannot change in place, so a server boots onto a new index,
  created and filled from SQL; the old one is dropped by hand.

## Phase 3 in detail: customers and pets

The two lists (`GET /customers`, `GET /pets`) read through `PetshopRepo.customerList` and `PetshopRepo.petList`, as
the products do: the index when there is a search side, SQL otherwise, with the same answers. Today both sort some
fields in memory (names and CPF in the Portuguese order, pet count, unit name; the pets' relation names): over the
index every order of the contract is the index's.

**The customer document** (`customers` index): id, name, CPF, e-mail, the phones (a list), the unit (id and name),
created at, balance, pet count, the referrer's id, marketing; sort keys (`sortKey`) of name, CPF and unit name; search
texts (`Words.fold`) of name, CPF, e-mail and each phone. **The situation is not stored**: it depends on the reference
day (`CustomerCriteria.on(day)`), so it changes with the days, not with writes. The document keeps what it is
computed from — the balance and the last activity (the latest of the non-cancelled visits of its pets, the paid sales
and the registration, as `situationExpr` reads them) — and the repository turns a situation into conditions on them for
the day: `debtor` is `balance < 0`; `active`, `balance >= 0` and the last activity on or after the day minus
`INACTIVE_AFTER_DAYS`; `inactive`, the rest. The row's situation is computed the same way from the two values read.
Ordering by situation orders by the same rule (the repository's order of the three; an order term that the index cannot
express may fall back to SQL, documented).

**The pet document** (`pets` index): id, name, size, sex, birth, the customer (id and name), the species (id, name ×3)
and the breed (id, name ×3); sort keys of the pet's, the customer's, the species' and the breed's names in each
language; search texts of the same.

**Searches** keep today's meaning on every engine (each word a folded substring of one of the texts,
`containingFolded`), so the lists answer as over SQL.

**Panels** (new actions, the catalog's pattern, each facet without its own filter): `CustomerFacetsGet` — the
situations (on the day) and the units; `PetFacetsGet` — the species and the sizes. The screens show the counts in their
filters. The customer picker (sales, schedule) reads the customer list, now over the index.

**Keeping them in step:** customers — their writes and phones, their pets (count), the visits (last activity) and the
sales (last activity, balance) of their pets and themselves, a unit renamed; pets — their writes, their customer
renamed, a species or a breed renamed.

**Tests:** the routes against an oracle over every row (each order field both ways, each filter, the search, the
facets, in each language and on several reference days) in every backend project; the index follows each kind of
write; presentation tests of the panels.

### Phase 3 as built: what changed from the above

- **The activity is a list of days, not the last one.** A visit scheduled ahead is the latest activity, but SQL's
  `situationExpr` reads only the activity up to the reference day. So the customer document keeps the days of the
  non-cancelled visits of their pets and of the paid sales (`activity: [{ day }]`, nested, each day once), the
  registration's day (`createdDay`) and the balance. On a day D: `debtor` is `balance < 0`. `active` is `balance >= 0`
  and either `createdDay >= D - INACTIVE_AFTER_DAYS` or an activity day in `[D - INACTIVE_AFTER_DAYS, D]` (a `nested`
  range). `inactive` is the rest. The row's situation is computed the same way (`customerSituationOf`). Without
  `CustomerCriteria.on`, the day is the request's today, as SQL's query ambient.
- **The customer document holds the whole row** (also the CEP and the address), so the list answers in one read, as
  the products do. The phones are searched in one folded text, the phones separated by a space (a word never holds
  one).
- **Ordering by the situation** reads the three situations one after the other: a count each, then the slice cut
  across them, each part in the order of the other terms. This works only when the situation is the first term. The
  list repositories say which orders they answer (`CustomerListRepository.orders`, `PetListRepository.orders`). Over
  the index, every term (the situation only first). Over SQL, the customers' `CUSTOMER_ORDER_FIELDS` and none for the
  pets. Any other order takes today's path: every filtered row from SQL, sorted in the service. With an index, that is
  only the situation after another term.
- **The pet document holds what the list searches and orders by** (and the sex): the names, the size and its rank,
  the birth, the customer, the species and the breed in the three languages. The index gives the page's keys and the
  total. The rows come by key from SQL (`petRowsOf`, as before), because the photos, the weighings, the coat and the
  allergies are not worth Orama's memory.
- **The writes report what each document depends on** (`SearchKeys`, typed per report: the species' keys are texts):
  `customers` (a customer written; a pet created, moved or deleted, its old and new customer; a visit written or
  deleted, its pet's customer; a sale written or deleted, its old and new customer); `customerNames` (their pets);
  `pets`; `unitNames` (their customers); `species` and `breeds` renamed (their pets). A key that a write is about to
  lose (a row deleted, a relation moved) is read before it (`SqlRepositoryBase.changedOf`), only with a search side.
- **The facets are counts**, one per value: a few values, which every engine answers, so no `distinctValues`.
  `CustomerFacets` has the total, the three situations on today and every unit (by name, a count of 0 kept).
  `PetFacets` has the total, every species (by its name in the language) and the four sizes.
- **The customers' screen gained a unit filter** (`clf` in the address, `CustomersKeys.unitFilter`: the shell's unit
  is another thing), its choices from the facets. The situation, unit, species and size choices show their counts. A
  failure drops the counts, never the list. The customer picker (sales, schedule) still reads `CustomerQuery` by name,
  so it reads the index too.
- **One index version for the three indexes** (`indexVersion` hashes the three mappings): a change to any of them
  builds them all again under new names. The tests' cleanup deletes the three.
- **Measured** (the in-process API, a warm median of 15 requests, the seed's 2 400 customers and 3 600 pets; PGlite
  and Orama in Node, PostgreSQL 19 and Elasticsearch 9.5.7 in local containers). On SQL, an order by a name reads every
  filtered row and sorts it in the service; on an index, every order is the index's.

  | Request                                           | PGlite | PGlite + Orama | PostgreSQL | PostgreSQL + Elasticsearch |
  | ------------------------------------------------- | -----: | -------------: | ---------: | -------------------------: |
  | `/customers?sort=name:asc`                        |  11 ms |           5 ms |      11 ms |                       5 ms |
  | `/customers?q=silva`                              |  19 ms |           4 ms |      17 ms |                       5 ms |
  | `/customers?situation=inactive&sort=balance:desc` |  58 ms |           3 ms |      44 ms |                       4 ms |
  | `/customers?sort=situation:asc,name:asc&page=40`  |  41 ms |          12 ms |      34 ms |                       7 ms |
  | `/customers/facets?q=silva` (1 + 3 + 3 counts)    |  86 ms |          25 ms |      30 ms |                       7 ms |
  | `/pets?sort=name:asc`                             |  24 ms |           8 ms |      20 ms |                       5 ms |
  | `/pets?q=labrador`                                |   7 ms |           7 ms |      10 ms |                       7 ms |
  | `/pets?species=cat&sort=customerName:asc`         |  10 ms |           3 ms |      10 ms |                       6 ms |
  | `/pets/facets?q=silva` (1 + 6 + 4 counts)         |  28 ms |          46 ms |      19 ms |                       8 ms |

  The index's pages include the rows read by key from SQL (the pets) or not (the customers). Orama's facets of the
  pets are its slowest answer: eleven searches, each a folded `*text*` pattern over every document.

## Limits and open points

- **Orama has no aggregates** (`aggregate` is refused by name). In the browser, phase 4 answers over SQL (PGlite) —
  the mode chooses per feature — unless the framework gains aggregates in its Orama executor (computing the groups in
  memory, as it already counts `distinctValues`), which would be a framework change of its own. To decide before
  phase 4.
- **Orama's memory:** about 7 MB per thousand short documents, 5 000 per index by default. Products (5 000), customers
  (2 400) and pets (3 600) fit with lean documents; the 20 000 sales do not, so the sales stay on SQL in the browser.
  To measure in phase 5.
- **Patterns:** Orama refuses `like`/`containing` without a folded subfield; the mappings declare `fold` or `sort`
  subfields where the screens use folded patterns.
- **Elasticsearch in the tests:** the suites that need it run only with `PETSHOP_ES_URL` (as the framework's), so the
  default run stays PGlite + Orama.

## Decisions taken

1. The configuration is `search: 'none' | 'elastic' | 'orama'`; the Nest server uses `elastic` when `PETSHOP_ES_URL`
   is set, `none` otherwise; the self-contained build uses `orama`.
2. Phases 2 and 3 change the frontend (a facet panel, autocompletes): new actions and screens, in the three languages.
3. In the browser the analytics answer over SQL (PGlite) for now; Orama aggregates in the framework are revisited
   before phase 4.
