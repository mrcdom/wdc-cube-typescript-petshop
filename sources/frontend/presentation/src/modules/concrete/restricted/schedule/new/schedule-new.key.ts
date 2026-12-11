/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/schedule/new` (Novo agendamento): the place and the names it reads and writes.
 */
import { readId, readIds, readIsoDate, readIsoDateTime, readStep, writeList } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ScheduleKeys } from '../schedule.key';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'an';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Passo. */
  step: `${PREFIX}a`,
  /** Customer. */
  customer: `${PREFIX}b`,
  /** Pet. */
  pet: `${PREFIX}c`,
  /** Services. */
  services: `${PREFIX}d`,
  /** Start. */
  start: `${PREFIX}e`,
  /** Professional of the chosen time. */
  professional: `${PREFIX}f`,
  /** Date of the free times (before choosing one). */
  date: `${PREFIX}g`,
} as const;

/** Wizard steps: customer, pet, services, time, confirmation. */
export const NEW_VISIT_STEPS = 5;

/** Keys of `/store/schedule/new`. */
export class ScheduleNewKeys extends ScheduleKeys {
  static override readonly place = ScheduleKeys.place.child('new', async (app: RootPresenter) => {
    const { ScheduleNewPresenter } = await import('./schedule-new.presenter');
    return new ScheduleNewPresenter(app);
  });

  /** Step: from 1 to the maximum; the default (1) stays out of the address. */
  get step(): number {
    return readStep(this._intent.getParameterAsString(P.step), NEW_VISIT_STEPS);
  }

  set step(value: number) {
    this._intent.setParameter(P.step, value > 1 ? value : undefined);
  }

  /** Customer: positive id, or `undefined`. */
  get customer(): number | undefined {
    return readId(this._intent.getParameterAsString(P.customer));
  }

  set customer(value: number | undefined) {
    this._intent.setParameter(P.customer, value);
  }

  /** Pet: positive id, or `undefined`. */
  get pet(): number | undefined {
    return readId(this._intent.getParameterAsString(P.pet));
  }

  set pet(value: number | undefined) {
    this._intent.setParameter(P.pet, value);
  }

  /** Services: comma-separated ids, without repeats. */
  get services(): number[] {
    return readIds(this._intent.getParameterAsString(P.services));
  }

  set services(value: number[]) {
    this._intent.setParameter(P.services, writeList(value));
  }

  /** Start: valid ISO date and time. */
  get start(): string | undefined {
    return readIsoDateTime(this._intent.getParameterAsString(P.start));
  }

  set start(value: string | undefined) {
    this._intent.setParameter(P.start, value);
  }

  /** Professional of the time: positive id, or `undefined`. */
  get slotProfessional(): number | undefined {
    return readId(this._intent.getParameterAsString(P.professional));
  }

  set slotProfessional(value: number | undefined) {
    this._intent.setParameter(P.professional, value);
  }

  /** Date of the free times: valid ISO date, or `undefined` (the schedule's). */
  get slotDate(): string | undefined {
    return readIsoDate(this._intent.getParameterAsString(P.date));
  }

  set slotDate(value: string | undefined) {
    this._intent.setParameter(P.date, value);
  }
}
