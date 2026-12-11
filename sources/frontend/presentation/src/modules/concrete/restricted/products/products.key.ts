/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/products` (Produtos): o place e os nomes que ele lê e escreve.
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

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pr';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Busca. */
  search: `${PREFIX}a`,
  /** Categoria. */
  category: `${PREFIX}b`,
  /** Tags. */
  tags: `${PREFIX}c`,
  /** Preço. */
  price: `${PREFIX}d`,
  /** Estoque. */
  stock: `${PREFIX}e`,
  /** Página. */
  page: `${PREFIX}f`,
  /** Por página. */
  size: `${PREFIX}g`,
  /** Ordem. */
  sort: `${PREFIX}h`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** O conceito, dono dos parâmetros: as telas de dentro o acham por aqui. */
  concept: `${PREFIX}i`,
} as const;

/** Keys de `/store/products`. */
export class ProductsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('products', async (app: RootPresenter) => {
    const { ProductsPresenter } = await import('./products.presenter');
    return new ProductsPresenter(app);
  });

  /** Busca: aparado, até 80 caracteres. */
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

  /** Página: a partir de 1, com teto; o padrão (1) fica fora do endereço. */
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

  /** O conceito (atributo), lido pelas telas de dentro. */
  get concept(): ProductsPresenter | undefined {
    return this._intent.attributes.get(A.concept) as ProductsPresenter | undefined;
  }

  set concept(value: ProductsPresenter | undefined) {
    this._intent.attributes.set(A.concept, value);
  }
}
