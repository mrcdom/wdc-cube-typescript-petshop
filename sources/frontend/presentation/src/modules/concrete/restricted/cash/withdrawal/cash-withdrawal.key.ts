/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/cash/withdrawal` (Sangria): the place and the names it reads and writes.
 */
import type { RootPresenter } from '../../../../root.presenter';
import { CashKeys } from '../cash.key';

// Sem nomes próprios por enquanto; prefixo reservado no plano: 'cy'.

/** Keys of `/store/cash/withdrawal`. */
export class CashWithdrawalKeys extends CashKeys {
  static override readonly place = CashKeys.place.child('withdrawal', async (app: RootPresenter) => {
    const { CashWithdrawalPresenter } = await import('./cash-withdrawal.presenter');
    return new CashWithdrawalPresenter(app);
  });
}
