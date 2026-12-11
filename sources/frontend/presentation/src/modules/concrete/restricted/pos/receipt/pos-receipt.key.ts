/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/pos/receipt` (Recibo): o place e os nomes que ele lê e escreve.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { PosKeys } from '../pos.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pz';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Venda. */
  receiptSale: `${PREFIX}a`,
} as const;

/** Keys de `/store/pos/receipt`. */
export class PosReceiptKeys extends PosKeys {
  static override readonly place = PosKeys.place.child('receipt', async (app: RootPresenter) => {
    const { PosReceiptPresenter } = await import('./pos-receipt.presenter');
    return new PosReceiptPresenter(app);
  });

  /** Venda: id positivo, ou `undefined`. */
  get receiptSale(): number | undefined {
    return readId(this._intent.getParameterAsString(P.receiptSale));
  }

  set receiptSale(value: number | undefined) {
    this._intent.setParameter(P.receiptSale, value);
  }
}
