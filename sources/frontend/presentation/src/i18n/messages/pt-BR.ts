/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Base catalog (Brazilian Portuguese). The other languages are declared with `satisfies Messages`: the compiler
 * points out the missing or extra key. Messages in ICU MessageFormat: `{name}`, `{count, plural, =1 {...} other {...}}`
 * and `#` (the plural number). Single quotes are an escape in ICU: use ’ (typographic) in the text.
 */
import type { Shape } from './shape';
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

export const ptBR = {
  common: {
    brand: 'Patas & Cia',
    yes: 'sim',
    no: 'não',
    notice: 'Aviso',
    close: 'Fechar',
    cancel: 'Cancelar',
    save: 'Salvar',
  },
  format: {
    years: '{count, plural, =1 {# ano} other {# anos}}',
    months: '{count, plural, =1 {# mês} other {# meses}}',
    days: '{count, plural, =1 {# dia} other {# dias}}',
    range: '{min} a {max}',
  },
  profiles: {
    manager: 'Gerente',
    receptionist: 'Recepção',
    veterinarian: 'Veterinário',
    groomer: 'Banho e tosa',
    cashier: 'Caixa',
  },
  sections: {
    dashboard: 'Painel',
    schedule: 'Agenda',
    customers: 'Tutores',
    pets: 'Pets',
    pos: 'PDV',
    sales: 'Vendas',
    cash: 'Caixa',
    services: 'Serviços',
    products: 'Produtos',
    stock: 'Estoque',
    suppliers: 'Fornecedores',
    campaigns: 'Campanhas',
    reports: 'Relatórios',
    breeds: 'Raças',
    settings: 'Configurações',
  },
  account: {
    signInSubtitle: 'Sistema das lojas. Entre para continuar.',
    user: 'Usuário',
    password: 'Senha',
    signIn: 'Entrar',
    signingIn: 'Entrando…',
    forgot: 'Esqueci a senha',
    demoHint: 'Demonstração — senha de todos: <b>{password}</b>. Usuários: {users}.',
    forgotSubtitle: 'Informe o usuário para receber as instruções.',
    send: 'Enviar instruções',
    sending: 'Enviando…',
    back: 'Voltar para entrar',
    sent: 'Se {login} existir, as instruções foram enviadas ao e-mail cadastrado (simulado).',
  },
  shell: {
    collapseMenu: 'Recolher o menu',
    expandMenu: 'Abrir o menu',
    unit: 'Unidade',
    tour: 'Tour',
    signOut: 'Sair',
    sections: 'Seções',
    previousUnit: 'anterior',
    unitChangedTitle: 'Unidade alterada',
    unitChanged: 'Você não trabalha mais na unidade {unit}; a casca passou para a sua unidade padrão.',
  },
  root: {
    sessionLost: 'Não foi possível recuperar a sessão.',
    sessionEndedTitle: 'Sessão encerrada',
    sessionEnded: 'Sua sessão terminou. Entre de novo para continuar.',
    unexpectedTitle: 'Algo deu errado',
  },
  appearance: {
    theme: { light: 'Claro (padrão)', dark: 'Escuro', system: 'O do sistema' },
    density: { comfortable: 'Confortável (padrão)', compact: 'Compacta' },
    themeFont: 'O do tema',
    themeFamily: 'A do tema',
    px: '{size} px',
  },
  // per module (one file each, in modules/)
  dashboard: dashboard.pt,
  reports: reports.pt,
  schedule: schedule.pt,
  customers: customers.pt,
  pets: pets.pt,
  pos: pos.pt,
  sales: sales.pt,
  cash: cash.pt,
  services: services.pt,
  products: products.pt,
  stock: stock.pt,
  suppliers: suppliers.pt,
  campaigns: campaigns.pt,
  breeds: breeds.pt,
  tour: tour.pt,
  settings: settings.pt,
  components: components.pt,
};

export type Messages = Shape<typeof ptBR>;
