/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/customers/detail/delete` (Excluir tutor): the place and the names it reads and writes.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerDetailKeys } from '../customer-detail.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'ck'.

/** Keys of `/store/customers/detail/delete`. */
export class CustomerDeleteKeys extends CustomerDetailKeys {
  static override readonly place = CustomerDetailKeys.place.child('delete', async (app: RootPresenter) => {
    const { CustomerDeletePresenter } = await import('./customer-delete.presenter');
    return new CustomerDeletePresenter(app);
  });
}
