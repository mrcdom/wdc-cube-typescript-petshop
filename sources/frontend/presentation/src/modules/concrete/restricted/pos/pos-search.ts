/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The POS search and the service catalog, as a collaborator of the {@link PosPresenter}.
 *
 * Decision on who changes the scope: this collaborator RECEIVES the presenter's scope, explicitly in the
 * constructor, and writes to it only the search part (`results`, `searching`, `shortcuts`, the failure
 * notice). The actions still belong to the presenter (`this.action(...)`), which calls the methods here from
 * within its turn; responses outside the turn come in through the presenter's `deliver` (rule 19). The
 * collaborator's own state (tickets, the text the result answers, the catalog) is the same one the presenter kept
 * outside the journal: tickets only count up (rule 18) and the rest is cache, not identity.
 */
import type { AnimalSize, Service } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { apiFailureMessage } from '../sales/sale-tasks';
import { fetchServices, searchProducts } from './pos-api';
import { MIN_SEARCH, resultsResized, searchResultsOf } from './pos-cart';
import { serviceHitOf, shortcutsOf, type PosProductHit, type SearchHit } from './pos-lines';
import type { PosScope } from './pos.scope';

/** What the search uses from the presenter: the turn for the responses and the shell's unit. */
export interface PosSearchHost {
  deliver<T>(answer: PromiseLike<T>, apply: (value: T) => unknown, fail?: (caught: unknown) => unknown): Promise<void>;
  unitId(): number;
}

/** POS search (products and counter services) and service shortcuts. */
export class PosSearch {
  private pending = 0;
  /** The (trimmed) text {@link PosScope.results} answers: Enter checks it before adding the first one. */
  private resultsFor = '';
  /** The service catalog (loaded once). */
  private services: Service[] = [];

  constructor(
    private readonly host: PosSearchHost,
    private readonly scope: PosScope,
  ) {}

  /**
   * Searches without holding the turn: the response arrives through `deliver` (rule 19), and the cashier can keep
   * working on the cart while it does not come. The ticket discards the response to an old typing.
   */
  search(text: string): void {
    const token = ++this.pending;
    const query = text.trim();
    if (query.length < MIN_SEARCH) {
      this.show(query, []);
      return;
    }
    this.scope.searching = true;
    void this.host.deliver(
      searchProducts(this.host.unitId(), query),
      (page) => {
        if (token !== this.pending) return; // a newer typing won (rule 6)
        this.show(query, page.items);
      },
      (caught) => {
        if (token === this.pending) this.fail(caught);
      },
    );
  }

  /**
   * Makes sure the result on show is the one for `query`, searching now if it is not (the caller already has the
   * turn). Returns `false` if there is no result of it to use (short text, lost race, failure).
   */
  async ensureFor(query: string): Promise<boolean> {
    if (query === this.resultsFor) return true;
    const token = ++this.pending; // the pause's search, if it still comes, stays quiet
    if (query.length < MIN_SEARCH) {
      this.show(query, []);
      return false;
    }
    this.scope.searching = true;
    try {
      const page = await searchProducts(this.host.unitId(), query);
      if (token !== this.pending) return false;
      this.show(query, page.items);
      return true;
    } catch (caught) {
      if (token === this.pending) this.fail(caught);
      return false;
    }
  }

  /** The service of a shortcut, as a search item, at the chosen size. */
  serviceHit(serviceId: number): SearchHit | undefined {
    const service = this.services.find((candidate) => candidate.id === serviceId);
    return service ? serviceHitOf(service, this.scope.size) : undefined;
  }

  /** The size changed: shortcuts and search services at its price. */
  resize(size: AnimalSize): void {
    this.scope.shortcuts = shortcutsOf(this.services, size);
    this.scope.results = resultsResized(this.scope.results, this.services, size);
  }

  /** Services (shortcuts and search): once, after the flip. */
  loadServices(): void {
    void this.host.deliver(
      fetchServices(),
      (services) => {
        this.services = services;
        this.scope.shortcuts = shortcutsOf(services, this.scope.size);
      },
      (caught) => {
        // without the service catalog, the POS carries on with products only
        if (apiFailureMessage(caught) === undefined) throw caught;
      },
    );
  }

  /** The result of the search for `query`. */
  private show(query: string, items: readonly PosProductHit[]): void {
    this.resultsFor = query;
    this.scope.searching = false;
    this.scope.results = searchResultsOf(query, items, this.services, this.scope.size);
  }

  private fail(caught: unknown): void {
    this.scope.searching = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.resultsFor = '';
    this.scope.results = [];
    this.scope.notice = t('pos.searchFailed', { message });
  }
}
