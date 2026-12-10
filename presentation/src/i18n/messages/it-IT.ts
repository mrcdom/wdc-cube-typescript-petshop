/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Catálogo em italiano (mesmas chaves do pt-BR).
 */
import * as dashboard from './modules/dashboard';
import * as reports from './modules/reports';
import * as schedule from './modules/schedule';
import * as customers from './modules/customers';
import * as pets from './modules/pets';
import * as pos from './modules/pos';
import * as sales from './modules/sales';
import * as cash from './modules/cash';
import * as services from './modules/services';
import * as products from './modules/products';
import * as stock from './modules/stock';
import * as suppliers from './modules/suppliers';
import * as campaigns from './modules/campaigns';
import * as breeds from './modules/breeds';
import * as tour from './modules/tour';
import * as settings from './modules/settings';
import * as components from './modules/components';
import * as domain from './modules/domain';
import type { Messages } from './pt-BR';

export const itIT = {
  common: {
    brand: 'Patas & Cia',
    yes: 'sì',
    no: 'no',
    notice: 'Avviso',
    close: 'Chiudi',
    cancel: 'Annulla',
    save: 'Salva',
  },
  format: {
    years: '{count, plural, one {# anno} other {# anni}}',
    months: '{count, plural, one {# mese} other {# mesi}}',
    days: '{count, plural, one {# giorno} other {# giorni}}',
    range: 'da {min} a {max}',
  },
  profiles: {
    gerente: 'Responsabile',
    recepcao: 'Reception',
    veterinario: 'Veterinario',
    banho_tosa: 'Toelettatura',
    caixa: 'Cassa',
  },
  sections: {
    painel: 'Cruscotto',
    agenda: 'Agenda',
    tutores: 'Proprietari',
    pets: 'Animali',
    pdv: 'Punto vendita',
    vendas: 'Vendite',
    caixa: 'Cassa',
    servicos: 'Servizi',
    produtos: 'Prodotti',
    estoque: 'Magazzino',
    fornecedores: 'Fornitori',
    campanhas: 'Campagne',
    relatorios: 'Report',
    racas: 'Razze',
    configuracoes: 'Impostazioni',
  },
  account: {
    signInSubtitle: 'Gestionale dei negozi. Accedi per continuare.',
    user: 'Utente',
    password: 'Password',
    signIn: 'Accedi',
    signingIn: 'Accesso in corso…',
    forgot: 'Ho dimenticato la password',
    demoHint: 'Demo — password per tutti: <b>{password}</b>. Utenti: {users}.',
    forgotSubtitle: 'Inserisci l’utente per ricevere le istruzioni.',
    send: 'Invia istruzioni',
    sending: 'Invio in corso…',
    back: 'Torna all’accesso',
    sent: 'Se {login} esiste, le istruzioni sono state inviate all’e-mail registrata (simulato).',
  },
  shell: {
    collapseMenu: 'Comprimi il menu',
    expandMenu: 'Espandi il menu',
    unit: 'Negozio',
    tour: 'Tour',
    signOut: 'Esci',
    sections: 'Sezioni',
    previousUnit: 'precedente',
    unitChangedTitle: 'Negozio cambiato',
    unitChanged: 'Non lavori più nel negozio {unit}; l’app è passata al tuo negozio predefinito.',
  },
  root: {
    sessionLost: 'Impossibile ripristinare la sessione.',
    sessionEndedTitle: 'Sessione terminata',
    sessionEnded: 'La tua sessione è terminata. Accedi di nuovo per continuare.',
    unexpectedTitle: 'Qualcosa è andato storto',
  },
  appearance: {
    theme: { claro: 'Chiaro (predefinito)', escuro: 'Scuro', sistema: 'Quello di sistema' },
    density: { confortavel: 'Comoda (predefinita)', compacta: 'Compatta' },
    themeFont: 'Quella del tema',
    themeFamily: 'Quella del tema',
    px: '{size} px',
  },
  // por módulo (um arquivo cada, em modules/)
  dashboard: dashboard.it,
  reports: reports.it,
  schedule: schedule.it,
  customers: customers.it,
  pets: pets.it,
  pos: pos.it,
  sales: sales.it,
  cash: cash.it,
  services: services.it,
  products: products.it,
  stock: stock.it,
  suppliers: suppliers.it,
  campaigns: campaigns.it,
  breeds: breeds.it,
  tour: tour.it,
  settings: settings.it,
  components: components.it,
  domain: domain.it,
} satisfies Messages;
