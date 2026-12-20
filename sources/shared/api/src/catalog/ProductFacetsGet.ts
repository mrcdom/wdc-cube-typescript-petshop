/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/facets` — the facets of the product list under the same filters as `ProductQuery` (no order, no
 * page): the total, each category's and each tag's products, each stock filter's and each price bucket's
 * (`PRICE_BUCKETS`), every facet counted without its own filter.
 *
 *   const { facets } = await new ProductFacetsGet({ unit: 1, tags: ['caes'] }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import { asText, choice, flag, id, list, range, text, type MoneyRange } from '../codecs/index';
import { CatalogErrors, STOCK_FILTERS, type ProductFacets, type StockFilter } from './catalog_types';

/** The price range: `10..50` in reais in the URL; malformed or inverted, 400 `catalog.price_range`. */
const priceRange = range(CatalogErrors.PriceRange, 'catalog.priceRange');

/** The facets of the product list. */
export class ProductFacetsGet extends RestAction<ProductFacetsGet.Outcome, ProductFacetsGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products/facets' };
  static override readonly reply: Reply<ProductFacetsGet.Outcome> = Reply.body('facets');

  /** Unit of the stock counted; without it, summed across units. */
  @query('unit', id)                     unit?: number;
  /** Only the category and its descendants. */
  @query('category', id)                 category?: number;
  /** Only products with all the tags. */
  @query('tags', list(asText))           tags: readonly string[] = [];
  /** Price range, in cents (`10..50`, in reais, in the URL). */
  @query('price', priceRange)            price?: MoneyRange;
  /** Stock status (`alert` = low or zero). */
  @query('stock', choice(STOCK_FILTERS)) stock?: StockFilter;
  /** Only active (`true`), only inactive (`false`) or all. */
  @query('active', flag)                 active?: boolean;
  /** Only this supplier's products. */
  @query('supplier', id)                 supplier?: number;
  /** Search (accent- and case-insensitive) in the name, SKU, EAN and category. */
  @query('q', text)                      search?: string;
  /** Only the products of exactly this name, as it reads in the request's language (a suggestion chosen). */
  @query('name', text)                   name?: string;
  /** Only the product of exactly this SKU (a suggestion chosen). */
  @query('sku', text)                    sku?: string;
}

export namespace ProductFacetsGet {
  export interface Outcome extends RestOutcome {
    facets: ProductFacets;
  }

  export const Errors = {
    /** Malformed price range. */
    PriceRange: CatalogErrors.PriceRange,
  } as const;
}
