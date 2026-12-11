/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/products` (Produtos): the place and the names it reads and writes.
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
  /** Preço. */
  price: `${PREFIX}d`,
  /** Estoque. */
  stock: `${PREFIX}e`,
  /** Page. */
  page: `${PREFIX}f`,
  /** Por página. */
  size: `${PREFIX}g`,
  /** Order. */
  sort: `${PREFIX}h`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The concept, owner of the parameters: the inner screens find it through here. */
  concept: `${PREFIX}i`,
} as const;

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

  /** Categoria: id positivo, ou `undefined`. */
  get category(): number | undefined {
    return readId(this._intent.getParameterAsString(P.category));
  }

  set category(value: number | undefined) {
    this._intent.setParameter(P.category, value);
  }

  /** Tags: códigos separados por vírgula, sem repetidos. */
  get tags(): string[] {
    return readCodes(this._intent.getParameterAsString(P.tags));
  }

  set tags(value: string[]) {
    this._intent.setParameter(P.tags, writeList(value));
  }

  /** Preço: faixa `a..b`, em reais, dentro dos limites do filtro; a faixa inteira fica fora do endereço. */
  get price(): NumberRange | undefined {
    return clampPrice(readRange(this._intent.getParameterAsString(P.price)));
  }

  set price(value: NumberRange | undefined) {
    this._intent.setParameter(P.price, writeRange(value));
  }

  /** Estoque: escolha fechada ({@link STOCK_FILTERS}). */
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

  /** Por página: entre as aceitas pela API; o padrão fica fora do endereço. */
  get size(): PageSize {
    return readPageSize(this._intent.getParameterAsString(P.size));
  }

  set size(value: PageSize) {
    this._intent.setParameter(P.size, value !== PAGE_SIZES[0] ? value : undefined);
  }

  /** Ordem: `campo:asc,campo:desc`, só com as colunas que a grade ordena (o resto é descartado). */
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
