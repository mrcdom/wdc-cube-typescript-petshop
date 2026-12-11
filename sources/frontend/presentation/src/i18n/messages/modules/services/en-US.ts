/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `services`: en-US. As chaves ficam sob `services.` (ex.: `t('services.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const en = {
  title: 'Services',
  sizes: { S: 'Small', M: 'Medium', L: 'Large', XL: 'Giant' },
  sizePrices: { S: 'Small price', M: 'Medium price', L: 'Large price', XL: 'Giant price' },
  minutes: '{minutes} min',
  hours: '{hours}h',
  hoursMinutes: '{hours}h {minutes}min',
  minutesRange: 'The duration goes from 5 to 720 minutes.',
  adjustInvalid: 'Enter an adjustment between -50% and 100%.',
  adjusted: '{percent}% adjustment applied to the {count} services shown (not saved).',
  saved: '{count, plural, one {Changes to 1 service saved.} other {Changes to {count} services saved.}}',
  all: 'All',
  tab: '{name} ({count})',
  loadFailed: 'Could not load the services.',
  count: '{count, plural, one {1 service} other {{count} services}}',
  changes: '{count, plural, one {1 change} other {{count} changes}}',
  summaryPending: '{total} · {changes} in {services}, not saved',
  discard: 'Discard',
  saving: 'Saving…',
  save: 'Save',
  newService: 'New service',
  categories: 'Categories',
  adjust: 'Adjustment (%)',
  adjustApply: 'Apply to this tab',
  hint: 'Double-click a cell to edit. Changes stay pending until saved.',
  empty: 'No services in this category.',
  colService: 'Service',
  colCategory: 'Category',
  colMinutes: 'Duration',
  cellOf: '{label} for {name}',
  form: {
    name: 'Name',
    category: 'Category',
    choose: 'Choose',
    minutes: 'Duration (min)',
    price: '{size} (R$)',
    pricePlaceholder: '0.00',
    nameRequired: 'Enter the name.',
    categoryRequired: 'Choose the category.',
    minutesError: 'From 5 to 720 minutes.',
    priceRequired: 'Enter the price.',
    categoriesFailed: 'Could not load the service categories.',
  },
} satisfies Shape<typeof pt>;
