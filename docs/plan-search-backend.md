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
