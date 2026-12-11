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
  /** Tutor. */
  customer: `${PREFIX}b`,
  /** Pet. */
  pet: `${PREFIX}c`,
  /** Serviços. */
  services: `${PREFIX}d`,
  /** Início. */
  start: `${PREFIX}e`,
  /** Profissional do horário escolhido. */
  professional: `${PREFIX}f`,
  /** Data dos horários livres (antes de escolher um). */
  date: `${PREFIX}g`,
} as const;

/** Passos do assistente: tutor, pet, serviços, horário, confirmação. */
export const NEW_VISIT_STEPS = 5;

/** Keys of `/store/schedule/new`. */
export class ScheduleNewKeys extends ScheduleKeys {
  static override readonly place = ScheduleKeys.place.child('new', async (app: RootPresenter) => {
    const { ScheduleNewPresenter } = await import('./schedule-new.presenter');
    return new ScheduleNewPresenter(app);
  });

  /** Passo: passo de 1 ao máximo; o padrão (1) fica fora do endereço. */
  get step(): number {
    return readStep(this._intent.getParameterAsString(P.step), NEW_VISIT_STEPS);
  }

  set step(value: number) {
    this._intent.setParameter(P.step, value > 1 ? value : undefined);
  }

  /** Tutor: id positivo, ou `undefined`. */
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

  /** Serviços: ids separados por vírgula, sem repetidos. */
  get services(): number[] {
    return readIds(this._intent.getParameterAsString(P.services));
  }

  set services(value: number[]) {
    this._intent.setParameter(P.services, writeList(value));
  }

  /** Início: data e hora ISO válidas. */
  get start(): string | undefined {
    return readIsoDateTime(this._intent.getParameterAsString(P.start));
  }

  set start(value: string | undefined) {
    this._intent.setParameter(P.start, value);
  }

  /** Profissional do horário: id positivo, ou `undefined`. */
  get slotProfessional(): number | undefined {
    return readId(this._intent.getParameterAsString(P.professional));
  }

  set slotProfessional(value: number | undefined) {
    this._intent.setParameter(P.professional, value);
  }

  /** Data dos horários livres: data ISO válida, ou `undefined` (a da agenda). */
  get slotDate(): string | undefined {
    return readIsoDate(this._intent.getParameterAsString(P.date));
  }

  set slotDate(value: string | undefined) {
    this._intent.setParameter(P.date, value);
  }
}
