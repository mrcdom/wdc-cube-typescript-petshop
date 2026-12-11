/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/customers/list` (Tutores): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { CustomersKeys } from '../customers.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'cq'.

/** Keys de `/store/customers/list`. */
export class CustomerListKeys extends CustomersKeys {
  static override readonly place = CustomersKeys.place.child('list', async (app: RootPresenter) => {
    const { CustomerListPresenter } = await import('./customer-list.presenter');
    return new CustomerListPresenter(app);
  });
}
