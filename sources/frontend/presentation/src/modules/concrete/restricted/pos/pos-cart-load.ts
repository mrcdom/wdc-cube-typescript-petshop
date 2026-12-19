/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The load of the POS cart (the draft sale of the address) as a collaborator of the {@link PosPresenter}, as
 * `PosSearch` is: it RECEIVES the presenter's scope and writes to it only the load's state (`loading`, `error`); the
 * cart that came goes back to the presenter (`showLoaded`), which keeps the cart. A load started after the flip comes in
 * through the presenter's `deliver` (rule 19); a retry runs within the action's turn. Its ticket only counts up
 * (rule 18): a load for another address, or one the payment overtook, stays quiet.
 */
import type { SaleDetail } from '../sales/sales.types';
import { apiFailureMessage } from '../sales/sale-tasks';
import { fetchSale } from './pos-api';
import type { PosScope } from './pos.scope';

/** What the load uses from the presenter: the turn for the answer, and where the cart goes. */
export interface PosCartLoadHost {
  deliver<T>(answer: PromiseLike<T>, apply: (value: T) => unknown, fail?: (caught: unknown) => unknown): Promise<void>;
  /** Shows the cart that came. */
  showLoaded(detail: SaleDetail): void;
}

/** The POS cart's load. */
export class PosCartLoad {
  /** Request ticket (it only counts up, rule 18). */
  private pending = 0;

  constructor(
    private readonly host: PosCartLoadHost,
    private readonly scope: PosScope,
  ) {}

  /** Loads the cart of `sale` (none: nothing to load); the answer takes its turn (`deliver`). */
  start(sale: number | undefined): void {
    if (sale === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.host.deliver(
      fetchSale(sale),
      (detail) => {
        if (token === this.pending) this.host.showLoaded(detail);
      },
      (caught) => {
        if (token === this.pending) this.fail(caught);
      },
    );
  }

  /** Loads the cart of `sale` again, within the caller's turn (the retry action). */
  async retry(sale: number): Promise<void> {
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      const detail = await fetchSale(sale);
      if (token === this.pending) this.host.showLoaded(detail);
    } catch (caught) {
      if (token === this.pending) this.fail(caught);
    }
  }

  /** Discards the cart load in flight (it was for another address, or the sale was paid meanwhile). */
  drop(): void {
    ++this.pending;
    this.scope.loading = false;
  }

  private fail(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.scope.error = message;
  }
}
