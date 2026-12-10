/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Catálogo base (português do Brasil). Os outros idiomas são declarados com `satisfies Messages`: o compilador
 * aponta a chave que falta ou sobra. Mensagens em ICU MessageFormat: `{name}`, `{count, plural, one {...} other {...}}`
 * e `#` (o número do plural). Aspas simples são escape no ICU: use ’ (tipográfica) no texto.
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
import * as domain from './modules/domain';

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
    years: '{count, plural, one {# ano} other {# anos}}',
    months: '{count, plural, one {# mês} other {# meses}}',
    days: '{count, plural, one {# dia} other {# dias}}',
    range: '{min} a {max}',
  },
  profiles: {
    gerente: 'Gerente',
    recepcao: 'Recepção',
    veterinario: 'Veterinário',
    banho_tosa: 'Banho e tosa',
    caixa: 'Caixa',
  },
  sections: {
    painel: 'Painel',
    agenda: 'Agenda',
    tutores: 'Tutores',
    pets: 'Pets',
    pdv: 'PDV',
    vendas: 'Vendas',
    caixa: 'Caixa',
    servicos: 'Serviços',
    produtos: 'Produtos',
    estoque: 'Estoque',
    fornecedores: 'Fornecedores',
    campanhas: 'Campanhas',
    relatorios: 'Relatórios',
    racas: 'Raças',
    configuracoes: 'Configurações',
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
    theme: { claro: 'Claro (padrão)', escuro: 'Escuro', sistema: 'O do sistema' },
    density: { confortavel: 'Confortável (padrão)', compacta: 'Compacta' },
    themeFont: 'O do tema',
    themeFamily: 'A do tema',
    px: '{size} px',
  },
  // por módulo (um arquivo cada, em modules/)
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
  domain: domain.pt,
};

export type Messages = Shape<typeof ptBR>;
