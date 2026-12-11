/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Textos de `dashboard`: pt-BR (base). As chaves ficam sob `dashboard.` (ex.: `t('dashboard.title')`).
 */
export const pt = {
  title: 'Painel',
  subtitle: 'Indicadores de {date}',
  loading: 'Carregando os indicadores...',
  addCard: 'Adicionar cartão',
  resetCards: 'Restaurar cartões',
  retry: 'Tentar de novo',
  empty: 'Nenhum cartão no painel. Use "Adicionar cartão".',
  moveUp: 'Subir {title}',
  moveDown: 'Descer {title}',
  remove: 'Tirar {title} do painel',
  cards: {
    schedule: 'Atendimentos de hoje',
    sales: 'Faturamento',
    goals: 'Meta do mês',
    campaigns: 'Campanhas no ar',
    products: 'Mais vendidos',
    alerts: 'Alertas de estoque',
  },
  schedule: {
    open: 'Abrir a agenda',
    occupancy: 'ocupação',
    occupancyAria: 'Ocupação dos profissionais: {percent}%',
    total: '{count} atendimentos',
    status: '{done} prontos · {inProgress} em atendimento · {upcoming} a seguir · {cancelled} cancelados',
    next: 'Próximos',
    nothingMore: 'Nada mais hoje.',
  },
  sales: {
    open: 'Ver vendas',
    hint: '{label}: {money} em {count, plural, =1 {# venda} other {# vendas}}',
    today: 'hoje, em {count} vendas',
    ticket: 'ticket médio',
    thousands: '{value} mil',
    aria: 'Faturamento diário, {period}: {total}',
  },
  goal: {
    reached: 'Meta batida: {percent}%',
    ofGoal: '{percent}% da meta',
    remaining: 'Faltam {money}',
    congrats: 'Parabéns à equipe!',
    achievedOf: '{achieved} de {monthly}',
  },
  campaigns: {
    empty: 'Nenhuma campanha no ar.',
    carousel: 'carrossel',
    show: 'Mostrar {title}',
  },
  products: {
    hint: '{name}: {quantity} un. · {money}',
    empty: 'Sem vendas no período.',
  },
  alerts: {
    open: 'Abrir o estoque',
    ok: 'Estoque em ordem.',
    lowStock: '{count, plural, =1 {# produto abaixo do mínimo} other {# produtos abaixo do mínimo}}',
    expiring: '{count, plural, =1 {# lote vence em 30 dias} other {# lotes vencem em 30 dias}}',
  },
};
