/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/customers/list/new` (Novo tutor): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerListKeys } from '../customer-list.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'cn'.

/** Keys de `/store/customers/list/new`. */
export class CustomerNewKeys extends CustomerListKeys {
  static override readonly place = CustomerListKeys.place.child('new', async (app: RootPresenter) => {
    const { CustomerNewPresenter } = await import('./customer-new.presenter');
    return new CustomerNewPresenter(app);
  });
}
