/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/fornecedores/ficha/pedido` (Pedido de compra): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../../domain/index';
import type { RootPresenter } from '../../../../../root.presenter';
import { SupplierDetailKeys } from '../supplier-detail.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'fp';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Pedido. */
  order: `${PREFIX}a`,
} as const;

/** Keys de `/loja/fornecedores/ficha/pedido`. */
export class SupplierOrderKeys extends SupplierDetailKeys {
  static override readonly place = SupplierDetailKeys.place.child('pedido', async (app: RootPresenter) => {
    const { SupplierOrderPresenter } = await import('./supplier-order.presenter');
    return new SupplierOrderPresenter(app);
  });

  /** Pedido: id positivo, ou `undefined`. */
  get order(): number | undefined {
    return readId(this._intent.getParameterAsString(P.order));
  }

  set order(value: number | undefined) {
    this._intent.setParameter(P.order, value);
  }
}
