/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/cash` (Cash register): the place and the names it reads and writes.
 */
import { readIsoDate } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { todayIso } from './cash-lines';
import type { CashPresenter } from './cash.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'cx';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Data. */
  date: `${PREFIX}a`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The cash register screen: the dialogs read the register at hand and notify it after changing it (`refresh`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys of `/store/cash`. */
export class CashKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('cash', async (app: RootPresenter) => {
    const { CashPresenter } = await import('./cash.presenter');
    return new CashPresenter(app);
  });

  /**
   * Date: a valid ISO date, up to today; without it, today. The future (edited link) counts as today: it has no
   * cash register, and the date picker does not reach it.
   */
  get date(): string | undefined {
    const date = readIsoDate(this._intent.getParameterAsString(P.date));
    return date !== undefined && date <= todayIso() ? date : undefined;
  }

  set date(value: string | undefined) {
    this._intent.setParameter(P.date, value !== undefined && value <= todayIso() ? value : undefined);
  }

  /** The cash register screen (present while it is on the path). */
  get cashScreen(): CashPresenter | undefined {
    return this._intent.attributes.get(A.screen) as CashPresenter | undefined;
  }

  set cashScreen(value: CashPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
