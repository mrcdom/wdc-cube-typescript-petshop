/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/suppliers/list` (Fornecedores): o place. A busca e a página são do conceito.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { SuppliersKeys } from '../suppliers.key';

// Sem nomes próprios; prefixo reservado no plano: 'fl'.

/** Keys of `/store/suppliers/list`. */
export class SupplierListKeys extends SuppliersKeys {
  static override readonly place = SuppliersKeys.place.child('list', async (app: RootPresenter) => {
    const { SupplierListPresenter } = await import('./supplier-list.presenter');
    return new SupplierListPresenter(app);
  });
}
