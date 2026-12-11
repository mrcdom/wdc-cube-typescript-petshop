/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/products/detail` (Ficha do produto): o place e os nomes que ele lê e escreve. Sem
 * produto, a ficha é de inclusão.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';
import type { ProductRow } from '../products.types';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pd';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Produto. */
  product: `${PREFIX}a`,
  /** Aba. */
  tab: `${PREFIX}b`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A linha clicada na lista (dado em mãos: a ficha abre sem esperar a rede). */
  row: `${PREFIX}c`,
} as const;

/** Abas da ficha (a primeira é a padrão). */
export const PRODUCT_TABS = ['data', 'stock'] as const;

/** Aba da ficha. */
export type ProductTab = (typeof PRODUCT_TABS)[number];

/** Keys de `/store/products/detail`. */
export class ProductDetailKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('detail', async (app: RootPresenter) => {
    const { ProductDetailPresenter } = await import('./product-detail.presenter');
    return new ProductDetailPresenter(app);
  });

  /** Produto: id positivo, ou `undefined` (inclusão). */
  get product(): number | undefined {
    return readId(this._intent.getParameterAsString(P.product));
  }

  set product(value: number | undefined) {
    this._intent.setParameter(P.product, value);
  }

  /** Aba: escolha fechada; a padrão (`data`) fica fora do endereço. */
  get tab(): ProductTab {
    return readChoice(this._intent.getParameterAsString(P.tab), PRODUCT_TABS) ?? PRODUCT_TABS[0];
  }

  set tab(value: ProductTab | undefined) {
    this._intent.setParameter(P.tab, value === PRODUCT_TABS[0] ? undefined : value);
  }

  /** A linha clicada na lista (atributo), se veio de lá. */
  get row(): ProductRow | undefined {
    return this._intent.attributes.get(A.row) as ProductRow | undefined;
  }

  set row(value: ProductRow | undefined) {
    this._intent.attributes.set(A.row, value);
  }
}
