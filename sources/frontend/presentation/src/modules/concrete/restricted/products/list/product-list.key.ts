/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/products/list` (Produtos): o place e os nomes que ele lê e escreve. Os filtros são
 * do conceito (herdados); a lista só oferece a si mesma aos diálogos de cima.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';
import type { ProductListPresenter } from './product-list.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pa';

/** Attributes: do not go to the address. */
const A = {
  /** A lista: o diálogo de importação a avisa quando muda o catálogo (`refresh`). */
  list: `${PREFIX}a`,
} as const;

/** Keys of `/store/products/list`. */
export class ProductListKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('list', async (app: RootPresenter) => {
    const { ProductListPresenter } = await import('./product-list.presenter');
    return new ProductListPresenter(app);
  });

  /** A lista (atributo), lida pelos diálogos de dentro. */
  get list(): ProductListPresenter | undefined {
    return this._intent.attributes.get(A.list) as ProductListPresenter | undefined;
  }

  set list(value: ProductListPresenter | undefined) {
    this._intent.attributes.set(A.list, value);
  }
}
