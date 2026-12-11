/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Vocabulary of the periods (the same as the API's: `period=today|7d|30d|month|90d|6m`). The owner of the period (dashboard,
 * reports, sales, cash register) reads it from the address with `readPeriod` and shows it in the picker.
 */
import { readChoice } from '../../domain/index';
import { t } from '../../i18n/i18n';

/** Period codes, in the picker's order. */
export const PERIODS = ['today', '7d', '30d', 'month', '90d', '6m'] as const;

/** Period. */
export type Period = (typeof PERIODS)[number];

/** Name of each period, for display. */
export const PERIOD_LABELS: Record<Period, string> = {
  get today() {
    return t('components.period.today');
  },
  get '7d'() {
    return t('components.period.7d');
  },
  get '30d'() {
    return t('components.period.30d');
  },
  get month() {
    return t('components.period.month');
  },
  get '90d'() {
    return t('components.period.90d');
  },
  get '6m'() {
    return t('components.period.6m');
  },
};

/** Period from the address (closed choice), or `undefined` (the owner uses its default). */
export function readPeriod(raw: string | undefined): Period | undefined {
  return readChoice(raw, PERIODS);
}

/** Is the period one of the known ones? */
export function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}
