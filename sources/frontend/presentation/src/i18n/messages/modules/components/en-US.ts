/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `components`: os componentes da apresentação (seletores, endereço, período) e a UI comum do renderer
 * (grades, paginação, calendário, editores, partida). en-US. As chaves ficam sob
 * `components.` (ex.: `t('components.ui.notFound')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const en = {
  period: {
    today: 'Today',
    '7d': 'Last 7 days',
    '30d': 'Last 30 days',
    month: 'This month',
    '90d': 'Last 90 days',
    '6m': 'Last 6 months',
    aria: 'Period',
  },
  customerPicker: {
    caption: 'Owner',
    empty: 'name, CPF or phone',
  },
  productPicker: {
    caption: 'Product',
    option: '{sku} · {name} · {price} · {stock} pcs',
    placeholder: 'Name, SKU or barcode',
    chosen: 'Selected: {label}',
  },
  address: {
    cep: 'ZIP code (CEP)',
    looking: 'Looking up the ZIP code…',
    street: 'Street',
    number: 'Number',
    district: 'Neighborhood',
    complement: 'Address line 2 ({length}/{max})',
    complementHint: 'apt, building, landmark',
    cepNotFound: 'ZIP code not found: check it or fill in the address by hand.',
    cepDigits: 'The ZIP code has 8 digits.',
    streetRequired: 'Enter the street.',
    numberRequired: 'Enter the number (or "s/n").',
  },
  petCard: {
    owner: 'Owner: {name}',
  },
  ui: {
    loading: 'Loading…',
    notFound: 'Nothing found.',
    retry: 'Try again',
    clear: 'Clear',
    ok: 'OK',
    noRowsPassFilters: 'No rows match the filters.',
    noValue: '(no value)',
    filter: 'Filter',
    filterColumn: 'Filter {column}',
    total: 'Total ({count})',
    pagination: 'Pagination',
    pageRange: '{from}–{to} of {total}',
    pageOf: 'Page {page} of {pages}',
    firstPage: 'First page',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    lastPage: 'Last page',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    tooBig: 'Too large: {files}.',
    minimum: 'Minimum',
    maximum: 'Maximum',
    editCell: '{label}: {display}. Double-click to edit',
    noView: 'Could not open:',
    noViewFor: 'no view registered for {name}.',
  },
  graph: {
    linking: 'Linking…',
    link: 'Link',
    fit: 'Fit to screen',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    newName: 'New name',
  },
  rich: {
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    heading: 'Heading',
    list: 'List',
    orderedList: 'Numbered list',
    quote: 'Quote',
    link: 'Link',
    linkPrompt: 'Link address',
    image: 'Image (address)',
    imagePrompt: 'Image address',
    table: '3×3 table',
    clearFormat: 'Clear formatting',
    toolbar: 'Formatting',
    text: 'Text',
    source: 'Show source (HTML)',
  },
  start: {
    failed: 'The pet shop could not start: {error}',
    noServiceWorker: 'This browser has no service worker support.',
    swNotControlling: 'The service worker did not take over the page.',
  },
} satisfies Shape<typeof pt>;
