/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/schedule` (Agenda): the place and the names it reads and writes.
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
  /** A tela da agenda: os diálogos filhos a avisam (`refresh`) depois de mudar os dados. */
  screen: `${PREFIX}e`,
} as const;

/** Valores de `view` (visão). */
export const SCHEDULE_VIEWS = ['day', 'week'] as const;

/** Valores de `kind` (tipo): as categorias de serviço da agenda. */
export const SCHEDULE_KINDS = ['bath', 'grooming', 'bath_grooming', 'beauty_care', 'consultation', 'vaccination', 'boarding'] as const;

/** Tipo de atendimento (categoria do serviço). */
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

/** View. */
export type ScheduleViewMode = (typeof SCHEDULE_VIEWS)[number];

/** Keys of `/store/schedule`. */
export class ScheduleKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('schedule', async (app: RootPresenter) => {
    const { SchedulePresenter } = await import('./schedule.presenter');
    return new SchedulePresenter(app);
  });

  /** Data: data ISO válida. */
  get date(): string | undefined {
    return readIsoDate(this._intent.getParameterAsString(P.date));
  }

  set date(value: string | undefined) {
    this._intent.setParameter(P.date, value);
  }

  /** Visão: escolha fechada. */
  get view(): ScheduleViewMode {
    return readChoice(this._intent.getParameterAsString(P.view), SCHEDULE_VIEWS) ?? 'day';
  }

  set view(value: ScheduleViewMode) {
    this._intent.setParameter(P.view, value !== 'day' ? value : undefined);
  }

  /** Profissional: id positivo, ou `undefined`. */
  get professional(): number | undefined {
    return readId(this._intent.getParameterAsString(P.professional));
  }

  set professional(value: number | undefined) {
    this._intent.setParameter(P.professional, value);
  }

  /** Tipo: escolha fechada entre as categorias de serviço. */
  get kind(): ScheduleKind | undefined {
    return readChoice(this._intent.getParameterAsString(P.kind), SCHEDULE_KINDS);
  }

  set kind(value: ScheduleKind | undefined) {
    this._intent.setParameter(P.kind, value);
  }

  /** A tela da agenda, para os diálogos filhos. */
  get screen(): SchedulePresenter | undefined {
    return this._intent.attributes.get(A.screen) as SchedulePresenter | undefined;
  }

  set screen(value: SchedulePresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
