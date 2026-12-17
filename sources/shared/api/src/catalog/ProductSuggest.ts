/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/suggest` — what the product search box suggests for a text: up to `PRODUCT_SUGGESTIONS_MAX` names
 * (in the request's language) and SKUs that start with it, then those that have it elsewhere (accents and case
 * aside), each with its count, over the active products the other filters of the list select.
 *
 *   const { suggestions } = await new ProductSuggest({ search: 'raç', unit: 1 }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import { asText, choice, id, list, range, text, type MoneyRange } from '../codecs/index';
import { CatalogErrors, STOCK_FILTERS, type ProductSuggestion, type StockFilter } from './catalog_types';

/** The price range: `10..50` in reais in the URL; malformed or inverted, 400 `catalog.price_range`. */
const priceRange = range(CatalogErrors.PriceRange, 'catalog.priceRange');

/** The suggestions of the product search box. */
export class ProductSuggest extends RestAction<ProductSuggest.Outcome, ProductSuggest> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products/suggest' };
  static override readonly reply: Reply<ProductSuggest.Outcome> = Reply.body('suggestions');

  /** The text typed (accent- and case-insensitive); absent or blank, no suggestion. */
  @query('q', text)                      search?: string;
  /** Unit of the stock filter; without it, summed across units. */
  @query('unit', id)                     unit?: number;
  /** Only the category and its descendants. */
  @query('category', id)                 category?: number;
  /** Only products with all the tags. */
  @query('tags', list(asText))           tags: readonly string[] = [];
  /** Price range, in cents (`10..50`, in reais, in the URL). */
  @query('price', priceRange)            price?: MoneyRange;
  /** Stock status (`alert` = low or zero). */
  @query('stock', choice(STOCK_FILTERS)) stock?: StockFilter;
  /** Only this supplier's products. */
  @query('supplier', id)                 supplier?: number;
}

export namespace ProductSuggest {
  export interface Outcome extends RestOutcome {
    suggestions: ProductSuggestion[];
  }

  export const Errors = {
    /** Malformed price range. */
    PriceRange: CatalogErrors.PriceRange,
  } as const;
}
