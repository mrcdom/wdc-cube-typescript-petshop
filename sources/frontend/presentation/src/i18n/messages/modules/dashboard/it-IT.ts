/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `dashboard`: it-IT. As chaves ficam sob `dashboard.` (ex.: `t('dashboard.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const it = {
  title: 'Cruscotto',
  subtitle: 'Indicatori del {date}',
  loading: 'Caricamento degli indicatori...',
  addCard: 'Aggiungi scheda',
  resetCards: 'Ripristina schede',
  retry: 'Riprova',
  empty: 'Nessuna scheda nel cruscotto. Usa "Aggiungi scheda".',
  moveUp: 'Sposta su {title}',
  moveDown: 'Sposta giù {title}',
  remove: 'Togli {title} dal cruscotto',
  cards: {
    schedule: 'Appuntamenti di oggi',
    sales: 'Fatturato',
    goals: 'Obiettivo del mese',
    campaigns: 'Campagne attive',
    products: 'Più venduti',
    alerts: 'Avvisi di magazzino',
  },
  schedule: {
    open: 'Apri l’agenda',
    occupancy: 'occupazione',
    occupancyAria: 'Occupazione del personale: {percent}%',
    total: '{count} appuntamenti',
    status: '{done} conclusi · {inProgress} in corso · {upcoming} in arrivo · {cancelled} annullati',
    next: 'Prossimi',
    nothingMore: 'Nient’altro per oggi.',
  },
  sales: {
    open: 'Vedi vendite',
    hint: '{label}: {money} in {count, plural, one {# vendita} other {# vendite}}',
    today: 'oggi, in {count} vendite',
    ticket: 'scontrino medio',
    thousands: '{value} mila',
    aria: 'Fatturato giornaliero, {period}: {total}',
  },
  goal: {
    reached: 'Obiettivo raggiunto: {percent}%',
    ofGoal: '{percent}% dell’obiettivo',
    remaining: 'Mancano {money}',
    congrats: 'Complimenti alla squadra!',
    achievedOf: '{achieved} su {monthly}',
  },
  campaigns: {
    empty: 'Nessuna campagna attiva.',
    carousel: 'carosello',
    show: 'Mostra {title}',
  },
  products: {
    hint: '{name}: {quantity} pz. · {money}',
    empty: 'Nessuna vendita nel periodo.',
  },
  alerts: {
    open: 'Apri il magazzino',
    ok: 'Magazzino in ordine.',
    lowStock: '{count, plural, one {# prodotto sotto il minimo} other {# prodotti sotto il minimo}}',
    expiring: '{count, plural, one {# lotto scade entro 30 giorni} other {# lotti scadono entro 30 giorni}}',
  },
} satisfies Shape<typeof pt>;
