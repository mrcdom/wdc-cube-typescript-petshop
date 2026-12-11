/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/products/detail` (Product record): the place and the names it reads and writes. Without a
 * product, the record is for creation.
 */
import { readChoice, readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';
import type { ProductRow } from '../products.types';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pd';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Product. */
  product: `${PREFIX}a`,
  /** Tab. */
  tab: `${PREFIX}b`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The row clicked in the list (data at hand: the record opens without waiting for the network). */
  row: `${PREFIX}c`,
} as const;

/** Tabs of the record (the first is the default). */
export const PRODUCT_TABS = ['data', 'stock'] as const;

/** Tab of the record. */
export type ProductTab = (typeof PRODUCT_TABS)[number];

/** Keys of `/store/products/detail`. */
export class ProductDetailKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('detail', async (app: RootPresenter) => {
    const { ProductDetailPresenter } = await import('./product-detail.presenter');
    return new ProductDetailPresenter(app);
  });

  /** Product: positive id, or `undefined` (creation). */
  get product(): number | undefined {
    return readId(this._intent.getParameterAsString(P.product));
  }

  set product(value: number | undefined) {
    this._intent.setParameter(P.product, value);
  }

  /** Tab: closed choice; the default (`data`) stays out of the address. */
  get tab(): ProductTab {
    return readChoice(this._intent.getParameterAsString(P.tab), PRODUCT_TABS) ?? PRODUCT_TABS[0];
  }

  set tab(value: ProductTab | undefined) {
    this._intent.setParameter(P.tab, value === PRODUCT_TABS[0] ? undefined : value);
  }

  /** The row clicked in the list (attribute), if it came from there. */
  get row(): ProductRow | undefined {
    return this._intent.attributes.get(A.row) as ProductRow | undefined;
  }

  set row(value: ProductRow | undefined) {
    this._intent.attributes.set(A.row, value);
  }
}
