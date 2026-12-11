/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/products/list/import` (Importar produtos): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { ProductListKeys } from '../product-list.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'pi'.

/** Keys de `/store/products/list/import`. */
export class ProductImportKeys extends ProductListKeys {
  static override readonly place = ProductListKeys.place.child('import', async (app: RootPresenter) => {
    const { ProductImportPresenter } = await import('./product-import.presenter');
    return new ProductImportPresenter(app);
  });
}
