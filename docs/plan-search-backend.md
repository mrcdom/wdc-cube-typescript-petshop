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

## Phase 4 in detail: analytics

The dashboard and the reports read the sales and the visits through aggregates (today the SQL repositories'
`totalsByDay`, `paymentTotals`, `productTotals` and the report readers). They move behind a domain reader,
`PetshopRepo.analytics` — the index when the backend's search side has the facts (Elasticsearch), SQL otherwise
(`none`, and the browser: Orama has no aggregates and the 20 000 sales do not fit it) — with the same answers.

**The facts:** a `sales` index — one document per sale (unit, cash register, seller and customer with their names,
status, date and time, total, the payments' methods and amounts as a nested list, the items as a nested list: kind,
product or service, its category (and the category's ancestors, for a tree's totals), quantity, price, discount,
revenue) — and a `visits` index — one per visit (unit, pet, customer, professional, the services and their categories,
status, start and end, price). Kept in step after each write of sales, payments, cash registers, visits and the renames
they denormalize, as the other indexes.

**The readers over the framework's `aggregate`:** totals by day (`Group.day`, `date_histogram`), by payment method
(over the nested payments), product totals (over the nested items: quantity, revenue, lines, the first sale), visits
by status, service category, professional and day; `sumOf` where a measure adds fields; distinct customers by
`countDistinct`; and a new report, **top products within each category** (a top-N within a top-N: `per`), offered in
the reports' list in the three languages. Exports of sales (`SaleExport`) read the index by `stream`.

**Tests:** the dashboard and every report against SQL (the oracle is the SQL path's answer for the same data) in the
backend projects with Elasticsearch, over several periods and units, and after writes (a sale paid and cancelled, a
visit done and cancelled) the analytics follow.

### Phase 4 as built: what changed from the above

- **The reader:** `PetshopAnalytics` (domain, `PetshopRepo.analytics`) has the reads the dashboard, the reports and the
  export use: `saleTotalsByDay`, `salePaymentTotals`, `saleProductTotals`, `saleCategoryTotals`,
  `topProductsByCategory`, `saleCount`, `saleRows` (the export), `visitCountsByDay`, `visitServiceLines` and
  `visitedPetsByBreed`. Over SQL, `SqlAnalytics` (persistence) hands each to the repositories' aggregates, unchanged,
  and the two new ones are aggregates of `SaleRepository` too. Over the index, `SearchAnalytics` (search) makes one
  `aggregate` each. The search side has the facts only when built with `facts` (`elasticSearch` does; `oramaSearch`
  does not), and then `SearchReaders.analytics` is present; without it the backend opens `SqlAnalytics`.
  `DashboardGetImpl`, `REPORTS`, `filteredSales` (the list's sum) and `SaleExportImpl` read through it. The stock's
  aggregate (`stock-value`) and the small projections (the day's visits, the occupancy, the next visits, the alerts,
  the campaigns, the names) stay on SQL: they are rows, not sums over the facts.
- **The facts:** `sales`: the export's row (the unit, the cash register, the seller and the customer with their names,
  sort keys and folded search texts, the status, `at`, the total, the item count), `day` (a date, what `Group.day`
  groups by), the items and the payments as nested lists. `visits`: the unit, the pet with its customer, breed and size
  (today's, as SQL joins them), the professional, `start`/`end`, `day`, the status, the first service and the service
  lines as a nested list. `at` and `start` are keywords: their ranges are the text's, as SQL's over the minute.
  - **An element says again what its aggregate groups by:** an aggregate over a nested list reads only the elements'
    fields, so each item holds the sale's unit and customer, the product's category and top category, its revenue
    (`price × quantity − discount`) and its line (`sale key × 1 000 000 + position`: the first line of a group is a
    `min`); each service line holds the visit's unit and the pet's size.
  - **The product and the method criteria are on the document**, as keyword lists (`productIds`, `methods`), not on
    the nested lists: a clause over a nested list is said again inside the aggregation over it, and `bought-together`
    sums every item of the sales that have the product.
  - **No `sumOf`:** no measure adds fields (the revenue subtracts the discount; it is stored per item).
  - **No service categories in the visits:** the reports map the services to their categories from the service list,
    as before.
- **The aggregates over the index:** by day `Group.day('day')` (a `date_histogram`), with the unit and the seller under
  it; over the nested payments by method; over the nested items (the items of products: a nested clause the
  aggregation says again) by unit and product, by top category with `countDistinct` of the customers (exact), and
  the top-N within each top category by `per` (exact: every group read, then cut, as SQL's `row_number()`). Over the
  visits by day and first service, over the nested lines by unit, service and size, and `countDistinct` of the pets per
  breed. The keys with few values are bounded (`groupsPerKey`: units 64, sellers 512, methods 16, first services 256,
  categories 128, breeds 1 024, products 8 192): read by `terms`, and read again by the composite aggregation when a
  key passes its bound. The product totals went from 25 to 15 ms (90 days) with the bounds. The rows are sorted in
  SQL's order, and the null groups SQL has no row for are mapped as SQL does (a sale without a seller is seller 0).
- **The new report** `top-products` ("best sellers"): the top categories (the root of the product's category path,
  `categoryRoots`) by revenue, up to 8 (the seed has 6), each with its distinct customers in its name, and within each
  the 5 products of most revenue, as a tree. Over SQL it is the framework's aggregate with `per` too, the top category
  an inline `CASE` of the tree (tens of categories). The screen shows it in a new tab of the reports (`top`), on the
  tree tab (`TreeTab`, treemap and detail table): the report table and the tree tab are generic, so no new view.
- **The export** reads `saleRows(criteria, order, first)` (the index by `stream`: a point in time, `search_after`, in
  the order of the sort keys, the ties by key; SQL reads the rows and sorts them in the service, as before, by the
  domain's `util/sort`, moved from the business's `query.ts`), `saleCount` and the paid sum by `saleTotalsByDay`. One
  criteria over the scope's units (`unitId in`) instead of one read per unit: the ties are by key, so the rows are the
  same.
- **Keeping the facts in step:** new reports `sales` and `visits` (their writes and deletes), `userNames` (a seller
  renamed), `productCategories` (a product moved to another category) and `categoryParents` (a category moved: the top
  category of its products); the sales follow `unitNames` and `customerNames` too, and the products written that are no
  longer there (their items lose their category); the visits follow `pets` (size, breed, customer). The Orama side
  receives the keys and has nothing to do with them.
- **One index version for the five indexes:** the version now hashes the sales' and the visits' mappings too, so this
  phase builds all five again under new names.
- **Tests:** `test/search/analytics-over-index.test.ts` (PostgreSQL + Elasticsearch only) asks an API over the index
  and an API over SQL on one database the same requests — the dashboard and twelve reports in seven scopes (periods
  from `today` to `6m`, the whole scope and single units), eleven exports (orders, filters, searches, every sale) —, and
  again after a sale paid and cancelled, a visit scheduled, done and cancelled, a customer, a seller and a unit renamed
  and a product moved to another top category. The new report is checked on every backend
  (`campaigns-actions.test.ts`) against an oracle of the paid sales read one by one; the tab in
  `presentation-test/reports.test.ts`. Over PostgreSQL the tests build the Elasticsearch indexes once per file with
  the template database and clone them for each store (`indices.clone`), as the store copies the database: building
  the five for every store, with the projects side by side, timed out three Nest + Elasticsearch tests.
- **Measured** (the in-process API, a warm median of 15 requests, 5 for the sorted export; the seed's 20 107 sales and
  24 575 visits; PostgreSQL 19 and Elasticsearch 9.5.7 in local containers, the same database):

  | Request                               | PostgreSQL | PostgreSQL + Elasticsearch |
  | ------------------------------------- | ---------: | -------------------------: |
  | `/dashboard?period=30d`               |      27 ms |                      27 ms |
  | `/dashboard?period=90d`               |      40 ms |                      36 ms |
  | `/reports/sales-by-seller?period=90d` |       8 ms |                       7 ms |
  | `/reports/catalog?period=90d`         |      41 ms |                      38 ms |
  | `/reports/top-products?period=90d`    |      73 ms |                      17 ms |
  | `/reports/service-revenue?period=6m`  |      13 ms |                       4 ms |
  | `/sales/export?period=90d`            |     120 ms |                     124 ms |
  | `/sales/export?sort=customerName:asc` |     276 ms |                     294 ms |

  The dashboard and the catalog spend most of their time in SQL's projections and the product names; the export in
  the rows themselves (up to 20 000), on either side. The full rebuild from PostgreSQL: products 0.6 s, customers
  0.35 s, pets 0.2 s, sales 1.35 s, visits 0.7 s — 3.2 s for the five (1.2 s for the three before).

- **Open:** the full rebuild deletes the documents of the rows no longer there by a `terms` of every key, which takes
  up to 65 536 keys (`index.max_terms_count`): past that many sales or visits it needs another way (a rebuild
  generation, or an index swapped by alias).

## Phase 5 in detail: the self-contained build, and the documentation

The framework now answers aggregates on Orama (wdc-cube-typescript #104), so the browser can run the whole search
side: Orama beside PGlite, in the service worker and in the page (the disk build).

- **The browser host** (`backend/worker`) creates the API with `oramaSearch(...)`. The indexes are built in memory
  from PGlite after the database opens (`ready`), **in the background**: until they are ready, the readers answer over
  SQL (the same answers), so the first screen does not wait for them; the host logs the time each index took.
- **The facts on Orama** (`sales`, `visits`) only if the browser's budget allows: measure the heap and the build time
  in Chrome with and without them (the framework measured about 60 MB for 20 000 lean sales in Node). If the facts fit
  (a total heap of the search side well under 150 MB and a background build of a few seconds), `PetshopRepo.analytics`
  reads Orama in the browser too; otherwise the browser's analytics stay on SQL — decided by the numbers, recorded.
- **Orama's slow spots** measured in the earlier phases (the product facets with no filter, ~185 ms; the pet facets,
  ~46 ms): the facets that count one value at a time move to one `aggregate` (terms) where the engine is Orama — or
  everywhere, if the answers stay the same — and are measured again.
- **The writes in the browser** keep the indexes in step as on the server (after the commit, in memory); the demo's
  restore rebuilds them.
- **Documentation:** `docs/search.md` — the search side of the pet shop: the read model and why, the documents, the
  sync, the engines and modes (server: Elasticsearch or none; browser: Orama), what each screen reads, the limits
  (Orama's memory, the index versions, the rebuild), the measurements of every phase; the README's architecture and
  run sections (the compose's `search` profile, `PETSHOP_ES_URL`, the test projects); the glossary's new terms.

**Tests and proof:** the presentation tests and the backend suite unchanged and green; the self-contained builds (served
and disk) in a real browser: the lists, facets, suggestions, dashboard and reports answer from Orama (a log or a probe
shows which engine answered), the counts equal the SQL path's, writes followed by the lists, the memory and timing
numbers.

### Phase 5 as built: what changed from the above

- **The browser host** (`browser-host.ts`) creates the API with `oramaSearch()` and `searchInBackground`. The
  persistence backend starts without waiting for the index. Until the build ends, `#open` gives the repos the SQL
  readers, and the after-commit flushes put their keys in `HeldChanges`. The build reads PGlite through a repo whose
  statements each take their own turn (`SqlDatabase.serve`), so a request waits at most one statement. A statement
  outside a turn would have joined the request's transaction, and a build awaited inside the request's after-commit
  would have deadlocked the single session. At the end the held keys are indexed. Then, with nothing awaited between
  the last check and the switch, the repos opened from then on read the index. A restore during the build starts it
  again from the beginning; a restore after it builds again in the background. Without `searchInBackground` (Nest,
  the tests) the start waits, as before. The host logs each build (`onSearchBuilt`); `demo.search()` and
  `GET /_demo/state` (`search: { engine, facts, state, indexes, ms }`) are the probe of which engine answers.
  `SearchBackend` gained `engine` and `facts`, and `ready`/`rebuild` answer each index built (`IndexBuilt`: name,
  documents, ms). Tested by `test/search/index-built-in-background.test.ts` (PGlite + Orama). It holds the build
  back, compares eight requests with the API over SQL while building, after the build and after a restore, and checks
  a product renamed during the build.
- **The facts on Orama: no**, by the numbers. In Chrome (the service worker's heap after a collection, by CDP), with no
  search side 9 MB; with the three lists' indexes 107 MB, built in 1.7 s; with the facts too 316 MB, built in 5.8 s
  (sales 2.25 s, visits 1.6 s). The facts alone take about 210 MB, past the budget, so `BROWSER_FACTS = false`, and
  the browser's analytics stay on PGlite. In Node the same build took 195 MB and 1.5 s for the lists and 600 MB and
  6 s with the facts. With `oramaSearch({ facts: true })`, the analytics' oracle test
  (`analytics-over-index.test.ts`: the dashboard, twelve reports in seven scopes, eleven exports, and again after the
  writes) passed on PGlite + Orama.
  - **For that, the moments' ranges moved to numbers:** Orama refuses a range over a keyword (`at`, `start`). The
    sales and the visits gained `minute`, the minutes since 1970 of the text (`text_minute.ts`). The criteria's values
    are converted (`EsCriterionTranslator.translate`'s converter); a day alone becomes the half minute before its
    first, so every operator answers as SQL's comparison of the texts. The index version changed: Elasticsearch builds
    its five indexes again.
- **The panels' per-value counts** go through `CountEachRepository.countEach(criteria, cases, group?)`, on the three
  list readers. Each case is the value's condition alone; each count is that of the criteria and the case together.
  SQL makes one count per case, the statements of before. The index makes one `terms` aggregate grouped by the field
  `group` names, the criteria's conditions read once. Measured, not everything gained:
  - **filtered counts** (`Measure.filtered`, one per case) were slower on Orama: the framework matches each condition
    by a search that reads every document it matches (the six species: 52 ms, against 0.2 ms of counts);
  - **ranges** (the price buckets) answered no faster grouped: Orama 37 / 37 ms, Elasticsearch 2.9 ms counted / 9.2 ms
    grouped, under a search;
  - **a unit's stock statuses** (the nested levels' elements) were no faster either: 29 / 31 ms on Orama, 1.9 / 1.6 ms
    on Elasticsearch;
  - **a document's field** (`terms`) gained: the species 21 → 5.6 ms on Orama (2.2 → 1.2 ms on Elasticsearch), the
    units 7.7 → 2.7 ms.

  So the pets' species and sizes, the customers' units and the products' statuses of every unit (the totals'
  `status`) are grouped; the price buckets, a unit's statuses and the situations stay counts. `alert` is `low` +
  `out_of_stock` (the criterion is `status <> 'ok'`), one count fewer. The panels on Orama in Node (median of 9,
  before → after): `/products/facets` 10 → 11 ms, `?unit=1` 21 → 17 ms, `?q=racao` 275 → 165–190 ms; `/pets/facets`
  1 → 3 ms, `?q=silva` 67 → 17 ms; `/customers/facets` 11 → 6 ms, `?q=silva` 37 → 18 ms. On Elasticsearch, 5 to 8
  ms each. The earlier "185 ms without a filter" was no longer there before this change (10 ms): the framework's Orama
  had become faster. What stays slow is the text search, read once per count that is left.

- **In Chrome, the two self-contained builds** (served by `python -m http.server` on `build/`, and `build-disk/index.html`
  opened from the disk) as ana. The product list was searched (`beef`: 314), ordered by the unit's stock and filtered
  by a status (below the minimum: 17, as its facet said), with the facets and the suggestions. Also the customers
  (`silva`: 79) and the pets (`labrador`: 22) with their panels, the dashboard and the reports. A product was renamed,
  then found by the list: 211 ms for the first list after the write (Orama's stale index rebuilt), 33 ms the next.
  Twelve requests answered while the index was building (SQL, after a restore) and after it (Orama). The answers were
  the same, byte for byte, in both builds. The disk build: 126 MB of heap after a collection, the indexes in 2.5 s.
- **Documentation:** `docs/search.md` (the read model, the layers, the documents, the sync and the background build,
  the engines and modes, the panels, the limits, the measurements of every phase); the README (the search side in
  both distributions, the compose's `search` profile, `PETSHOP_ES_URL`, the test projects); the glossary's terms.
- **Open:** the first read after a write on Orama rebuilds that index from its documents (a framework choice: Orama
  3.1 loses documents when removals and insertions alternate). The text search on Orama is still the panels' cost
  (165–190 ms for the products' panel with a search). On a loaded machine, some tests over Elasticsearch went past
  the 60 s limit: two in one full run of PostgreSQL + Elasticsearch, one in a run of Nest + PostgreSQL +
  Elasticsearch. Each passed when run again, so their time failed, not their answers.

## Closing the open points

After phase 5, the open points are taken in one round (the framework's in a PR of its own):

1. **The documents' memory** (about 100 MB of heap for the three list indexes in the browser): each document keeps
   only what the screens search, filter, order and show from the index; what a row shows and the index does not need
   comes from SQL by key (as the pets' rows already do). Measured again in Chrome.
2. **Old Elasticsearch indexes, and the rebuild's cleanup:** each logical index is an **alias** over a physical index
   (`petshop-products` → `petshop-products-<version>-<stamp>`). A rebuild (a new version, a demo restore) fills a new
   physical index, moves the alias in one atomic `_aliases` call and deletes the old one — no index left to drop by hand,
   and no cleanup by a `terms` of every key (the 65 536 keys limit).
3. **The Nest server with Elasticsearch down:** the server boots anyway, the lists answer over SQL, and the search side
   is built in the background (phase 5's mechanism), retrying with a backoff until Elasticsearch answers.
4. **A failure to index after the commit:** a transactional outbox. The keys a write touches go to a table in the same
   transaction (`search_outbox`); after the commit they are indexed and their rows deleted; what fails stays and is
   retried (with a backoff, and at the boot), so no change is lost, not even across a restart.
5. **Orama** (framework): the folded patterns no longer scan every value, and a write no longer rebuilds the whole
   index of its kind on the next read.

### Closing the open points — as built (items 1 to 4)

1. **The documents slimmed.** The products' documents lost the line (×3), the supplier's name, the minimums (the
   totals' and each level's) and the search texts of the name (×3), the SKU and the EAN; the customers' the CEP, the
   address, the phones (the folded text stays), the unit's name and the search texts of the name, the CPF and the
   e-mail; the pets' the sex, the names of the customer, the species (×3) and the breed (×3) and the name's search text.
   A text the document still holds as it is (a name, a SKU, an EAN, a CPF, an e-mail) is searched on its own `fold`
   subfield; the category's, the customer's, the species' and the breed's names stay only folded (and as sort keys).
   The three search repositories read the slice's keys and the total from the index and the rows from SQL by key, with
   the projection asked for (`rowsByKey`; the product's unit by `stockOf`, the customer's situation on the criteria's
   day; a projection of the key alone reads no SQL), so the business layer did not change and the answers are the SQL
   repository's. The oracle tests are unchanged and green. **Measured in Chrome** (the served build, the service
   worker's heap after a collection by CDP, three runs, against phase 5's build): 102 MB → 75.5 MB (the search side's
   share about 93 → 66 MB, −29 %); the build 1.75–1.83 s → 1.63–1.78 s. Nine requests answered the same byte for byte
   on both builds.
2. **Aliases on Elasticsearch.** `elasticSearch` resolves each logical index to an alias (`<prefix><kind>`), and an
   `IndexStore` (`index_store.ts`; `ElasticIndexStore`) builds over physical indexes `<prefix><kind>-<version>-<stamp>`:
   `check` (the alias over this version), `fresh` (a new physical index and an executor that writes into it: the
   framework's `executor` option of `createIndex` and `bulk`), `publish` (one `_aliases` call: `add` the alias,
   `remove_index` the old), `discard` (a build that failed), and `sweep` (the physical indexes of the prefix no alias
   points at, of the five kinds: older versions, the names of before the aliases, a failed build; nothing else). A
   start builds an index missing, empty or of another version; a restore builds all five anew; both sweep at the end.
   The indexers' `rebuild` became `writeAll(repo, executor?)`, which answers the keys written, and the `terms` of every
   key is gone: on Orama (no store) the backend deletes the documents absent by reading the index's keys only when it
   holds more documents than the keys (`dropAbsent`, a `stream` by id; Orama refuses the index's order). The tests
   clone the template's physical index under the store's alias and delete every index of their prefix;
   `elastic-aliases.test.ts` checks an alias of an older version rebuilt, the leftovers swept (an unrelated index
   kept), a restore's swap and a restart that builds nothing. No test index was left behind.
3. **The server with Elasticsearch down.** The server's start no longer fails with the search side: a build that
   fails sets the state `failed`, logs, and goes on in the background (`#buildInBackground`, phase 5's mechanism, now on
   any host), retried with a backoff (`searchRetry`, 1 s doubled up to 60 s; one promise across the attempts, so
   `searchBuilt` waits for the success). Meanwhile the repos read SQL (the readers open only when the state is
   `ready`, on every host) and a restore restarts the build. A restore's build that fails on the server goes the same
   way. `index-down-at-start.test.ts` starts the Nest application with a search side over `http://127.0.0.1:9` (a
   client without its own retries), compares four requests with an API over SQL, writes, sees the build retried at
   least three times, then lets the run's index answer: the state becomes `ready`, the outbox empty, the write found.
   With the client's defaults, each refused attempt takes about 8 s (its own retries).
4. **The transactional outbox.** Migration 7 creates `search_outbox` (`id`, `collection`, `key` as text, `attempts`,
   `due_at`, `error`; no unique key). `SqlRepositoryBase.changed` became async and writes the rows through the
   repository's executor, in the write's transaction (`SearchOutbox`, one per request's repo), and asks for a drain
   after the commit. The backend drains (`OutboxDrainer.drain`): the rows due, up to 5 000 at a time, in one `changed`, then deleted;
   a failure counts the attempt, puts `due_at` off by the backoff and schedules a retry (a timer, `unref`'d, which
   drains every row). The request waits for its drain (read-your-own-write) unless the index is not ready (the build
   drains at its end) or, on one session, a drain that takes turns runs (then one more after it). The start drains
   every row (a restart, another process). The seed's load empties the table. `WrittenKeys` and `HeldChanges` are
   gone: the background build's held keys are the outbox's rows. `search-outbox.test.ts`: a failing index write leaves
   the rows (one attempt counted) and the retry indexes them; a rolled-back transaction leaves none; a new backend over
   the same database indexes the rows an earlier one left. The background build's test checks the outbox too.

**Tests:** `pnpm test` 917 passed, 6 skipped (the API base 37, the presentation 400, PGlite 253, Nest + PGlite 104 + 2
skipped, PGlite + Orama 123 + 4 skipped); with PostgreSQL 19 and Elasticsearch 9.5.7, one project at a time,
PostgreSQL 243, Nest + PostgreSQL 104 (2 skipped), PostgreSQL + Elasticsearch 126 (1 skipped), Nest + PostgreSQL +
Elasticsearch 104 (2 skipped).

**Open:** the outbox's drains are per process (two servers may index a row twice, harmlessly, and see each other's
retries only at their next commit or start); Elasticsearch down delays the server's start by the client's retries
(about 8 s with its defaults). Both closed below.

### Minor points — as built

1. **The products' panel with a search on Orama.** Measured first, each read of `GET /products/facets?q=racao` timed
   alone (PGlite + Orama, Node): the total 0.7 ms, each of the five price buckets about 1 ms, and each of the three
   aggregates — the categories, the tags (`distinctValues`) and the totals' statuses (`countEach` grouped) — 21–22 ms.
   Inside each aggregate, 20 ms is the executor's search of every document matched (`OramaExecutor.search` matches
   them again with no limit for the aggregations: Orama's search returning the 1 583 ids), against 0.5 ms for the count
   of the same criteria. That cost is the framework's (wdc-persistence-orama), not changed here; the pet shop's part
   was asking it three times. `ProductListRepository.panelOf(criteria, { fields, options, cases, group })` reads the
   facets that share the list's criteria together: over the index one `distinctValuesOf` with the totals' `status`
   among the fields (one search, the documents matched once); a unit's statuses (its nested level) are counted, as
   before; SQL reads each one apart (`distinctValues`, `countEach`). `ProductFacetsGetImpl` asks it for the facets
   whose own filter is not set — no category, no tag, no stock filter: their criteria are the list's — and the others
   apart, as before. Median of 9: `/products/facets?q=racao` 68 → 29 ms, `?q=racao&unit=1` 57 → 36 ms,
   `/products/facets` 7.1 → 5.4 ms; on Elasticsearch the same within the noise (5.7 / 6.2 ms). The answers are the
   same: the common suite's facets on every backend project.
2. **The start with Elasticsearch down.** Each start and full build (`PetshopSearchBackend.ready`, `rebuild`) first
   runs the side's probe (`PetshopSearchOptions.probe`); `elasticSearch` probes with `client.info` with no retries of
   the client's and a 2 s timeout (`probeTimeoutMs`), so a cluster down fails the start at once and the background
   build retries with the backoff as before (each retry probes too). `index-down-at-start.test.ts` now uses the
   client's defaults and times two starts over the ready database: without a search side 21 ms, with the index down
   14 ms (bounded: under 2 s more); with the probe left out, 7.7 s.
3. **The outbox across processes.** Migration 8 adds `claimed_until`. A drain claims rows in one statement
   (`UPDATE search_outbox SET claimed_until = now() + lease WHERE id IN (SELECT id … WHERE free AND due ORDER BY id
LIMIT n FOR UPDATE SKIP LOCKED) RETURNING …`, its own short transaction): another process skips the rows locked
   and, once committed, finds them leased. It indexes them, deletes them; a failure releases them (`attempts + 1`,
   `due_at` by the backoff, `claimed_until` null); a process that stopped mid-drain leaves a lease that expires (60 s).
   A commit's drain claims its own rows (`SearchOutbox` keeps the ids `INSERT … RETURNING` gave) and, if another
   process claimed some, waits for it (polling every 20 ms, up to the lease): the request still reads its own write.
   On the server a sweeper (`searchOutbox.sweepMs`, 5 s; skipped while a drain runs) drains the rows due of any
   process; a fresh row (never attempted) is left a second to its commit's drain, a failed one is taken when due. With
   a sweeper the retries of a failure are the sweepers' — of every process, this one too — so a process whose index
   writes fail does not keep its rows to itself; without one (the browser, where one page holds the database), a timer
   of the page's, as before. The start and the end of a build drain every row free. `PersistenceBackend.close()` (and
   Nest's shutdown, `AppModule.onApplicationShutdown`) stops the sweeper, the retries and a background build's waits.
   `search-outbox.test.ts`, on PostgreSQL: two backends over one database with steps of 25 and sweeps every 20 ms
   drain 600 rows left side by side — each key indexed once, both took some — then 20 writes through both side by side,
   each indexed once and each request reading its own write; and a failure of one (its index writes failing) indexed by
   the other's sweeper, both ways. The PGlite tests are unchanged but for the retry, now the sweeper's.

4. **Elasticsearch down after the start.** Before, each write's drain waited for the client's own retries: 9.3 s for
   the first write, 7.5 s for each next one. Now `elasticSearch` runs the readers and the drains over a child of the
   client with no retries and a 5 s timeout (`requestTimeoutMs`); the full builds keep the client's own (they probe
   first). A cluster out of reach fails a request at once with `OfflineException` (the framework's translation of
   the client's `ConnectionError`, `TimeoutError`, `NoLivingConnectionsError`). `PersistenceBackend` marks the side
   **`down`**, a fourth `SearchStatus.state` (`DemoSearchState` too), when a drain's write fails so. A read does the
   same through the readers' guard (`offline_guard.ts`: a proxy whose rejected answers are checked; the read itself
   fails, since SQL cannot answer an index-ordered page in its place).
   - **Down:** the repos read SQL (the readers open only when `ready`, as at a failed start). The commits do not
     drain, their rows wait. The sweeper (without one, the backoff's timer) probes (`SearchBackend.probe`, optional:
     Orama has none).
   - **Back:** when the probe answers, the side is `ready` again and every row is drained (`all`, the due times of the
     failures ignored).
   - **What the person sees:** while down, their write is saved and read back at once over SQL, and the lists answer
     as without a search side. Read-your-own-write holds: through the index while up, through SQL while down.

   `index-down-after-start.test.ts` (PGlite and PostgreSQL, with Orama or Elasticsearch as the run's side) builds the
   side, then sends its writes and probe to `http://127.0.0.1:9` (a client with its defaults). It checks:
   - two writes under 500 ms (28 ms and 3 ms) and the state `down`;
   - five requests equal to an API over SQL;
   - the probes repeated, still down;
   - after recovery: the outbox empty, `ready`, the lists over the index equal to SQL, and a next write read back after
     its own commit.

5. **The pets' panel in one search.** `PetListRepository.panelOf(criteria, counts)` takes each count with its cases
   and group. Over the index: one `distinctValuesOf` with a field per group, each case's count its value's. Over SQL:
   each `countEach`. `PetFacetsGetImpl` asks it for the facets whose own filter is not set; a facet whose filter is set
   is counted apart, as before. The oracle (the common suite's facets) is green on every project. Median of 9, Orama:
   - `/pets/facets?q=a` (most pets) 83 → 42 ms;
   - `/pets/facets` 3.0 → 1.5 ms;
   - `?q=silva` 3.1 → 1.7 ms.

   On Elasticsearch, 4–6 ms before and after (`?q=a` 4.5 → 4.1 ms).

6. **A read that meets the index down answers.** The guard's failure still marks the side `down` and rejects with the
   engine's error; `ApiImpl.run` catches it for a `GET` (`isOffline`, now in the domain: `search_offline.ts`) and
   executes the action once more over `ServerSession.reopened()` — the same session over a repo opened anew, which
   reads SQL now that the side is down. The whole action runs again rather than the one read falling back to the SQL
   repository: the pets' list by name and the customers' by name are ordered by the index only (`orders`), and over
   SQL the action orders in memory — so the answer is the one an API without a search side gives, request for request.
   A write is not run again (its transaction failed); none reads the index today. Measured (`index-outage.test.ts`):
   `/products?q=racao&unit=1&sort=stock:desc` 100–112 ms on Orama and 68 ms on Elasticsearch, `/pets?q=labrador`
   64–71 ms, `/customers?q=silva&sort=name:asc` 68–85 ms, each answering 200 with SQL's page (before: the request
   failed).
7. **A cluster that hangs bounds a write to 500 ms** (`searchOutbox.waitMs`). `OutboxDrainer.committed` races its drain against the
   budget; past it, the request answers, the side becomes **`degraded`** (a fifth state, in `SearchStatus` and
   `DemoSearchState`): the repos read SQL and the commits do not wait. The writer's own repo reads SQL from its commit
   on (`Lagging`: a repo opened before the commit, read after it, would otherwise read the index without the write).
   The late drain's statements switch to taking turns with the requests once the request answered (`#handOff`: on one
   PGlite session they would otherwise join the next request's transaction). When it ends, `#settle` drains every row
   free — again while commits leave more — and only then sets `ready`; it fails out of reach (the request's timeout),
   `down`. The way back from `down` goes through `#settle` too: before, the side was `ready` before the rows written
   while it was down were drained, so a read in between missed them.
   - **The budget, measured first:** a healthy write on Elasticsearch took a median of 23 ms but 519 ms at the 90th
     percentile — `refresh: 'wait_for'` waits for the next refresh, every second. A budget under a second would have
     degraded the side on healthy writes, so the drains' bulks now refresh at once (`refresh: true`, on the last step of
     a drain only): median 27 ms, 90th percentile 40 ms, 43 ms at most. 500 ms is ten times that and a tenth of the 5 s
     timeout; a large drain (a unit created: every product) goes past it and is read over SQL until it ends.
   - **Tests:** a drain held by a gate — the write in 509–518 ms, `degraded`, a second write under 500 ms, the lists
     equal to SQL's with both writes, then caught up: the outbox empty, `ready`, the lists over the index; and a real
     Elasticsearch client against a socket that accepts and never answers (a 3 s timeout there) — the write in
     506–513 ms, `degraded`, then `down` after the timeout, the drain tried once. `index-follows-writes.test.ts` checks
     the index itself after each kind of write, so it waits for every drain (`waitMs` 60 s; `TestOptions.searchOutbox`).
8. **One passing error changes nothing.** A read through the guard and a drain's `changed` that fail out of reach are
   sent again once after 50 ms (`retriedOnce`, `TRANSIENT_RETRY_MS`) — unless the failure was a timeout, which waited its
   whole budget already (`isTransient`: offline and not `TimeoutError`). The second failure marks the side down. Test:
   one failing read and one failing drain leave `ready` (the write indexed after its own commit); two failing drains in
   a row mark it `down`, the write read back over SQL, and the side recovers at the next sweep.

**Tests:** `pnpm test` 922 passed, 8 skipped:

- the API base 37;
- the presentation 400;
- PGlite 253;
- Nest + PGlite 104 (+2 skipped);
- PGlite + Orama 128 (+6 skipped: the two-server tests need PostgreSQL).

With PostgreSQL 19 and Elasticsearch 9.5.7, one project at a time:

- PostgreSQL 243;
- Nest + PostgreSQL 104 (2 skipped);
- PostgreSQL + Elasticsearch 133 (1 skipped);
- Nest + PostgreSQL + Elasticsearch 104 (2 skipped).

The machine carried another load (a process of about 7 cores, not the suite's): the load stood at 25–38. At that load,
Nest + PostgreSQL + Elasticsearch with its default workers had the first test of each file past its 60 s (the file's
template database and indexes and the Nest start, 15 files side by side): 2, then 14 and 15 failures, every one a
`TestTimeoutError`; with `--maxWorkers=4` it passed whole. A first pass of PostgreSQL + Elasticsearch failed two tests
that the budget had exposed (fixed above: the writer's repo, and `ready` only after the rows left are drained). No
container, test index or database was left behind.

**Open:**

- An aggregate under a text search on Orama costs a search of every matched document (the framework's executor,
  above).
- A read against a cluster that hangs waits the request's timeout (5 s) before SQL answers it: the budget bounds the
  writes only.
- A read that meets the outage runs its action again (its reads before the failure are paid twice); the sale export
  streams its rows and a failure mid-stream is not run again.
- A late drain may outlive its backend's `close()` (its statements then fail on a closed pool and are logged; the rows
  stay in the outbox for the next start).

## Limits and open points

- **Orama's aggregates** (wdc-cube-typescript #104) answer the analytics as Elasticsearch does, but the browser holds no
  facts: the memory (phase 5 as built), so `PetshopRepo.analytics` is `SqlAnalytics` there.
- **Orama's memory:** measured in Chrome in phase 5, about 100 MB for the three lists' indexes and 210 MB more for the
  facts; the lists' documents slimmed when closing the open points: about 66 MB.
- **Patterns:** Orama refuses `like`/`containing` without a folded subfield; the mappings declare `fold` or `sort`
  subfields where the screens use folded patterns.
- **Elasticsearch in the tests:** the suites that need it run only with `PETSHOP_ES_URL` (as the framework's), so the
  default run stays PGlite + Orama.

## Decisions taken

1. The configuration is `search: 'none' | 'elastic' | 'orama'`; the Nest server uses `elastic` when `PETSHOP_ES_URL`
   is set, `none` otherwise; the self-contained build uses `orama`.
2. Phases 2 and 3 change the frontend (a facet panel, autocompletes): new actions and screens, in the three languages.
3. In the browser the analytics answer over SQL (PGlite): the facts are only on Elasticsearch (phase 4), and phase 5's
   measurement kept them out of the browser (316 MB with them, 107 MB without).
