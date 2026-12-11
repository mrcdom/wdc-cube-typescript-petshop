/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The dashboard cards: ids (the address vocabulary), names and the default set.
 */
import { t } from '../../../../i18n/i18n';
import type { Period } from '../../../../components/period-picker/period';

/** Card ids, in the order of the "Add card" menu. */
export const CARD_IDS = ['schedule', 'sales', 'goals', 'campaigns', 'products', 'alerts'] as const;

/** Dashboard card. */
export type CardId = (typeof CARD_IDS)[number];

/** Name of each card. */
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

/** The cards of whoever did not choose. */
export const DEFAULT_CARDS: readonly CardId[] = CARD_IDS;

/** Period of the aggregates for whoever did not choose. */
export const DEFAULT_PERIOD: Period = '30d';
