/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/products/list/import` (Importar produtos): the place and the names it reads and writes.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { ProductListKeys } from '../product-list.key';

// No names of its own for now; prefix reserved in the plan: 'pi'.

/** Keys of `/store/products/list/import`. */
export class ProductImportKeys extends ProductListKeys {
  static override readonly place = ProductListKeys.place.child('import', async (app: RootPresenter) => {
    const { ProductImportPresenter } = await import('./product-import.presenter');
    return new ProductImportPresenter(app);
  });
}
