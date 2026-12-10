/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Textos de `services`: it-IT. As chaves ficam sob `services.` (ex.: `t('services.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const it = {
  title: 'Servizi',
  sizes: { P: 'Piccola', M: 'Media', G: 'Grande', GG: 'Gigante' },
  sizePrices: { P: 'Prezzo taglia piccola', M: 'Prezzo taglia media', G: 'Prezzo taglia grande', GG: 'Prezzo taglia gigante' },
  minutes: '{minutes} min',
  hours: '{hours}h',
  hoursMinutes: '{hours}h {minutes}min',
  minutesRange: 'La durata va da 5 a 720 minuti.',
  adjustInvalid: 'Indica un adeguamento tra -50% e 100%.',
  adjusted: 'Adeguamento del {percent}% applicato ai {count} servizi mostrati (non salvato).',
  saved: '{count, plural, one {Modifiche a 1 servizio salvate.} other {Modifiche a {count} servizi salvate.}}',
  all: 'Tutti',
  tab: '{name} ({count})',
  loadFailed: 'Impossibile caricare i servizi.',
  count: '{count, plural, one {1 servizio} other {{count} servizi}}',
  changes: '{count, plural, one {1 modifica} other {{count} modifiche}}',
  summaryPending: '{total} · {changes} su {services}, non salvate',
  discard: 'Annulla modifiche',
  saving: 'Salvataggio…',
  save: 'Salva',
  newService: 'Nuovo servizio',
  categories: 'Categorie',
  adjust: 'Adeguamento (%)',
  adjustApply: 'Applica a questa scheda',
  hint: 'Doppio clic su una cella per modificarla. Le modifiche restano in sospeso finché non salvi.',
  empty: 'Nessun servizio in questa categoria.',
  colService: 'Servizio',
  colCategory: 'Categoria',
  colMinutes: 'Durata',
  cellOf: '{label} di {name}',
  form: {
    name: 'Nome',
    category: 'Categoria',
    choose: 'Scegli',
    minutes: 'Durata (min)',
    price: '{size} (R$)',
    pricePlaceholder: '0,00',
    nameRequired: 'Indica il nome.',
    categoryRequired: 'Scegli la categoria.',
    minutesError: 'Da 5 a 720 minuti.',
    priceRequired: 'Indica il prezzo.',
    categoriesFailed: 'Impossibile caricare le categorie di servizio.',
  },
} satisfies Shape<typeof pt>;
