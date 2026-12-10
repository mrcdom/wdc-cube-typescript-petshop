/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/fornecedores/lista` (Fornecedores): o place. A busca e a página são do conceito.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { SuppliersKeys } from '../suppliers.key';

// Sem nomes próprios; prefixo reservado no plano: 'fl'.

/** Keys de `/loja/fornecedores/lista`. */
export class SupplierListKeys extends SuppliersKeys {
  static override readonly place = SuppliersKeys.place.child('lista', async (app: RootPresenter) => {
    const { SupplierListPresenter } = await import('./supplier-list.presenter');
    return new SupplierListPresenter(app);
  });
}
