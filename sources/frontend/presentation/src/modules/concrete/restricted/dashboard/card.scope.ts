/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes dos cartões do painel (segmentos empilhados, padrão 9.3). Cada cartão tem o seu tipo de scope,
 * e a view desenha a moldura comum e o corpo do tipo.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';

/**
 * Moldura comum: título, posição na pilha e as ações de arrumar.
 */
@Observable
export abstract class DashCardScope extends Scope {
  @observe() title = '';
  /** Primeiro da pilha (não sobe). */
  @observe() first = false;
  /** Último da pilha (não desce). */
  @observe() last = false;
  /** Esperando os dados do painel. */
  @observe() loading = true;

  onMoveUp = Scope.ASYNC_ACTION;
  onMoveDown = Scope.ASYNC_ACTION;
  onRemove = Scope.ASYNC_ACTION;
}

/** Linha de "próximos atendimentos". */
@Observable
export class NextVisitScope extends Scope {
  /** Hora (`HH:MM`) ou dia e hora, se não for hoje. */
  @observe() when = '';
  @observe() pet = '';
  @observe() customer = '';
  @observe() services = '';
  @observe() professional = '';
  /** Cor do serviço (a mesma da agenda). */
  @observe() color = '#888888';

  onOpen = Scope.ASYNC_ACTION;
}

/** Atendimentos de hoje: contagens, ocupação e os próximos. */
@Observable
export class ScheduleCardScope extends DashCardScope {
  @observe() total = 0;
  @observe() done = 0;
  @observe() inProgress = 0;
  @observe() upcoming = 0;
  @observe() cancelled = 0;
  /** Ocupação dos profissionais (0 a 1). */
  @observe() occupancy = 0;
  @observe() next: NextVisitScope[] = [];

  onOpenSchedule = Scope.ASYNC_ACTION;

  /** Ocupação em porcentagem inteira (o mostrador). */
  get occupancyPercent(): number {
    return Math.round(this.occupancy * 100);
  }

  /** Resumo das situações, para leitura. */
  get statusLine(): string {
    return t('dashboard.schedule.status', { done: this.done, inProgress: this.inProgress, upcoming: this.upcoming, cancelled: this.cancelled });
  }
}

/** Um dia do faturamento (cru, para o gráfico). */
export interface DailyRevenue {
  /** Data ISO. */
  date: string;
  /** Centavos. */
  revenue: number;
  /** Vendas no dia. */
  count: number;
  /** Rótulo do eixo (`DD/MM`). */
  label: string;
  /** Em reais (o valor do gráfico; o eixo abrevia os milhares). */
  reais: number;
  /** Dica do ponto ("04/12: R$ 1.234,00 em 12 vendas"). */
  hint: string;
}

/** Faturamento: hoje e a série diária do período. */
@Observable
export class SalesCardScope extends DashCardScope {
  /** Centavos, hoje. */
  @observe() revenue = 0;
  /** Ticket médio de hoje, em centavos. */
  @observe() ticket = 0;
  @observe() count = 0;
  /** Nome do período da série. */
  @observe() periodLabel = '';
  /** Série diária (crua: o gráfico faz as contas). */
  @observe() daily: DailyRevenue[] = [];

  onOpenSales = Scope.ASYNC_ACTION;

  get revenueLabel(): string {
    return formatMoney(this.revenue);
  }

  get ticketLabel(): string {
    return formatMoney(this.ticket);
  }

  /** Total do período, para leitura. */
  get periodTotalLabel(): string {
    return formatMoney(this.daily.reduce((sum, day) => sum + day.revenue, 0));
  }
}

/** Meta do mês. */
@Observable
export class GoalCardScope extends DashCardScope {
  /** Centavos. */
  @observe() monthly = 0;
  /** Centavos. */
  @observe() achieved = 0;

  /** Fração atingida (0 a 1, pode passar de 1). */
  get ratio(): number {
    return this.monthly ? this.achieved / this.monthly : 0;
  }

  get achievedLabel(): string {
    return formatMoney(this.achieved);
  }

  get monthlyLabel(): string {
    return formatMoney(this.monthly);
  }

  /** "68% da meta" ou "Meta batida: 112%". */
  get ratioLabel(): string {
    const percent = Math.round(this.ratio * 100);
    return percent >= 100 ? t('dashboard.goal.reached', { percent }) : t('dashboard.goal.ofGoal', { percent });
  }

  /** O que falta, para leitura. */
  get remainingLabel(): string {
    const remaining = this.monthly - this.achieved;
    return remaining > 0 ? t('dashboard.goal.remaining', { money: formatMoney(remaining) }) : t('dashboard.goal.congrats');
  }
}

/** Uma campanha no ar (banner). */
export interface CampaignBanner {
  id: number;
  title: string;
  /** Endereço da imagem. */
  imageUrl: string;
}

/** Campanhas no ar: os banners. */
@Observable
export class CampaignsCardScope extends DashCardScope {
  @observe() banners: CampaignBanner[] = [];

  /** Abre a campanha (pelo id) no editor. */
  onOpenCampaign = Scope.ASYNC_ACTION_NUMBER;
}

/** Um produto da nuvem. */
export interface TopProduct {
  id: number;
  name: string;
  quantity: number;
  /** Centavos. */
  revenue: number;
  /** Nome curto (as três primeiras palavras), para a nuvem. */
  shortName: string;
  /** Peso na nuvem (1 a 5). */
  weight: number;
  /** Dica: quantidade e receita. */
  hint: string;
}

/** Mais vendidos no período (nuvem). */
@Observable
export class ProductsCardScope extends DashCardScope {
  @observe() products: TopProduct[] = [];

  onOpenProduct = Scope.ASYNC_ACTION_NUMBER;
}

/** Alertas de estoque. */
@Observable
export class AlertsCardScope extends DashCardScope {
  @observe() lowStock = 0;
  @observe() expiring = 0;

  onOpenStock = Scope.ASYNC_ACTION;

  get lowStockLabel(): string {
    return t('dashboard.alerts.lowStock', { count: this.lowStock });
  }

  get expiringLabel(): string {
    return t('dashboard.alerts.expiring', { count: this.expiring });
  }

  /** Tudo em ordem? */
  get clear(): boolean {
    return this.lowStock === 0 && this.expiring === 0;
  }
}
