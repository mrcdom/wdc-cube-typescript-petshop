/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/pdv/pagamento` (Pagamento): o place e os nomes que ele lê e escreve.
 */
import { PAYMENT_METHODS, readChoice, type PaymentMethod } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { PosKeys } from '../pos.key';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'pg';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Forma. */
  method: `${PREFIX}a`,
} as const;

/** Keys de `/loja/pdv/pagamento`. */
export class PosPaymentKeys extends PosKeys {
  static override readonly place = PosKeys.place.child('pagamento', async (app: RootPresenter) => {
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
