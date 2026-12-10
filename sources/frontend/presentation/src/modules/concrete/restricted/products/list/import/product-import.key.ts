/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/produtos/lista/importar` (Importar produtos): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { ProductListKeys } from '../product-list.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'pi'.

/** Keys de `/loja/produtos/lista/importar`. */
export class ProductImportKeys extends ProductListKeys {
  static override readonly place = ProductListKeys.place.child('importar', async (app: RootPresenter) => {
    const { ProductImportPresenter } = await import('./product-import.presenter');
    return new ProductImportPresenter(app);
  });
}
