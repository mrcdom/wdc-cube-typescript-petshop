/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products` — a page of products, with filters (search, category with its descendants, tags, price
 * range, stock status, active, supplier) and the stock of one unit (or summed).
 *
 *   const { page } = await new ProductQuery().search('food').unit(1).size(50).run(session);
 */
import { RestAction } from '../rest_action';
import type { Page, PageSize, RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { CatalogErrors, type ProductRow, type StockFilter } from './catalog_types';

/** A page of products. */
export class ProductQuery extends RestAction<ProductQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products' };

  /** Search (accent- and case-insensitive) in the name, SKU, EAN and category. */
  search(search: string | undefined): this {
    this.queryParams['q'] = search || undefined;
    return this;
  }

  /** Only the category and its descendants. */
  category(category: number | undefined): this {
    this.queryParams['category'] = category;
    return this;
  }

  /** Only products with all the tags. */
  tags(tags: readonly string[]): this {
    this.queryParams['tags'] = tags.length ? tags.join(',') : undefined;
    return this;
  }

  /** Price range, in reais. */
  price(min: number, max: number): this {
    this.queryParams['price'] = `${min}..${max}`;
    return this;
  }

  /** Stock status (`alert` = low or zero). */
  stock(stock: StockFilter | undefined): this {
    this.queryParams['stock'] = stock;
    return this;
  }

  /** Only active (`true`), only inactive (`false`) or all. */
  active(active: boolean | undefined): this {
    this.queryParams['active'] = active === undefined ? undefined : active ? 1 : 0;
    return this;
  }

  /** Unit of the stock shown; without it, summed across units. */
  unit(unit: number | undefined): this {
    this.queryParams['unit'] = unit;
    return this;
  }

  /** Only this supplier's products. */
  supplier(supplier: number | undefined): this {
    this.queryParams['supplier'] = supplier;
    return this;
  }

  /** Page, starting at 0. */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }
  /** Rows per page (25, 50 or 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }
  /** Order (`id`, `sku`, `name`, `categoryName`, `price`, `cost`, `stock`, `supplierName`, `active`); empty = the default. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined;
    return this;
  }

  protected override decode(reply: RestReply): ProductQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<ProductRow> });
  }

  override encode(outcome: ProductQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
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
