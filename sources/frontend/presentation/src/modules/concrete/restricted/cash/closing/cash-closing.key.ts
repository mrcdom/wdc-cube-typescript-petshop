/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/cash/closing` (Cash register closing): the place and the names it reads and writes.
 */
import { readStep } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { CashKeys } from '../cash.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'cz';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Passo. */
  step: `${PREFIX}a`,
} as const;

/** Keys of `/store/cash/closing`. */
export class CashClosingKeys extends CashKeys {
  static override readonly place = CashKeys.place.child('closing', async (app: RootPresenter) => {
    const { CashClosingPresenter } = await import('./cash-closing.presenter');
    return new CashClosingPresenter(app);
  });

  /** Step: from 1 to the maximum; the default (1) stays out of the address. */
  get step(): number {
    return readStep(this._intent.getParameterAsString(P.step), 4);
  }

  set step(value: number) {
    this._intent.setParameter(P.step, value > 1 ? value : undefined);
  }
}
