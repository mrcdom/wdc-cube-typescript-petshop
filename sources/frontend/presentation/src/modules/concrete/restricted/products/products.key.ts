/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/products` (Products): the place and the names it reads and writes.
 */
import {
  PAGE_SIZES,
  readChoice,
  readCodes,
  readId,
  readPage,
  readPageSize,
  readRange,
  readSort,
  readText,
  writeList,
  writeRange,
  writeSort,
  type NumberRange,
  type PageSize,
  type SortTerm,
} from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import type { ProductsPresenter } from './products.presenter';
import { clampPrice, STOCK_FILTERS, type StockFilter } from './catalog-format';
import { PRODUCT_SORT_FIELDS } from './products-table';
import { RestrictedKeys } from '../restricted.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pr';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Search. */
  search: `${PREFIX}a`,
  /** Category. */
  category: `${PREFIX}b`,
  /** Tags. */
  tags: `${PREFIX}c`,
  /** Price. */
  price: `${PREFIX}d`,
  /** Stock. */
  stock: `${PREFIX}e`,
  /** Page. */
  page: `${PREFIX}f`,
  /** Per page. */
  size: `${PREFIX}g`,
  /** Order. */
  sort: `${PREFIX}h`,
  /** Exact name (a suggestion chosen). */
  name: `${PREFIX}j`,
  /** Exact SKU (a suggestion chosen). */
  sku: `${PREFIX}k`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The concept, owner of the parameters: the inner screens find it through here. */
  concept: `${PREFIX}i`,
} as const;

/** The longest exact name or SKU the address keeps (a product's name holds 120 characters). */
export const EXACT_MAX = 120;

/** Keys of `/store/products`. */
export class ProductsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('products', async (app: RootPresenter) => {
    const { ProductsPresenter } = await import('./products.presenter');
    return new ProductsPresenter(app);
  });

  /** Search: trimmed, up to 80 characters. */
  get search(): string | undefined {
    return readText(this._intent.getParameterAsString(P.search));
  }

  set search(value: string | undefined) {
    this._intent.setParameter(P.search, value);
  }

  /** Exact name (a suggestion chosen): trimmed, up to {@link EXACT_MAX} characters (a product's name holds 120). */
  get name(): string | undefined {
    return readText(this._intent.getParameterAsString(P.name), EXACT_MAX);
  }

  set name(value: string | undefined) {
    this._intent.setParameter(P.name, value);
  }

  /** Exact SKU (a suggestion chosen): trimmed, up to {@link EXACT_MAX} characters. */
  get sku(): string | undefined {
    return readText(this._intent.getParameterAsString(P.sku), EXACT_MAX);
  }

  set sku(value: string | undefined) {
    this._intent.setParameter(P.sku, value);
  }

  /** Category: positive id, or `undefined`. */
  get category(): number | undefined {
    return readId(this._intent.getParameterAsString(P.category));
  }

  set category(value: number | undefined) {
    this._intent.setParameter(P.category, value);
  }

  /** Tags: comma-separated codes, without repeats. */
  get tags(): string[] {
    return readCodes(this._intent.getParameterAsString(P.tags));
  }

  set tags(value: string[]) {
    this._intent.setParameter(P.tags, writeList(value));
  }

  /** Price: range `a..b`, in reais, within the filter limits; the full range stays out of the address. */
  get price(): NumberRange | undefined {
    return clampPrice(readRange(this._intent.getParameterAsString(P.price)));
  }

  set price(value: NumberRange | undefined) {
    this._intent.setParameter(P.price, writeRange(value));
  }

  /** Stock: closed choice ({@link STOCK_FILTERS}). */
  get stock(): StockFilter | undefined {
    return readChoice(this._intent.getParameterAsString(P.stock), STOCK_FILTERS);
  }

  set stock(value: StockFilter | undefined) {
    this._intent.setParameter(P.stock, value);
  }

  /** Page: from 1, with a ceiling; the default (1) stays out of the address. */
  get page(): number {
    return readPage(this._intent.getParameterAsString(P.page));
  }

  set page(value: number) {
    this._intent.setParameter(P.page, value > 1 ? value : undefined);
  }

  /** Per page: among those accepted by the API; the default stays out of the address. */
  get size(): PageSize {
    return readPageSize(this._intent.getParameterAsString(P.size));
  }

  set size(value: PageSize) {
    this._intent.setParameter(P.size, value !== PAGE_SIZES[0] ? value : undefined);
  }

  /** Order: `field:asc,field:desc`, only with the columns the grid sorts (the rest is discarded). */
  get sort(): SortTerm[] {
    return readSort(this._intent.getParameterAsString(P.sort), PRODUCT_SORT_FIELDS);
  }

  set sort(value: SortTerm[]) {
    this._intent.setParameter(P.sort, writeSort(value));
  }

  /** The concept (attribute), read by the inner screens. */
  get concept(): ProductsPresenter | undefined {
    return this._intent.attributes.get(A.concept) as ProductsPresenter | undefined;
  }

  set concept(value: ProductsPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
