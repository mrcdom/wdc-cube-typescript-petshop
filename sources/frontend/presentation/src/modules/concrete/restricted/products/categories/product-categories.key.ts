/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/products/categories` (Categorias de produtos): the place and the names it reads and writes.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ProductsKeys } from '../products.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pc';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Categoria em foco. */
  focus: `${PREFIX}a`,
} as const;

/** Keys of `/store/products/categories`. */
export class ProductCategoriesKeys extends ProductsKeys {
  static override readonly place = ProductsKeys.place.child('categories', async (app: RootPresenter) => {
    const { ProductCategoriesPresenter } = await import('./product-categories.presenter');
    return new ProductCategoriesPresenter(app);
  });

  /** Categoria em foco: id positivo, ou `undefined`. */
  get focus(): number | undefined {
    return readId(this._intent.getParameterAsString(P.focus));
  }

  set focus(value: number | undefined) {
    this._intent.setParameter(P.focus, value);
  }
}
