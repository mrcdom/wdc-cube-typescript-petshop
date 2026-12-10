/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/tutores/ficha/excluir` (Excluir tutor): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../../root.presenter';
import { CustomerDetailKeys } from '../customer-detail.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'ck'.

/** Keys de `/loja/tutores/ficha/excluir`. */
export class CustomerDeleteKeys extends CustomerDetailKeys {
  static override readonly place = CustomerDetailKeys.place.child('excluir', async (app: RootPresenter) => {
    const { CustomerDeletePresenter } = await import('./customer-delete.presenter');
    return new CustomerDeletePresenter(app);
  });
}
