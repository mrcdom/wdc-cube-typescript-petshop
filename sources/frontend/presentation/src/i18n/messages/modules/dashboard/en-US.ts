/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `dashboard`: en-US. As chaves ficam sob `dashboard.` (ex.: `t('dashboard.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const en = {
  title: 'Dashboard',
  subtitle: 'Indicators for {date}',
  loading: 'Loading the indicators...',
  addCard: 'Add card',
  resetCards: 'Restore cards',
  retry: 'Try again',
  empty: 'No cards on the dashboard. Use "Add card".',
  moveUp: 'Move {title} up',
  moveDown: 'Move {title} down',
  remove: 'Remove {title} from the dashboard',
  cards: {
    schedule: 'Today’s appointments',
    sales: 'Revenue',
    goals: 'Monthly goal',
    campaigns: 'Live campaigns',
    products: 'Best sellers',
    alerts: 'Stock alerts',
  },
  schedule: {
    open: 'Open the schedule',
    occupancy: 'occupancy',
    occupancyAria: 'Staff occupancy: {percent}%',
    total: '{count} appointments',
    status: '{done} done · {inProgress} in progress · {upcoming} upcoming · {cancelled} canceled',
    next: 'Next',
    nothingMore: 'Nothing else today.',
  },
  sales: {
    open: 'See sales',
    hint: '{label}: {money} in {count, plural, one {# sale} other {# sales}}',
    today: 'today, in {count} sales',
    ticket: 'average ticket',
    thousands: '{value}K',
    aria: 'Daily revenue, {period}: {total}',
  },
  goal: {
    reached: 'Goal reached: {percent}%',
    ofGoal: '{percent}% of goal',
    remaining: '{money} to go',
    congrats: 'Congratulations, team!',
    achievedOf: '{achieved} of {monthly}',
  },
  campaigns: {
    empty: 'No live campaigns.',
    carousel: 'carousel',
    show: 'Show {title}',
  },
  products: {
    hint: '{name}: {quantity} units · {money}',
    empty: 'No sales in the period.',
  },
  alerts: {
    open: 'Open stock',
    ok: 'Stock is in order.',
    lowStock: '{count, plural, one {# product below minimum} other {# products below minimum}}',
    expiring: '{count, plural, one {# batch expires within 30 days} other {# batches expire within 30 days}}',
  },
} satisfies Shape<typeof pt>;
