/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `dashboard` (subcaminho do pacote).
 */
export {
  AgendaCardScope,
  AlertsCardScope,
  CampaignsCardScope,
  DashCardScope,
  GoalCardScope,
  NextVisitScope,
  ProductsCardScope,
  SalesCardScope,
  type CampaignBanner,
  type DailyRevenue,
  type TopProduct,
} from './card.scope';
export { CARD_IDS, CARD_LABELS, DEFAULT_CARDS, type CardId } from './cards';
export { DashboardApi, type DashboardData } from './dashboard.api';
export { DashboardKeys } from './dashboard.key';
export { DashboardPresenter } from './dashboard.presenter';
export { DashboardScope, type CardOption } from './dashboard.scope';
