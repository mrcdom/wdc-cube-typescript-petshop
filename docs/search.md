# The search side

The pet shop shows the persistence framework over a text base — word search, facets, autocomplete, aggregates,
cursors and streams — on its real screens, with the same domain contract the SQL repositories answer. This note says
how it is built and why; the plan and the phases' records are in [plan-search-backend.md](plan-search-backend.md).

## A read model of SQL

**SQL stays the source of truth; the search index is a read model written from it.** The pet shop is transactional (a
sale lowers the stock and enters the cash register, a register closes, stock totals are kept in the same transaction,
keys are unique, pets belong to customers). A search engine has no transaction across documents, no join, and reads a
write only after a refresh. So every write goes to PostgreSQL (PGlite in the browser), in its transaction, and the
index follows after the commit. A failure to index is logged and never undoes the committed write.

The screens and the API do not know the engine. The business layer reads through the domain's contract (criteria,
projections, `distinctValues`, `aggregate`, `fetchAfter`, `stream`); the backend chooses which repository answers:

| `PetshopRepo` reader | What reads it                                                | With a search side                        | Without |
| -------------------- | ------------------------------------------------------------ | ----------------------------------------- | ------- |
| `productList`        | the catalog's list, its panel and search box, the POS search | `ProductSearchRepository`                 | SQL     |
| `customerList`       | the customers' list and panel, the customer picker           | `CustomerSearchRepository`                | SQL     |
| `petList`            | the pets' list and panel                                     | `PetSearchRepository` (the rows from SQL) | SQL     |
| `analytics`          | the dashboard, the reports, the sales list's sum, the export | `SearchAnalytics`, with the facts only    | SQL     |

Every feature the index serves also works over SQL, with the same answers: the SQL path is the oracle of the tests.

## The layers

- **Domain** (`backend/domain`): `SearchBackend` (`open`, `ready`, `changed`, `rebuild`; `engine`, `facts`), the
  readers (`SearchReaders`), what the writes report (`SearchKeys`, `SearchChanges`), a build's report (`IndexBuilt`) and
  where the side stands (`SearchStatus`, `DemoControl.search`). `CountEachRepository.countEach` is the panels' "how
  many of each value" (below). Nothing names an engine.
- **Persistence** (`backend/persistence`): `PersistenceBackendOptions.search` opens the repos with the readers; the
  repositories report the keys they write (`SqlRepositoryBase.changed` → `WrittenKeys`, one per request), flushed after
  the commit. With `searchInBackground` (the browser) the index is built after the start, not waited for (below).
- **Search** (`backend/search`): one folder per subject — the document and its mapping (`DocMappingBuilder` of
  `wdc-persistence-elastic`), the entries read in a language, the indexer (SQL → documents, through the domain's
  repositories, never the tables) and the search repository. `PetshopSearchBackend` holds the indexes, serialises their
  writes and times their builds. `oramaSearch()` (main entry: Orama in memory, `wdc-persistence-orama`) and
  `elasticSearch()` (`./node` entry: the Elasticsearch client, kept out of the browser builds).
- **Hosts**: Nest's `main.ts` builds `elasticSearch` when `PETSHOP_ES_URL` is set; the browser host
  (`backend/worker/browser-host.ts`, the service worker and the disk build's page) builds `oramaSearch`; the tests pick
  by `PETSHOP_SEARCH`.

## The documents

| Index       | One per  | Holds                                                                                                                                        | Engines                     |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `products`  | product  | the row in the three languages, sort keys and folded search texts, the stock of each unit (nested `levels`) and the totals                   | Elasticsearch, Orama        |
| `customers` | customer | the whole row, the phones, the unit, the balance and the activity days (the situation is computed for the day asked)                         | Elasticsearch, Orama        |
| `pets`      | pet      | what the list searches and orders by (names, size, birth, customer, species and breed in three languages); the rows are read from SQL by key | Elasticsearch, Orama        |
| `sales`     | sale     | the export's row, `day`, `minute`, the items and the payments (nested, each element with what its aggregates group by)                       | Elasticsearch (the "facts") |
| `visits`    | visit    | the unit, the pet with its customer, breed and size, the professional, `day`, `minute`, the service lines (nested)                           | Elasticsearch (the "facts") |

- **Texts** order by sort keys (`sortKey`: SQL's collation rule as code points) and are searched on folded subfields
  (`Words.fold`, `containingFolded`), each word a folded substring — the meaning SQL's `wdc_fold` gives them.
- **Moments** (`at`, `start`: `YYYY-MM-DDTHH:MM` texts) are compared over `minute`, the minutes since 1970 of the text
  (`text_minute.ts`): a day alone (`2026-12-04`) becomes the half minute before its first, so every comparison answers
  as SQL's over the texts. A range over a keyword is the text's on Elasticsearch, but Orama compares only numbers and
  dates.
- **One version for every index** on Elasticsearch: the names carry a hash of all the mappings and settings
  (`petshop-products-<version>`). A release that changes one builds them all again under new names at the boot; the old
  ones are dropped by hand.

## Keeping the index in step

- **The writes report what each document depends on** (`SearchKeys`): a product written (and a stock level's product,
  a category or supplier renamed, a unit created); a customer (its record, phones, pets, the visits and sales of the
  activity); a pet (and its customer, species or breed renamed); a sale, a visit, a seller renamed, a product moved to
  another category. A key a write is about to lose (a row deleted, a relation moved) is read before it.
- **After each commit** the first after-commit task of the request takes every key reported (`WrittenKeys`), reads the
  documents touched from SQL and writes them in one `bulk` (`refresh: 'wait_for'`): the next screen reads its own
  write. The index's writes go one at a time, in the commits' order.
- **Full builds**: at the start when an index is empty (`ready`), after the seed's load and a demo restore
  (`rebuild`), by steps of 1 000 keys.

### In the browser: built in the background

Orama lives in memory, so the indexes are built from PGlite each time the host starts (a page opened, the service
worker started again by the browser after it stopped it when idle). The build does not hold the first screen:

1. The backend starts (migrations, seed check) and answers at once; `demo.search()` says `building`.
2. Until the build ends, every repo reads SQL — the same answers — and the keys written meanwhile are held
   (`HeldChanges`).
3. The build's statements take turns with the requests, one statement at a time (`SqlDatabase.serve`: PGlite is one
   session; a request waits for one statement, never for the whole build, and never joins its reads).
4. At the end the held keys are indexed, and the repos opened from then on read the index (`ready`). A restore builds
   it again the same way. The host logs each build (`[pet shop] search index (orama) ready in 1745 ms: products 5000 in
810 ms, …`), and `GET /_demo/state` answers `search: { engine, facts, state, indexes, ms }`: the probe of which engine
   answers.

`test/search/index-built-in-background.test.ts` holds the build back and checks each step: SQL answers the lists,
panels, suggestions and dashboard while building, a write made meanwhile is in the index at the end, the answers stay
the same after, and a restore goes through `building` again.

## Engines and modes

| Where                      | Search side                                                  | The lists | The analytics |
| -------------------------- | ------------------------------------------------------------ | --------- | ------------- |
| Nest, `PETSHOP_ES_URL` set | `elasticSearch` (with the facts)                             | the index | the index     |
| Nest, no `PETSHOP_ES_URL`  | none                                                         | SQL       | SQL           |
| Browser (served and disk)  | `oramaSearch()`, built in the background, without facts      | the index | SQL (PGlite)  |
| Tests, `PGlite + Orama`    | `oramaSearch()`, waited for at the start                     | the index | SQL           |
| Tests, `… + Elasticsearch` | `elasticSearch`, an index per store (cloned from the file's) | the index | the index     |

`docker compose --profile search` adds Elasticsearch 9.5.7 (see the README).

**The facts in the browser** were measured in Chrome (below): the three lists' indexes cost about 100 MB of the
worker's heap and build in 1.7 s; the sales and the visits would add about 210 MB and 4 s — past the browser's budget
(the search side well under 150 MB) — so the browser's dashboard and reports stay on PGlite (`BROWSER_FACTS`). Orama
answers them the same (`oramaSearch({ facts: true })`: the analytics' oracle test passed on it).

## The panels: counts of each value

A panel counts each value of a filter under the other filters (each stock status, price bucket, species, size, unit,
situation). `countEach(criteria, cases, group?)` asks them in one call: each case is the value's condition alone, each
count that of the criteria and the case together. Over SQL, one count per case. Over the index, with `group` (the cases
are the values of a field of the document), one aggregate grouped by it (`terms`): the criteria's conditions — a folded
`*text*` search over every document, on Orama — are read once instead of once per value. The pets' species and sizes,
the customers' units and the products' statuses of every unit go that way; the price buckets, a unit's stock statuses
(elements of the nested levels) and the customers' situations stay counts: grouped, they answered no faster (measured
below, on Orama and on Elasticsearch). A filtered count per case (`Measure.filtered`) was slower on Orama: it reads
every document its condition matches.

## Limits

- **Orama's memory**: in Chrome, about 9 KB of heap per document of the lists on average (~98 MB for the 11 000), and
  about 4.7 KB per sale or visit (~210 MB for the 44 000 facts). The index lives in each host: a second tab of the disk
  build does not hold one (one tab holds the database), and the service worker builds it again after each restart.
- **A write makes the next read slower on Orama**: the framework never removes a document from Orama (Orama 3.1's index
  of numbers loses documents when removals and insertions alternate); an overwrite marks the index stale and the next
  search builds it again from the documents it keeps. The first product list after a product's write took 211 ms in
  Chrome (33 ms the next one).
- **The index versions** (Elasticsearch): a mapping change builds every index again under new names; the old ones are
  dropped by hand.
- **The full rebuild deletes the documents of rows no longer there by a `terms` of every key**, up to 65 536
  (`index.max_terms_count`): past that many sales or visits it needs another way (a rebuild generation, or an index
  swapped by alias).
- **Orama refuses** `like`/`containing` without a folded subfield, ranges over keywords and Painless scripts: the
  mappings declare `fold` and sort subfields, and the moments' numbers, where the screens need them.

## Measurements

Every phase measured on the developer's machine (shared, so the numbers carry noise): the in-process API, warm medians;
the seed's 5 000 products, 2 400 customers, 3 600 pets, 20 107 sales and 24 575 visits; PostgreSQL 19 and
Elasticsearch 9.5.7 in local containers.

**Phase 3 — customers and pets** (median of 15):

| Request                                           | PGlite | PGlite + Orama | PostgreSQL | PostgreSQL + Elasticsearch |
| ------------------------------------------------- | -----: | -------------: | ---------: | -------------------------: |
| `/customers?sort=name:asc`                        |  11 ms |           5 ms |      11 ms |                       5 ms |
| `/customers?q=silva`                              |  19 ms |           4 ms |      17 ms |                       5 ms |
| `/customers?situation=inactive&sort=balance:desc` |  58 ms |           3 ms |      44 ms |                       4 ms |
| `/customers?sort=situation:asc,name:asc&page=40`  |  41 ms |          12 ms |      34 ms |                       7 ms |
| `/pets?sort=name:asc`                             |  24 ms |           8 ms |      20 ms |                       5 ms |
| `/pets?q=labrador`                                |   7 ms |           7 ms |      10 ms |                       7 ms |
| `/pets?species=cat&sort=customerName:asc`         |  10 ms |           3 ms |      10 ms |                       6 ms |

**Phase 4 — analytics** (median of 15, 5 for the sorted export):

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

The full rebuild from PostgreSQL into Elasticsearch: products 0.6 s, customers 0.35 s, pets 0.2 s, sales 1.35 s, visits
0.7 s.

**Phase 5 — the panels, before and after `countEach`** (Node, median of 9; before: one count per value):

| Request                     | PGlite + Orama before |      after | PostgreSQL + Elasticsearch after |
| --------------------------- | --------------------: | ---------: | -------------------------------: |
| `/products/facets`          |                 10 ms |      11 ms |                             7 ms |
| `/products/facets?unit=1`   |                 21 ms |      17 ms |                             7 ms |
| `/products/facets?q=racao`  |                275 ms | 165–190 ms |                             8 ms |
| `/pets/facets`              |                  1 ms |       3 ms |                             6 ms |
| `/pets/facets?q=silva`      |                 67 ms |      17 ms |                             8 ms |
| `/customers/facets`         |                 11 ms |       6 ms |                             5 ms |
| `/customers/facets?q=silva` |                 37 ms |      18 ms |                             8 ms |

The pieces, grouped or counted (Orama / Elasticsearch, under a text search): the six species 21 / 2.2 ms counted, 5.6
/ 1.2 ms grouped; the four units 7.7 / 2.0 ms counted, 2.7 / 1.4 ms grouped; the price buckets 37 / 2.9 ms counted, 37 /
9.2 ms grouped by ranges; a unit's three statuses 29 / 1.9 ms counted, 31 / 1.6 ms grouped over the nested levels. On
Orama without a search, a filtered count per case read 52 ms for the six species where the counts read 0.2 ms.

**Phase 5 — the browser** (Chrome, the worker's heap after a collection, by CDP; the host's log):

| Served build (service worker) | JS heap | Build of the indexes                                 |
| ----------------------------- | ------: | ---------------------------------------------------- |
| no search side                |    9 MB | —                                                    |
| products, customers, pets     |  107 MB | 1.7 s (products 0.8 s, customers 0.6 s, pets 0.35 s) |
| the same and the facts        |  316 MB | 5.8 s (… and sales 2.25 s, visits 1.6 s)             |

PGlite's memory is apart (about 72 MB of array buffers in every case). The disk build (the page holds the views too):
126 MB after a collection, the indexes built in 2.5 s. A restore's build, taking turns with the requests: 5.3 s. In
Chrome, warm, over Orama: `/products?q=racao&unit=1&sort=stock:desc` 32 ms, `/products/facets` 21 ms,
`/products/facets?q=racao&unit=1` 118 ms, `/products/suggest?q=ra` 43 ms, `/customers?q=silva` 11 ms,
`/customers/facets?q=silva` 28 ms, `/pets?q=labrador` 20 ms, `/pets/facets?q=silva` 26 ms; the dashboard (SQL) 211 ms.
The answers while building (SQL) equal the answers after (Orama), request for request.
