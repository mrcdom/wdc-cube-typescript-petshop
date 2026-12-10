/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os cartões do painel: ids (o vocabulário do endereço), nomes e o conjunto padrão.
 */
import type { Period } from '../../../../components/period-picker/period';

/** Ids dos cartões, na ordem do menu "Adicionar cartão". */
export const CARD_IDS = ['agenda', 'vendas', 'metas', 'campanhas', 'produtos', 'alertas'] as const;

/** Cartão do painel. */
export type CardId = (typeof CARD_IDS)[number];

/** Nome de cada cartão. */
export const CARD_LABELS: Record<CardId, string> = {
  agenda: 'Atendimentos de hoje',
  vendas: 'Faturamento',
  metas: 'Meta do mês',
  campanhas: 'Campanhas no ar',
  produtos: 'Mais vendidos',
  alertas: 'Alertas de estoque',
};

/** Os cartões de quem não escolheu. */
export const DEFAULT_CARDS: readonly CardId[] = CARD_IDS;

/** Período dos agregados de quem não escolheu. */
export const DEFAULT_PERIOD: Period = '30d';
