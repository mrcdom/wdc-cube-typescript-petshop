/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Texts of `reports`: it-IT. The keys live under `reports.` (e.g. `t('reports.title')`).
 */
import type { Shape } from '../../shape';
import type { pt } from './pt-BR';

export const it = {
  title: 'Report',
  tabs: {
    sales: 'Vendite',
    units: 'Negozi',
    services: 'Servizi',
    pets: 'Animali serviti',
    catalog: 'Catalogo',
    top: 'Più venduti',
    stock: 'Magazzino',
    referrals: 'Segnalazioni',
    basket: 'Acquistati insieme',
  },
  retry: 'Riprova',
  loading: 'Caricamento del report…',
  thousands: '{value} mila',
  moneyThousands: 'R$ {value} mila',
  count: {
    sales: '{count, plural, one {# vendita} other {# vendite}}',
    pets: '{count, plural, one {# animale} other {# animali}}',
    referrals: '{count, plural, one {# segnalazione} other {# segnalazioni}}',
    owners: '{count, plural, one {# proprietario} other {# proprietari}}',
    people: '{count, plural, one {# persona} other {# persone}}',
  },
  captions: {
    catalog: 'Vendite per categoria e prodotto nel periodo (gli 8 più venduti di ogni categoria).',
    top: 'I 5 prodotti con più ricavi in ogni categoria principale (fino a 8, quelle che hanno venduto di più nel periodo); accanto a ogni categoria, quanti clienti vi hanno comprato.',
    stock: 'Valore immobilizzato in magazzino (quantità × costo) per categoria.',
    pets: 'Animali serviti nel periodo per specie e razza.',
  },
  referralsSummary: '{links} tra {nodes}; nel grafo, le {shown} delle reti più grandi',
  sales: {
    byUnit: 'Vendite per negozio',
    byUnitAria: 'Vendite per negozio nel periodo: {total}',
    methods: 'Metodi di pagamento',
    methodsAria: 'Vendite per metodo di pagamento',
    sellers: 'Venditori',
    metric: 'Metrica',
    revenue: 'Ricavi',
    count: 'N. di vendite',
    sellersAria: 'Classifica dei venditori',
  },
  units: {
    customers: 'Proprietari registrati',
    revenueInPeriod: 'Fatturato nel periodo',
    mapError: 'La mappa non si è caricata: {error}',
    owners: '{count} proprietari',
    noUnit: '{name}: nessun negozio',
    higher: 'maggiore',
    lower: 'minore',
    map: 'Mappa per stato',
    mapMetric: 'Metrica della mappa',
    revenue: 'Fatturato',
    ownersColumn: 'Proprietari',
    loadingMap: 'Caricamento della mappa…',
    mapAria: '{metric} per stato',
    legend: '{metric}. Gli stati senza negozio sono in grigio. Confini: IBGE.',
    states: 'Stati',
    state: 'Stato',
  },
  tree: {
    name: 'Nome',
    value: 'Valore',
    share: 'Quota',
    open: 'Apri {name}',
    icicle: 'Icicle di {name}',
    petsHint: 'Clicca un settore per ingrandirlo; clicca il centro per tornare.',
    treemapHint: 'Clicca un’area per entrare; il percorso in basso torna indietro.',
    icicleHint: 'Clicca un blocco per ingrandire; clicca la fascia in alto per tornare.',
    detail: 'Dettaglio',
  },
  services: {
    revenue: 'Ricavi: categoria → servizio → taglia',
    revenueAria: 'Ricavi dei servizi: {total}',
    weekly: 'Appuntamenti per settimana',
    weeklyAria: 'Appuntamenti per settimana e categoria',
  },
  referrals: {
    node: '{name}: {count} segnalazioni',
    who: 'Chi ha segnalato chi',
    graphAria: 'Grafo delle segnalazioni: {summary}',
    top: 'Chi ha segnalato di più',
  },
  basket: {
    together: '{name}: {count} vendite insieme',
    withCenter: 'Acquistati insieme a: {name}',
    hint: 'Clicca un prodotto per metterlo al centro.',
    aria: 'Prodotti acquistati insieme a {name}',
  },
} satisfies Shape<typeof pt>;
