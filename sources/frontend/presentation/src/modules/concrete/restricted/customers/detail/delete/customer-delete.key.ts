/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/customers/detail/delete` (Excluir tutor): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerDetailKeys } from '../customer-detail.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'ck'.

/** Keys de `/store/customers/detail/delete`. */
export class CustomerDeleteKeys extends CustomerDetailKeys {
  static override readonly place = CustomerDetailKeys.place.child('delete', async (app: RootPresenter) => {
    const { CustomerDeletePresenter } = await import('./customer-delete.presenter');
    return new CustomerDeletePresenter(app);
  });
}
