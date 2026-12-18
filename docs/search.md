# The search side

The pet shop shows the persistence framework over a text base — word search, facets, autocomplete, aggregates,
cursors and streams — on its real screens, with the same domain contract the SQL repositories answer. This note says
how it is built and why; the plan and the phases' records are in [plan-search-backend.md](plan-search-backend.md).

## A read model of SQL

**SQL stays the source of truth; the search index is a read model written from it.** The pet shop is transactional (a
sale lowers the stock and enters the cash register, a register closes, stock totals are kept in the same transaction,
keys are unique, pets belong to customers). A search engine has no transaction across documents, no join, and reads a
write only after a refresh. So every write goes to PostgreSQL (PGlite in the browser), in its transaction, and the
index follows after the commit, through a transactional outbox: a failure to index never undoes the committed write,
and is retried until it succeeds.

The screens and the API do not know the engine. The business layer reads through the domain's contract (criteria,
projections, `distinctValues`, `aggregate`, `fetchAfter`, `stream`); the backend chooses which repository answers:

| `PetshopRepo` reader | What reads it                                                | With a search side                     | Without |
| -------------------- | ------------------------------------------------------------ | -------------------------------------- | ------- |
| `productList`        | the catalog's list, its panel and search box, the POS search | `ProductSearchRepository`              | SQL     |
| `customerList`       | the customers' list and panel, the customer picker           | `CustomerSearchRepository`             | SQL     |
| `petList`            | the pets' list and panel                                     | `PetSearchRepository`                  | SQL     |
| `analytics`          | the dashboard, the reports, the sales list's sum, the export | `SearchAnalytics`, with the facts only | SQL     |

Every feature the index serves also works over SQL, with the same answers: the SQL path is the oracle of the tests. A
list read over the index takes the slice's keys and the total from the index and the rows from SQL by key, as the SQL
repository reads them (`rowsByKey`): the documents hold only what the lists search, filter, count and order by.

## The layers

- **Domain** (`backend/domain`): `SearchBackend` (`open`, `ready`, `changed`, `rebuild`; `engine`, `facts`), the
  readers (`SearchReaders`), what the writes report (`SearchKeys`, `SearchChanges`), a build's report (`IndexBuilt`) and
  where the side stands (`SearchStatus`, `DemoControl.search`). `CountEachRepository.countEach` is the panels' "how
  many of each value" (below). Nothing names an engine.
- **Persistence** (`backend/persistence`): `PersistenceBackendOptions.search` opens the repos with the readers; the
  repositories report the keys they write (`SqlRepositoryBase.changed` → `SearchOutbox`: rows of `search_outbox` in
  the write's transaction), drained after the commit. With `searchInBackground` (the browser) the index is built after
  the start, not waited for; on the server too when its build fails (below).
- **Search** (`backend/search`): one folder per subject — the document and its mapping (`DocMappingBuilder` of
  `wdc-persistence-elastic`), the entries read in a language, the indexer (SQL → documents, through the domain's
  repositories, never the tables) and the search repository. `PetshopSearchBackend` holds the indexes, serialises their
  writes and times their builds; an `IndexStore` (Elasticsearch's aliases) says where a full build writes.
  `oramaSearch()` (main entry: Orama in memory, `wdc-persistence-orama`) and `elasticSearch()` (`./node` entry: the
  Elasticsearch client, kept out of the browser builds).
- **Hosts**: Nest's `main.ts` builds `elasticSearch` when `PETSHOP_ES_URL` is set; the browser host
  (`backend/worker/browser-host.ts`, the service worker and the disk build's page) builds `oramaSearch`; the tests pick
  by `PETSHOP_SEARCH`.

## The documents

| Index       | One per  | Holds                                                                                                                                                     | Engines                     |
| ----------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `products`  | product  | the record's filters, the name in the three languages, the sort keys, the category's folded name, the stock of each unit (nested `levels`) and the totals | Elasticsearch, Orama        |
| `customers` | customer | name, CPF, e-mail, the phones' folded text, the unit, the referrer, the balance, the pet count, the sort keys and the activity days                       | Elasticsearch, Orama        |
| `pets`      | pet      | name, size, birth, the customer, the species and the breed (their sort keys and folded names in three languages)                                          | Elasticsearch, Orama        |
| `sales`     | sale     | the export's row, `day`, `minute`, the items and the payments (nested, each element with what its aggregates group by)                                    | Elasticsearch (the "facts") |
| `visits`    | visit    | the unit, the pet with its customer, breed and size, the professional, `day`, `minute`, the service lines (nested)                                        | Elasticsearch (the "facts") |

- **The lists' documents hold what the lists search, filter, count and order by**, nothing they only show: the rows
  (the products' line, supplier and minimums; the customers' CEP, address, phones and unit name; the pets' sex,
  photos, the names of the customer, species and breed) come from SQL by key, one statement per page. The situation of
  a customer is computed from the balance, the registration's day and the activity days for the day asked.
- **Texts** order by sort keys (`sortKey`: SQL's collation rule as code points) and are searched on folded subfields
  (`containingFolded`), each word a folded substring — the meaning SQL's `wdc_fold` gives them. A text the document
  holds as it is (a name, a SKU) is searched on its own `fold` subfield (lowercase and ASCII folding, as `Words.fold`);
  one it holds only to search (a category's or a breed's name) is kept already folded (`Words.fold`).
- **Moments** (`at`, `start`: `YYYY-MM-DDTHH:MM` texts) are compared over `minute`, the minutes since 1970 of the text
  (`text_minute.ts`): a day alone (`2026-12-04`) becomes the half minute before its first, so every comparison answers
  as SQL's over the texts. A range over a keyword is the text's on Elasticsearch, but Orama compares only numbers and
  dates.
- **Aliases** on Elasticsearch: each logical index is an alias (`petshop-products`) over a physical index named after
  the version — a hash of all the mappings and settings, one for every index — and the moment of its build
  (`petshop-products-<version>-<stamp>`). The readers and the writes name the alias.

## Keeping the index in step

- **The writes report what each document depends on** (`SearchKeys`): a product written (and a stock level's product,
  a category or supplier renamed, a unit created); a customer (its record, phones, pets, the visits and sales of the
  activity); a pet (and its customer, species or breed renamed); a sale, a visit, a seller renamed, a product moved to
  another category. A key a write is about to lose (a row deleted, a relation moved) is read before it.
- **A transactional outbox** (`search_outbox`, migration 7): each report is rows of the table, written in the write's
  own transaction — a rolled-back write leaves none. After the commit the commit's rows are drained: their documents
  are read from SQL and written in one `bulk` (`refresh: true` on its last step: the index touched refreshed at once,
  not at its next second, as `wait_for` did), and the rows deleted; the request waits for it (up to a budget, below),
  so the next screen reads its own write. One drain at a time per process, and the index's writes in the commits'
  order. No unique key: a write never waits for another's row, and a key reported while it was being indexed stays for
  the next drain (a drain deletes only the rows it claimed).
- **Several processes over one database** (migration 8): a drain **claims** the rows it indexes — a lease,
  `claimed_until` (60 s), taken in one statement (`UPDATE … WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED)`, its own
  short transaction) over the rows free (no lease, or an expired one) — then indexes and deletes them. Two servers
  never take the same row; a request whose rows another one claimed waits for it to index them (read-your-own-write);
  a process that stopped mid-drain leaves a lease that expires. A failure releases the rows: the attempt counted, the
  next one put off (1 s, doubled each time up to 60 s: `searchRetry`). On the server a **sweeper** (every 5 s:
  `searchOutbox.sweepMs`) drains the rows due of any process — the retries of a failure, of this process or another
  (none keeps its rows to itself), and what a process left; a fresh row is left for a second to its commit's own drain.
  The start drains every row free. In the browser (one page holds the database) there is no sweeper: a failure's retry
  is a timer of the page's. PGlite runs the same statements on its one session.
- **Full builds**: at the start when an index is missing, empty or (Elasticsearch) of another version, after the seed's
  load and a demo restore, by steps of 1 000 keys. On Elasticsearch a build fills a new physical index, then moves the
  alias onto it and deletes the old one in one atomic `_aliases` call (`add` + `remove_index`): the readers read the
  old index until then, and a mapping changes that way. After each start and full build, the physical indexes of the
  prefix that no alias points at (an older version, the names of before the aliases, a build that failed) are deleted.
  On Orama the build writes over the index in place, then deletes the documents of the rows no longer there — read
  from the index only when it holds more documents than the keys written (`dropAbsent`): no query names every key.
- **With the index down at the start** (Elasticsearch not answering): the server starts anyway, at once — each start
  and full build first probes the cluster with one request of its own (no retries of the client's, a 2 s timeout:
  `probeTimeoutMs`), so a cluster down fails it without the client's retries (about 8 s with its defaults). The lists
  answer over SQL and the writes' rows wait in the outbox; the build is retried in the background with the same
  backoff, and at its end the outbox is drained and the repos read the index (phase 5's mechanism, below).
- **With the index down after the start**: the readers' and the drains' requests have no retries of the client's and
  a 5 s timeout (`requestTimeoutMs`; the full builds keep the client's own), so a cluster out of reach fails them at
  once (`OfflineException`).
  - **A passing error is sent again once**, after 50 ms (`retriedOnce`, `TRANSIENT_RETRY_MS`: a refused or reset
    connection, a node restarting; not a timeout, which waited its budget already): one such error changes nothing.
  - **Failing again**, a write's drain or a read marks the side **`down`** (`/_demo/state`).
  - **The read that found it still answers**: it fails with the engine's error, and its action — a `GET` — runs again
    over a repo opened anew, which now reads SQL (`ApiImpl.run`, `ServerSession.reopened`). The whole action runs again,
    not the one read: some orders only the index applies (the pets by name, the customers by name), where the action
    over SQL orders in memory. The answer is SQL's, the same as the index's (the oracle tests).

  While down:
  - the repos read SQL, as at a start that failed — the same answers, so no reader waits on a dead index;
  - a commit does not wait for a drain: its rows stay in the outbox and the request answers at once;
  - the sweeper (without one, the backoff's timer) probes the cluster (`SearchBackend.probe`); once it answers, every
    row is drained — again while commits leave more — and only then is the side `ready` and the repos opened from then
    on read the index (`#settle`): a read of the index never misses a write made while it was down.

- **A cluster that hangs** (accepts the connection, never answers): a commit waits for its own drain **500 ms** at most
  (`searchOutbox.waitMs`). Past it the request answers and the side is **`degraded`**: the repos read SQL — the
  writer's own repo too, from its commit on — so the person reads their write back, and the commits do not wait, their
  rows left in the outbox. The drain goes on, its statements from then on taking turns with the requests. When it ends,
  the rows left meanwhile are drained and the side is `ready` again (`#settle`, as above); when it fails out of reach
  (the request's 5 s timeout, not retried), `down`.

  **Why 500 ms**: measured on Elasticsearch 9.5.7 (PostgreSQL, 30 writes of a product, some after a pause), a write's
  whole request took a median of 27 ms, 40 ms at the 90th percentile and 43 ms at most with `refresh: true`. With
  `refresh: 'wait_for'` the drain waited for the next refresh (every second): median 23 ms, but 519 ms at the 90th
  percentile — a budget of 500 ms would have degraded the side on healthy writes, which is why the drains refresh now.
  500 ms is ten times a healthy write and a tenth of the timeout. The large drains go past it legitimately (a unit
  created reindexes every product, about 0.6 s): the request answers at 500 ms and the lists read SQL until the drain
  ends.

  What the person sees: their writes saved and read back at once (over SQL), and the lists, the panels, the
  suggestions and the dashboard answering as without a search side — the same answers, at SQL's speed. The request
  during which the cluster drops answers too (a read, over SQL; a write, within the budget). Read-your-own-write holds
  every way: while up through the index, while degraded or down through SQL.

### In the browser: built in the background

Orama lives in memory, so the indexes are built from PGlite each time the host starts (a page opened, the service
worker started again by the browser after it stopped it when idle). The build does not hold the first screen:

1. The backend starts (migrations, seed check) and answers at once; `demo.search()` says `building`.
2. Until the build ends, every repo reads SQL — the same answers — and the keys written meanwhile wait in the outbox.
3. The build's statements take turns with the requests, one statement at a time (`SqlDatabase.serve`: PGlite is one
   session; a request waits for one statement, never for the whole build, and never joins its reads).
4. At the end the outbox is drained, and the repos opened from then on read the index (`ready`). A restore builds
   it again the same way. The host logs each build (`[pet shop] search index (orama) ready in 1745 ms: products 5000 in
810 ms, …`), and `GET /_demo/state` answers `search: { engine, facts, state, indexes, ms }`: the probe of which engine
   answers.

A request never waits for a drain that takes turns with the requests (on one session it would wait for itself): a
commit during one leaves its rows for one more drain after it.

`test/search/index-built-in-background.test.ts` holds the build back and checks each step: SQL answers the lists,
panels, suggestions and dashboard while building, a write made meanwhile waits in the outbox and is in the index at the
end, the answers stay the same after, and a restore goes through `building` again. `search-outbox.test.ts` checks the
outbox (a failing index write, its retry, a rollback, a restart; on PostgreSQL, two backends over one database draining
side by side, each row indexed once, and a failure of one retried by the other's sweeper), `index-down-at-start.test.ts`
the server started with its index refused (the client's defaults: the start takes no longer than one without a search
side), `index-down-after-start.test.ts` the index dropping after the start (writes under 500 ms, the lists equal to
SQL's, the index caught up once it answers), `index-outage.test.ts` the outage's edges (a read meeting it answered
over SQL in the same request; a hung drain, by a gate and by a socket that never answers: the write within the budget,
`degraded`, then caught up or `down`; one passing error retried, two marking it down), and `elastic-aliases.test.ts`
the aliases (an older version rebuilt, the leftovers swept, a restore's swap, a restart that builds nothing).

## Engines and modes

| Where                      | Search side                                                  | The lists | The analytics |
| -------------------------- | ------------------------------------------------------------ | --------- | ------------- |
| Nest, `PETSHOP_ES_URL` set | `elasticSearch` (with the facts); SQL until built            | the index | the index     |
| Nest, no `PETSHOP_ES_URL`  | none                                                         | SQL       | SQL           |
| Browser (served and disk)  | `oramaSearch()`, built in the background, without facts      | the index | SQL (PGlite)  |
| Tests, `PGlite + Orama`    | `oramaSearch()`, waited for at the start                     | the index | SQL           |
| Tests, `… + Elasticsearch` | `elasticSearch`, an index per store (cloned from the file's) | the index | the index     |

`docker compose --profile search` adds Elasticsearch 9.5.7 (see the README).

**The facts in the browser** were measured in Chrome (below): the three lists' indexes cost about 100 MB of the
worker's heap and build in 1.7 s (about 65 MB since the documents hold only what the lists search, filter and order
by); the sales and the visits would add about 210 MB and 4 s — past the browser's budget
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

The products' facets whose own filter is not set (no category, no tag, no stock filter) read the list's criteria
itself, so they go together: `ProductListRepository.panelOf` reads the categories, the tags and the totals' statuses in
one search over the index (`distinctValuesOf`), the criteria's documents matched once; SQL reads each one apart, as
before. On Orama an aggregate under a text search cost about 21 ms whatever it computed — the executor matches the
documents again without a limit, Orama's own search of them all (measured below) — and the panel asked three. The
pets' panel the same way (`PetListRepository.panelOf`): with no species and no size filter, the species and the sizes
in one search (a field per group, `distinctValuesOf`); a facet whose own filter is set is counted apart.

## Limits

- **Orama's memory**: in Chrome, about 6 KB of heap per document of the lists on average (~66 MB for the 11 000; 9 KB
  before the documents were slimmed), and about 4.7 KB per sale or visit (~210 MB for the 44 000 facts). The index lives in each host: a second tab of the disk
  build does not hold one (one tab holds the database), and the service worker builds it again after each restart.
- **A write makes the next read slower on Orama**: the framework never removes a document from Orama (Orama 3.1's index
  of numbers loses documents when removals and insertions alternate); an overwrite marks the index stale and the next
  search builds it again from the documents it keeps. The first product list after a product's write took 211 ms in
  Chrome (33 ms the next one).
- **A list page over the index reads SQL too**: the rows by key, one statement (the page's keys) after the index's
  search.
- **An aggregate under a text search on Orama** costs about 20 ms for the 1 583 products of `racao`: the executor
  (`OramaExecutor.search` of `wdc-persistence-orama`) matches the documents again with no limit for the aggregations,
  and Orama's search returning them all is the cost — the count of the same criteria takes 0.5 ms. The products'
  panel asks one (`panelOf`), the customers' one (the units), the pets' one (`panelOf`).
- **Elasticsearch dropping**: the request during which it drops answers — a read over SQL (its action run again, so its
  reads before the failure are paid twice), a write within the commit's budget (500 ms) when the cluster hangs. A read
  against a cluster that hangs still waits the request's timeout (5 s) before SQL answers it: the budget bounds the
  writes only. A passing error is retried once; a second one in a row marks the side down (back at the next sweep). A
  write action that reads the index (none today) fails if it meets the outage: a write is not run again. The sale
  export streams its rows (`saleRows`): it is not run again either.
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

PGlite's memory is apart (about 72 MB of array buffers in every case).

**Minor points — the products' panel** (Node, the in-process API, PGlite + Orama, median of 9 after 3 warm-ups; before:
three aggregates; after: `panelOf`):

| Request                           | before |  after | PostgreSQL + Elasticsearch before / after |
| --------------------------------- | -----: | -----: | ----------------------------------------: |
| `/products/facets`                | 7.1 ms | 5.4 ms |                              3.2 / 2.8 ms |
| `/products/facets?q=racao`        |  68 ms |  29 ms |                              5.7 / 6.2 ms |
| `/products/facets?q=racao&unit=1` |  57 ms |  36 ms |                              5.4 / 5.5 ms |
| `/products?q=racao` (the list)    | 5.1 ms | 5.3 ms |                              3.8 / 4.6 ms |

The pieces of `/products/facets?q=racao` on Orama, each timed alone: the total 0.7 ms, each price bucket's count about 1
ms, and each aggregate 21–22 ms (the categories, the tags, the statuses) — of which 20 ms the executor's search of every
document matched (1 583 ids), against 0.5 ms for the count of the same criteria. After: one aggregate of the three, 23
ms. With a unit (its statuses are counted, 1–3 ms each) the categories and the tags go together: 23 ms for both.

**Minor points — the pets' panel** (Node, the in-process API, median of 9 after 3 warm-ups; before: two aggregates;
after: `panelOf`):

| Request                            | PGlite + Orama before |  after | PostgreSQL + Elasticsearch before / after |
| ---------------------------------- | --------------------: | -----: | ----------------------------------------: |
| `/pets/facets`                     |                3.0 ms | 1.5 ms |                              4.4 / 3.5 ms |
| `/pets/facets?q=silva`             |                3.1 ms | 1.7 ms |                              6.0 / 6.0 ms |
| `/pets/facets?q=silva&species=dog` |                2.8 ms | 2.8 ms |                              5.5 / 6.2 ms |
| `/pets/facets?q=a` (most pets)     |                 83 ms |  42 ms |                              4.5 / 4.1 ms |

With a species chosen the two facets read different criteria: two reads, as before.

**Minor points — a write with Elasticsearch down after the start** (PGlite + Orama built, then the writes to
`http://127.0.0.1:9` with the client's defaults): before, 9.3 s for the first write and 7.5 s for the next (each drain
waiting for the client's retries); after, 28 ms and 3 ms (the first fails at once and marks the side down, the next
does not drain).

**Minor points — the start with Elasticsearch down** (Nest over PGlite, the search side over `http://127.0.0.1:9` with
the client's defaults): before, 7.7 s against 22 ms without a search side; after, 14 ms (the probe refused at once).

**Closing the open points — the documents slimmed** (Chrome, the served build, the service worker's heap after a
collection by CDP; the same machine and seed, three runs each, the build of before kept from phase 5):

| Served build (service worker) | JS heap | Build of the indexes                                         |
| ----------------------------- | ------: | ------------------------------------------------------------ |
| before (phase 5)              |  102 MB | 1.75–1.83 s (products 0.83 s, customers 0.58 s, pets 0.34 s) |
| after                         | 75.5 MB | 1.63–1.78 s (products 0.75 s, customers 0.57 s, pets 0.30 s) |

The search side's share went from about 93 MB to 66 MB (−29 %). Nine requests (the lists, the panels, the
suggestions, by search, unit, order and page) answered the same, byte for byte, on both builds. The disk build (the page holds the views too):
126 MB after a collection, the indexes built in 2.5 s. A restore's build, taking turns with the requests: 5.3 s. In
Chrome, warm, over Orama: `/products?q=racao&unit=1&sort=stock:desc` 32 ms, `/products/facets` 21 ms,
`/products/facets?q=racao&unit=1` 118 ms, `/products/suggest?q=ra` 43 ms, `/customers?q=silva` 11 ms,
`/customers/facets?q=silva` 28 ms, `/pets?q=labrador` 20 ms, `/pets/facets?q=silva` 26 ms; the dashboard (SQL) 211 ms.
The answers while building (SQL) equal the answers after (Orama), request for request.

**The outage's edges** (the in-process API; `index-outage.test.ts`, its faults in front of the run's side):

| Moment                                                       | PGlite + Orama |         PostgreSQL + Elasticsearch |
| ------------------------------------------------------------ | -------------: | ---------------------------------: |
| `/products?q=racao&unit=1&sort=stock:desc` meeting it (200)  |     100–112 ms |                              68 ms |
| `/pets?q=labrador` meeting it (200)                          |          71 ms |                              64 ms |
| `/customers?q=silva&sort=name:asc` meeting it (200)          |          85 ms |                           68–74 ms |
| a write against a hung drain (answers, `degraded`)           |         509 ms |                         510–518 ms |
| a write against a socket that never answers (a real client)  |         506 ms |                         509–513 ms |
| a write on a healthy cluster, `refresh: 'wait_for'` → `true` |              — | median 23 → 27 ms, p90 519 → 40 ms |

A read meeting the outage pays the read and its retry (50 ms apart), then the action again over SQL. Before, it failed
(500); a write against a cluster that hangs waited the request's timeout (5 s).
