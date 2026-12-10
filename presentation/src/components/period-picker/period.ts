/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vocabulário dos períodos (o mesmo da API: `periodo=hoje|7d|30d|mes|90d|6m`). O dono do período (painel,
 * relatórios, vendas, caixa) o lê do endereço com `readPeriod` e o mostra no seletor.
 */
import { readChoice } from '../../domain/index';

/** Códigos de período, na ordem do seletor. */
export const PERIODS = ['hoje', '7d', '30d', 'mes', '90d', '6m'] as const;

/** Período. */
export type Period = (typeof PERIODS)[number];

/** Nome de cada período, para leitura. */
export const PERIOD_LABELS: Record<Period, string> = {
  hoje: 'Hoje',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  mes: 'Este mês',
  '90d': 'Últimos 90 dias',
  '6m': 'Últimos 6 meses',
};

/** Período do endereço (escolha fechada), ou `undefined` (o dono usa o seu padrão). */
export function readPeriod(raw: string | undefined): Period | undefined {
  return readChoice(raw, PERIODS);
}

/** O período é um dos conhecidos? */
export function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}
