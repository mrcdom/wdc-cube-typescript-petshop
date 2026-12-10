/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os cartões do painel: ids (o vocabulário do endereço), nomes e o conjunto padrão.
 */
import { t } from '../../../../i18n/i18n';
import type { Period } from '../../../../components/period-picker/period';

/** Ids dos cartões, na ordem do menu "Adicionar cartão". */
export const CARD_IDS = ['agenda', 'vendas', 'metas', 'campanhas', 'produtos', 'alertas'] as const;

/** Cartão do painel. */
export type CardId = (typeof CARD_IDS)[number];

/** Nome de cada cartão. */
export const CARD_LABELS: Record<CardId, string> = {
  get agenda() {
    return t('dashboard.cards.agenda');
  },
  get vendas() {
    return t('dashboard.cards.vendas');
  },
  get metas() {
    return t('dashboard.cards.metas');
  },
  get campanhas() {
    return t('dashboard.cards.campanhas');
  },
  get produtos() {
    return t('dashboard.cards.produtos');
  },
  get alertas() {
    return t('dashboard.cards.alertas');
  },
};

/** Os cartões de quem não escolheu. */
export const DEFAULT_CARDS: readonly CardId[] = CARD_IDS;

/** Período dos agregados de quem não escolheu. */
export const DEFAULT_PERIOD: Period = '30d';
