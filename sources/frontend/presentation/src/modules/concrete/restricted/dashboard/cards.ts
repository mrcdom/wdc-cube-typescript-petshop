/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Os cartões do painel: ids (o vocabulário do endereço), nomes e o conjunto padrão.
 */
import { t } from '../../../../i18n/i18n';
import type { Period } from '../../../../components/period-picker/period';

/** Ids dos cartões, na ordem do menu "Adicionar cartão". */
export const CARD_IDS = ['schedule', 'sales', 'goals', 'campaigns', 'products', 'alerts'] as const;

/** Cartão do painel. */
export type CardId = (typeof CARD_IDS)[number];

/** Nome de cada cartão. */
export const CARD_LABELS: Record<CardId, string> = {
  get schedule() {
    return t('dashboard.cards.schedule');
  },
  get sales() {
    return t('dashboard.cards.sales');
  },
  get goals() {
    return t('dashboard.cards.goals');
  },
  get campaigns() {
    return t('dashboard.cards.campaigns');
  },
  get products() {
    return t('dashboard.cards.products');
  },
  get alerts() {
    return t('dashboard.cards.alerts');
  },
};

/** Os cartões de quem não escolheu. */
export const DEFAULT_CARDS: readonly CardId[] = CARD_IDS;

/** Período dos agregados de quem não escolheu. */
export const DEFAULT_PERIOD: Period = '30d';
