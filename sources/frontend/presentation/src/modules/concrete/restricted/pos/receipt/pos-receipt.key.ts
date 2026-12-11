/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/pos/receipt` (Recibo): the place and the names it reads and writes.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { PosKeys } from '../pos.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pz';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Venda. */
  receiptSale: `${PREFIX}a`,
} as const;

/** Keys of `/store/pos/receipt`. */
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
