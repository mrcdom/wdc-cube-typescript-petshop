/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products` — a page of products, with filters (search, category with its descendants, tags, price
 * range, stock status, active, supplier) and the stock of one unit (or summed).
 *
 *   const { page } = await new ProductQuery({ search: 'food', unit: 1, size: 50 }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { PAGE_SIZES, type Page, type PageSize, type RestOutcome, type RestRoute, type SortTerm } from '../rest_types';
import { asText, choice, flag, id, list, page, range, size, sort, text, type MoneyRange } from '../codecs/index';
import { CatalogErrors, PRODUCT_SORT_FIELDS, STOCK_FILTERS, type ProductRow, type StockFilter } from './catalog_types';

/** The price range: `10..50` in reais in the URL; malformed or inverted, 400 `catalog.price_range`. */
const priceRange = range(CatalogErrors.PriceRange, 'catalog.priceRange');

/** A page of products. */
export class ProductQuery extends RestAction<ProductQuery.Outcome, ProductQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products' };
  static override readonly reply: Reply<ProductQuery.Outcome> = Reply.body('page');

  // prettier-ignore
  /** Unit of the stock shown; without it, summed across units. */
  @query('unit', id)                        unit?: number;
  // prettier-ignore
  /** Only the category and its descendants. */
  @query('category', id)                    category?: number;
  // prettier-ignore
  /** Only products with all the tags. */
  @query('tags', list(asText))              tags: readonly string[] = [];
  // prettier-ignore
  /** Price range, in cents (`10..50`, in reais, in the URL). */
  @query('price', priceRange)               price?: MoneyRange;
  // prettier-ignore
  /** Stock status (`alert` = low or zero). */
  @query('stock', choice(STOCK_FILTERS))    stock?: StockFilter;
  // prettier-ignore
  /** Only active (`true`), only inactive (`false`) or all. */
  @query('active', flag)                    active?: boolean;
  // prettier-ignore
  /** Only this supplier's products. */
  @query('supplier', id)                    supplier?: number;
  // prettier-ignore
  /** Order (`id`, `sku`, `name`, `categoryName`, `price`, `cost`, `stock`, `supplierName`, `active`); empty = by name. */
  @query('sort', sort(PRODUCT_SORT_FIELDS)) sort: readonly SortTerm[] = [];
  // prettier-ignore
  /** Rows per page (25, 50 or 100). */
  @query('size', size(PAGE_SIZES))          size?: PageSize;
  // prettier-ignore
  /** Page, starting at 0 (beyond the last, the last). */
  @query('page', page)                      page?: number;
  // prettier-ignore
  /** Search (accent- and case-insensitive) in the name, SKU, EAN and category. */
  @query('q', text)                         search?: string;
}

export namespace ProductQuery {
  export interface Outcome extends RestOutcome {
    page: Page<ProductRow>;
  }

  export const Errors = {
    /** Malformed price range. */
    PriceRange: CatalogErrors.PriceRange,
  } as const;
}
