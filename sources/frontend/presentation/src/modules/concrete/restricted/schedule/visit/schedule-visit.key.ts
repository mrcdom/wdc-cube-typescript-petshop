/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/schedule/visit` (Visit): the place and the names it reads and writes.
 */
import { readId } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { VisitRow } from '../schedule-query';
import { ScheduleKeys } from '../schedule.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'at';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Visit. */
  visit: `${PREFIX}a`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The visit already at hand (the clicked card); from a pasted link, the dialog fetches by id. */
  row: `${PREFIX}b`,
} as const;

/** Keys of `/store/schedule/visit`. */
export class ScheduleVisitKeys extends ScheduleKeys {
  static override readonly place = ScheduleKeys.place.child('visit', async (app: RootPresenter) => {
    const { ScheduleVisitPresenter } = await import('./schedule-visit.presenter');
    return new ScheduleVisitPresenter(app);
  });

  /** Visit: positive id, or `undefined`. */
  get visit(): number | undefined {
    return readId(this._intent.getParameterAsString(P.visit));
  }

  set visit(value: number | undefined) {
    this._intent.setParameter(P.visit, value);
  }

  /** The visit at hand, if it came from a click. */
  get row(): VisitRow | undefined {
    return this._intent.attributes.get(A.row) as VisitRow | undefined;
  }

  set row(value: VisitRow | undefined) {
    this._intent.attributes.set(A.row, value);
  }
}
