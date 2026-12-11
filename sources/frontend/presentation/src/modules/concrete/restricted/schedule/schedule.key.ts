/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/schedule` (Schedule): the place and the names it reads and writes.
 */
import { readChoice, readId, readIsoDate } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { SchedulePresenter } from './schedule.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'ag';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Data. */
  date: `${PREFIX}a`,
  /** View. */
  view: `${PREFIX}b`,
  /** Profissional. */
  professional: `${PREFIX}c`,
  /** Kind. */
  kind: `${PREFIX}d`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The schedule screen: the child dialogs notify it (`refresh`) after changing the data. */
  screen: `${PREFIX}e`,
} as const;

/** Values of `view`. */
export const SCHEDULE_VIEWS = ['day', 'week'] as const;

/** Values of `kind`: the schedule's service categories. */
export const SCHEDULE_KINDS = ['bath', 'grooming', 'bath_grooming', 'beauty_care', 'consultation', 'vaccination', 'boarding'] as const;

/** Visit kind (service category). */
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

/** View. */
export type ScheduleViewMode = (typeof SCHEDULE_VIEWS)[number];

/** Keys of `/store/schedule`. */
export class ScheduleKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('schedule', async (app: RootPresenter) => {
    const { SchedulePresenter } = await import('./schedule.presenter');
    return new SchedulePresenter(app);
  });

  /** Date: a valid ISO date. */
  get date(): string | undefined {
    return readIsoDate(this._intent.getParameterAsString(P.date));
  }

  set date(value: string | undefined) {
    this._intent.setParameter(P.date, value);
  }

  /** View: closed choice. */
  get view(): ScheduleViewMode {
    return readChoice(this._intent.getParameterAsString(P.view), SCHEDULE_VIEWS) ?? 'day';
  }

  set view(value: ScheduleViewMode) {
    this._intent.setParameter(P.view, value !== 'day' ? value : undefined);
  }

  /** Professional: positive id, or `undefined`. */
  get professional(): number | undefined {
    return readId(this._intent.getParameterAsString(P.professional));
  }

  set professional(value: number | undefined) {
    this._intent.setParameter(P.professional, value);
  }

  /** Kind: closed choice among the service categories. */
  get kind(): ScheduleKind | undefined {
    return readChoice(this._intent.getParameterAsString(P.kind), SCHEDULE_KINDS);
  }

  set kind(value: ScheduleKind | undefined) {
    this._intent.setParameter(P.kind, value);
  }

  /** The schedule screen, for the child dialogs. */
  get screen(): SchedulePresenter | undefined {
    return this._intent.attributes.get(A.screen) as SchedulePresenter | undefined;
  }

  set screen(value: SchedulePresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
