/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Catálogo em inglês dos EUA (mesmas chaves do pt-BR).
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

export const enUS = {
  common: {
    brand: 'Patas & Cia',
    yes: 'yes',
    no: 'no',
    notice: 'Notice',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
  },
  format: {
    years: '{count, plural, one {# year} other {# years}}',
    months: '{count, plural, one {# month} other {# months}}',
    days: '{count, plural, one {# day} other {# days}}',
    range: '{min} to {max}',
  },
  profiles: {
    gerente: 'Manager',
    recepcao: 'Front desk',
    veterinario: 'Veterinarian',
    banho_tosa: 'Grooming',
    caixa: 'Cashier',
  },
  sections: {
    painel: 'Dashboard',
    agenda: 'Schedule',
    tutores: 'Owners',
    pets: 'Pets',
    pdv: 'POS',
    vendas: 'Sales',
    caixa: 'Cash register',
    servicos: 'Services',
    produtos: 'Products',
    estoque: 'Stock',
    fornecedores: 'Suppliers',
    campanhas: 'Campaigns',
    relatorios: 'Reports',
    racas: 'Breeds',
    configuracoes: 'Settings',
  },
  account: {
    signInSubtitle: 'Store system. Sign in to continue.',
    user: 'Username',
    password: 'Password',
    signIn: 'Sign in',
    signingIn: 'Signing in…',
    forgot: 'Forgot my password',
    demoHint: 'Demo — password for everyone: <b>{password}</b>. Users: {users}.',
    forgotSubtitle: 'Enter your username to receive the instructions.',
    send: 'Send instructions',
    sending: 'Sending…',
    back: 'Back to sign in',
    sent: 'If {login} exists, the instructions were sent to the registered e-mail (simulated).',
  },
  shell: {
    collapseMenu: 'Collapse the menu',
    expandMenu: 'Expand the menu',
    unit: 'Store',
    tour: 'Tour',
    signOut: 'Sign out',
    sections: 'Sections',
    previousUnit: 'previous',
    unitChangedTitle: 'Store changed',
    unitChanged: 'You no longer work at the {unit} store; the app switched to your default store.',
  },
  root: {
    sessionLost: 'Could not restore the session.',
    sessionEndedTitle: 'Session ended',
    sessionEnded: 'Your session has ended. Sign in again to continue.',
    unexpectedTitle: 'Something went wrong',
  },
  appearance: {
    theme: { claro: 'Light (default)', escuro: 'Dark', sistema: 'System' },
    density: { confortavel: 'Comfortable (default)', compacta: 'Compact' },
    themeFont: 'Theme default',
    themeFamily: 'Theme default',
    px: '{size} px',
  },
  // por módulo (um arquivo cada, em modules/)
  dashboard: dashboard.en,
  reports: reports.en,
  schedule: schedule.en,
  customers: customers.en,
  pets: pets.en,
  pos: pos.en,
  sales: sales.en,
  cash: cash.en,
  services: services.en,
  products: products.en,
  stock: stock.en,
  suppliers: suppliers.en,
  campaigns: campaigns.en,
  breeds: breeds.en,
  tour: tour.en,
  settings: settings.en,
  components: components.en,
  domain: domain.en,
} satisfies Messages;
