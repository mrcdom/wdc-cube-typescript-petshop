/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/cash/withdrawal` (Sangria): o place e os nomes que ele lê e escreve.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { CashKeys } from '../cash.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'cy'.

/** Keys de `/store/cash/withdrawal`. */
export class CashWithdrawalKeys extends CashKeys {
  static override readonly place = CashKeys.place.child('withdrawal', async (app: RootPresenter) => {
    const { CashWithdrawalPresenter } = await import('./cash-withdrawal.presenter');
    return new CashWithdrawalPresenter(app);
  });
}
