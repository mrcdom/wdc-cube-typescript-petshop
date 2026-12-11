/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/customers/list` (Tutores): the place and the names it reads and writes.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { CustomersKeys } from '../customers.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'cq'.

/** Keys of `/store/customers/list`. */
export class CustomerListKeys extends CustomersKeys {
  static override readonly place = CustomersKeys.place.child('list', async (app: RootPresenter) => {
    const { CustomerListPresenter } = await import('./customer-list.presenter');
    return new CustomerListPresenter(app);
  });
}
