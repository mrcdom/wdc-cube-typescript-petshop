/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Vocabulário dos períodos (o mesmo da API: `periodo=today|7d|30d|mes|90d|6m`). O dono do período (painel,
 * relatórios, vendas, caixa) o lê do endereço com `readPeriod` e o mostra no seletor.
 */
import { readChoice } from '../../domain/index';
import { t } from '../../i18n/i18n';

/** Códigos de período, na ordem do seletor. */
export const PERIODS = ['today', '7d', '30d', 'month', '90d', '6m'] as const;

/** Período. */
export type Period = (typeof PERIODS)[number];

/** Nome de cada período, para leitura. */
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

/** Período do endereço (escolha fechada), ou `undefined` (o dono usa o seu padrão). */
export function readPeriod(raw: string | undefined): Period | undefined {
  return readChoice(raw, PERIODS);
}

/** O período é um dos conhecidos? */
export function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}
