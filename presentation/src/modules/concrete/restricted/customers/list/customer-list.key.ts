/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/tutores/lista` (Tutores): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { CustomersKeys } from '../customers.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'cq'.

/** Keys de `/loja/tutores/lista`. */
export class CustomerListKeys extends CustomersKeys {
  static override readonly place = CustomersKeys.place.child('lista', async (app: RootPresenter) => {
    const { CustomerListPresenter } = await import('./customer-list.presenter');
    return new CustomerListPresenter(app);
  });
}
