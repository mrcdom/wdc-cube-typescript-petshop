/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/products/list` (Products): the place and the names it reads and writes. The filters belong
 * to the concept (inherited); the list only offers itself to the dialogs above.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';
import type { ProductListPresenter } from './product-list.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pa';

/** Attributes: do not go to the address. */
const A = {
  /** The list: the import dialog notifies it when it changes the catalog (`refresh`). */
  list: `${PREFIX}a`,
} as const;

/** Keys of `/store/products/list`. */
export class ProductListKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('list', async (app: RootPresenter) => {
    const { ProductListPresenter } = await import('./product-list.presenter');
    return new ProductListPresenter(app);
  });

  /** The list (attribute), read by the inner dialogs. */
  get list(): ProductListPresenter | undefined {
    return this._intent.attributes.get(A.list) as ProductListPresenter | undefined;
  }

  set list(value: ProductListPresenter | undefined) {
    this._intent.attributes.set(A.list, value);
  }
}
