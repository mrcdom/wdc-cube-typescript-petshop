/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/pos/payment` (Pagamento): the place and the names it reads and writes.
 */
import { PAYMENT_METHODS, readChoice, type PaymentMethod } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { PosKeys } from '../pos.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pg';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Forma. */
  method: `${PREFIX}a`,
} as const;

/** Keys of `/store/pos/payment`. */
export class PosPaymentKeys extends PosKeys {
  static override readonly place = PosKeys.place.child('payment', async (app: RootPresenter) => {
    const { PosPaymentPresenter } = await import('./pos-payment.presenter');
    return new PosPaymentPresenter(app);
  });

  /** Forma: escolha fechada (vocabulário do domínio). */
  get method(): PaymentMethod | undefined {
    return readChoice(this._intent.getParameterAsString(P.method), PAYMENT_METHODS);
  }

  set method(value: PaymentMethod | undefined) {
    this._intent.setParameter(P.method, value);
  }
}
