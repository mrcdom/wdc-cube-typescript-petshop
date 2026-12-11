/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "History" tab of the customer record: the pets' visits and the purchases, in a single list.
 */
import { t } from '../../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { formatDateTime, formatMoney, reuseRows } from '../../../../../domain/index';
import { apiSession, Clock } from '../../../../../infra/index';
import type { CustomerDetailKeys } from './customer-detail.key';
import type { CustomerDetailPresenter } from './customer-detail.presenter';
import { CustomerEventScope, CustomerHistoryTabScope } from './customer-history-tab.scope';
import type { CustomerTabPresenter } from './customer-tab';
import { CustomerHistoryGet, type CustomerRow } from 'petshop-shared-api';
import type { CustomerHistory } from 'petshop-shared-api';

const VISIT_STATUS = ['scheduled', 'confirmed', 'in_progress', 'ready', 'picked_up', 'cancelled'] as const;
const SALE_STATUS = ['draft', 'paid', 'cancelled'] as const;
const METHODS = ['cash', 'pix', 'debit', 'credit', 'on_account'] as const;

/** Label of a known code (or the code itself). */
function labelOf<C extends string>(codes: readonly C[], code: string, label: (code: C) => string): string {
  return (codes as readonly string[]).includes(code) ? label(code as C) : code;
}
const visitStatus = (code: string) => labelOf(VISIT_STATUS, code, (c) => t(`customers.history.visitStatus.${c}`));
const saleStatus = (code: string) => labelOf(SALE_STATUS, code, (c) => t(`customers.history.saleStatus.${c}`));
const method = (code: string) => labelOf(METHODS, code, (c) => t(`customers.history.methods.${c}`));

/** A history item, before becoming a row. */
interface HistoryItem {
  key: string;
  at: string;
  kind: 'visit' | 'purchase';
  description: string;
  status: string;
  amount: number;
}

/** Joins visits and purchases, most recent first. */
export function historyItems(history: CustomerHistory): HistoryItem[] {
  const visits = history.visits.map((v) => ({
    key: `a${v.id}`,
    at: v.start,
    kind: 'visit' as const,
    description: `${v.petName}: ${v.serviceNames.join(', ')}${v.professionalName ? ` (${v.professionalName})` : ''}`,
    status: visitStatus(v.status),
    amount: v.price,
  }));
  const sales = history.sales.map((s) => ({
    key: `v${s.id}`,
    at: s.at,
    kind: 'purchase' as const,
    description: `${t('customers.history.items', { count: s.itemCount })}${s.methods.length ? ` · ${s.methods.map(method).join(', ')}` : ''}`,
    status: saleStatus(s.status),
    amount: s.total,
  }));
  return [...visits, ...sales].sort((a, b) => b.at.localeCompare(a.at));
}

/** "History" tab. */
export class CustomerHistoryTabPresenter
  extends ChildPresenter<CustomerDetailPresenter, CustomerHistoryTabScope>
  implements CustomerTabPresenter<CustomerHistoryTabScope>
{
  private pending = 0;
  private loadedFor: number | undefined;

  constructor(owner: CustomerDetailPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new CustomerHistoryTabScope()),
    );
    this.scope.onRetry = this.action(() => this.reload());
  }

  async applyParameters(keys: CustomerDetailKeys, _initialization: boolean): Promise<void> {
    const customerId = keys.customer;
    if (customerId === undefined || customerId === this.loadedFor) return;
    this.afterCommit(() => {
      const token = this.begin(customerId);
      return this.deliver(
        new CustomerHistoryGet()
          .id(customerId)
          .run(apiSession())
          .then((o) => o.history),
        (history) => this.apply(token, history),
        (caught) => this.fail(token, caught),
      );
    });
  }

  publishParameters(_keys: CustomerDetailKeys): void {
    // no parameter of its own
  }

  showCustomer(_row: CustomerRow): void {
    // the history comes from its own request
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
      this.apply(token, (await new CustomerHistoryGet().id(customerId).run(apiSession())).history);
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
    this.scope.events = reuseRows(
      this.scope.events,
      items,
      (item) => item.key,
      (item, reuse) => {
        const row = reuse ?? new CustomerEventScope();
        row.identity = item.key;
        row.at = item.at;
        row.whenLabel = formatDateTime(item.at);
        row.kind = item.kind;
        row.kindLabel = item.kind === 'visit' ? t('customers.history.visit') : t('customers.history.sale');
        row.description = item.description;
        row.statusLabel = item.status;
        row.amount = item.amount;
        row.amountLabel = formatMoney(item.amount);
        row.update = this.update;
        return row;
      },
    );
    const paid = history.sales.filter((s) => s.status === 'paid');
    this.scope.spent = paid.reduce((sum, s) => sum + s.total, 0);
    this.scope.spentLabel = formatMoney(this.scope.spent);
    // only those that already happened (the schedule also has those booked for the coming weeks)
    const now = Clock.INSTANCE.minute(); // LOCAL day and time, like the schedule's
    const done = history.visits.filter((v) => v.status !== 'cancelled' && v.start <= now);
    this.scope.visitCount = done.length;
    this.scope.lastVisitLabel = done[0] ? formatDateTime(done[0].start) : '—';
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('customers.history.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }
}
