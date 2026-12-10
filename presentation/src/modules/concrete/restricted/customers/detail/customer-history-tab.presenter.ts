/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aba "Histórico" da ficha do tutor: atendimentos dos pets e compras, numa lista só.
 */
import { ChildPresenter, untracked } from 'wdc-cube';
import { formatDateTime, formatMoney, reuseRows } from '../../../../../domain/index';
import { Clock } from '../../../../../infra/index';
import { CustomersApi, type CustomerHistory, type CustomerRow } from '../customers.api';
import type { CustomerDetailKeys } from './customer-detail.key';
import type { CustomerDetailPresenter } from './customer-detail.presenter';
import { CustomerEventScope, CustomerHistoryTabScope } from './customer-history-tab.scope';
import type { CustomerTabPresenter } from './customer-tab';

const VISIT_STATUS: Record<string, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  em_atendimento: 'Em atendimento',
  pronto: 'Pronto',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};
const SALE_STATUS: Record<string, string> = { rascunho: 'Em aberto', paga: 'Paga', cancelada: 'Cancelada' };
const METHOD: Record<string, string> = { dinheiro: 'dinheiro', pix: 'Pix', debito: 'débito', credito: 'crédito', fiado: 'fiado' };

/** Um item do histórico, antes de virar linha. */
interface HistoryItem {
  key: string;
  at: string;
  kind: 'atendimento' | 'compra';
  description: string;
  status: string;
  amount: number;
}

/** Junta atendimentos e compras, mais recentes primeiro. */
export function historyItems(history: CustomerHistory): HistoryItem[] {
  const visits = history.visits.map((v) => ({
    key: `a${v.id}`,
    at: v.start,
    kind: 'atendimento' as const,
    description: `${v.petName}: ${v.serviceNames.join(', ')}${v.professionalName ? ` (${v.professionalName})` : ''}`,
    status: VISIT_STATUS[v.status] ?? v.status,
    amount: v.price,
  }));
  const sales = history.sales.map((s) => ({
    key: `v${s.id}`,
    at: s.at,
    kind: 'compra' as const,
    description: `${s.itemCount} ${s.itemCount === 1 ? 'item' : 'itens'}${s.methods.length ? ` · ${s.methods.map((m) => METHOD[m] ?? m).join(', ')}` : ''}`,
    status: SALE_STATUS[s.status] ?? s.status,
    amount: s.total,
  }));
  return [...visits, ...sales].sort((a, b) => b.at.localeCompare(a.at));
}

/** Aba "Histórico". */
export class CustomerHistoryTabPresenter
  extends ChildPresenter<CustomerDetailPresenter, CustomerHistoryTabScope>
  implements CustomerTabPresenter<CustomerHistoryTabScope>
{
  private pending = 0;
  private loadedFor: number | undefined;

  constructor(owner: CustomerDetailPresenter) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(owner, untracked(() => new CustomerHistoryTabScope()));
    this.scope.onRetry = this.action(() => this.reload());
  }

  async applyParameters(keys: CustomerDetailKeys, _initialization: boolean): Promise<void> {
    const customerId = keys.customer;
    if (customerId === undefined || customerId === this.loadedFor) return;
    this.afterCommit(() => {
      const token = this.begin(customerId);
      return this.deliver(
        CustomersApi.INSTANCE.history(customerId),
        (history) => this.apply(token, history),
        (caught) => this.fail(token, caught),
      );
    });
  }

  publishParameters(_keys: CustomerDetailKeys): void {
    // sem parâmetro próprio
  }

  showCustomer(_row: CustomerRow): void {
    // o histórico vem do próprio pedido
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  private async reload(): Promise<void> {
    const customerId = this.loadedFor ?? this.owner.customerId;
    if (customerId === undefined) return;
    const token = this.begin(customerId);
    try {
      this.apply(token, await CustomersApi.INSTANCE.history(customerId));
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private begin(customerId: number): number {
    if (customerId !== this.loadedFor) this.scope.events = [];
    this.loadedFor = customerId;
    this.scope.loading = true;
    return ++this.pending;
  }

  private apply(token: number, history: CustomerHistory): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    const items = historyItems(history);
    this.scope.events = reuseRows(this.scope.events, items, (item) => item.key, (item, reuse) => {
      const row = reuse ?? new CustomerEventScope();
      row.identity = item.key;
      row.at = item.at;
      row.whenLabel = formatDateTime(item.at);
      row.kind = item.kind;
      row.kindLabel = item.kind === 'atendimento' ? 'Atendimento' : 'Compra';
      row.description = item.description;
      row.statusLabel = item.status;
      row.amount = item.amount;
      row.amountLabel = formatMoney(item.amount);
      row.update = this.update;
      return row;
    });
    const paid = history.sales.filter((s) => s.status === 'paga');
    this.scope.spent = paid.reduce((sum, s) => sum + s.total, 0);
    this.scope.spentLabel = formatMoney(this.scope.spent);
    // só os que já aconteceram (a agenda tem também os marcados para as próximas semanas)
    const now = Clock.INSTANCE.minute(); // dia e hora LOCAIS, como os da agenda
    const done = history.visits.filter((v) => v.status !== 'cancelado' && v.start <= now);
    this.scope.visitCount = done.length;
    this.scope.lastVisitLabel = done[0] ? formatDateTime(done[0].start) : '—';
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = `Não foi possível carregar o histórico. ${caught instanceof Error ? caught.message : ''}`.trim();
  }
}
