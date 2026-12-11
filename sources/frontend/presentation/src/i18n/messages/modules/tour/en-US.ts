/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `tour`: en-US. As chaves ficam sob `tour.` (ex.: `t('tour.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const en = {
  title: 'Welcome to Patas & Cia',
  pageOf: '{page} of {count}',
  previous: '‹ Previous',
  next: 'Next ›',
  start: 'Get started',
  pages: 'Pages',
  page: 'Page {page}',
  p1: {
    title: 'The whole store in one place',
    a: 'Grooming and vet appointment schedule, owner and pet records, POS, cash register, stock and reports — for all four stores in the chain.',
    b: 'Choose the store at the top; the side menu shows only what your profile can access.',
  },
  p2: {
    title: 'Today’s schedule',
    a: 'See the day or the week by professional, drag an appointment to another time and follow the status of each pet.',
  },
  p3: {
    title: 'Owners and pets',
    a: 'The pet’s record gathers vaccines, medical record, weigh-ins, photos and pedigree. The owner’s, their pets and purchase history.',
  },
  p4: {
    title: 'POS and cash register',
    a: 'Sell products and completed services, take cash, Pix, card or store credit, and close the cash register checking the count.',
  },
  p5: {
    title: 'Dashboard and reports',
    a: 'Build your dashboard with the cards you want and share the link: it opens the same for whoever receives it.',
    b: 'Reports show sales, services, stock and referrals in interactive charts.',
  },
  p6: {
    title: 'Your way',
    a: 'In Settings › Appearance, choose the theme (light or dark), the density, the font and the language of the components.',
    b: 'In the demo API, simulate server slowness and failures, or go back to the original data.',
  },
} satisfies Shape<typeof pt>;
