/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `components`: os componentes da apresentação (seletores, endereço, período) e a UI comum do renderer
 * (grades, paginação, calendário, editores, partida). it-IT. As chaves ficam sob
 * `components.` (ex.: `t('components.ui.notFound')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const it = {
  period: {
    today: 'Oggi',
    '7d': 'Ultimi 7 giorni',
    '30d': 'Ultimi 30 giorni',
    month: 'Questo mese',
    '90d': 'Ultimi 90 giorni',
    '6m': 'Ultimi 6 mesi',
    aria: 'Periodo',
  },
  customerPicker: {
    caption: 'Proprietario',
    empty: 'nome, CPF o telefono',
  },
  productPicker: {
    caption: 'Prodotto',
    option: '{sku} · {name} · {price} · {stock} pz',
    placeholder: 'Nome, SKU o codice a barre',
    chosen: 'Scelto: {label}',
  },
  address: {
    cep: 'CAP (CEP)',
    looking: 'Ricerca del CAP…',
    street: 'Via',
    number: 'Numero',
    district: 'Quartiere',
    complement: 'Complemento ({length}/{max})',
    complementHint: 'interno, scala, riferimento',
    cepNotFound: 'CAP non trovato: controllalo o compila l’indirizzo a mano.',
    cepDigits: 'Il CAP ha 8 cifre.',
    streetRequired: 'Indica la via.',
    numberRequired: 'Indica il numero civico (o "s/n").',
  },
  petCard: {
    owner: 'Proprietario: {name}',
  },
  ui: {
    loading: 'Caricamento…',
    notFound: 'Nessun risultato.',
    retry: 'Riprova',
    clear: 'Cancella',
    ok: 'OK',
    noRowsPassFilters: 'Nessuna riga corrisponde ai filtri.',
    noValue: '(senza valore)',
    filter: 'Filtra',
    filterColumn: 'Filtra {column}',
    total: 'Totale ({count})',
    pagination: 'Paginazione',
    pageRange: '{from}–{to} di {total}',
    pageOf: 'Pagina {page} di {pages}',
    firstPage: 'Prima pagina',
    previousPage: 'Pagina precedente',
    nextPage: 'Pagina successiva',
    lastPage: 'Ultima pagina',
    previousMonth: 'Mese precedente',
    nextMonth: 'Mese successivo',
    tooBig: 'Troppo grande: {files}.',
    minimum: 'Minimo',
    maximum: 'Massimo',
    editCell: '{label}: {display}. Doppio clic per modificare',
    noView: 'Non aperto:',
    noViewFor: 'nessuna view registrata per {name}.',
  },
  graph: {
    linking: 'Collegamento…',
    link: 'Collega',
    fit: 'Adatta allo schermo',
    zoomIn: 'Ingrandisci',
    zoomOut: 'Riduci',
    newName: 'Nuovo nome',
  },
  rich: {
    bold: 'Grassetto',
    italic: 'Corsivo',
    underline: 'Sottolineato',
    strike: 'Barrato',
    heading: 'Titolo',
    list: 'Elenco',
    orderedList: 'Elenco numerato',
    quote: 'Citazione',
    link: 'Link',
    linkPrompt: 'Indirizzo del link',
    image: 'Immagine (indirizzo)',
    imagePrompt: 'Indirizzo dell’immagine',
    table: 'Tabella 3×3',
    clearFormat: 'Rimuovi formattazione',
    toolbar: 'Formattazione',
    text: 'Testo',
    source: 'Mostra sorgente (HTML)',
  },
  start: {
    failed: 'Il pet shop non è riuscito ad avviarsi: {error}',
    noServiceWorker: 'Questo browser non supporta il service worker.',
    swNotControlling: 'Il service worker non ha preso il controllo della pagina.',
  },
} satisfies Shape<typeof pt>;
