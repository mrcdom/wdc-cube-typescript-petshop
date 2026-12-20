/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list's search box (a dedicated child of the list): the text typed, applied with Enter as the words
 * search (each word in the name, SKU, EAN or category), or a suggestion chosen, applied as the exact name or SKU it
 * names (the list then holds the suggestion's count); and the suggestions themselves (`ProductSuggest`) — asked
 * {@link SUGGEST_DELAY_MS} after the last key, over the list's other filters, the newest winning (each key, an applied
 * search or closing them silences the older ones); a failure only closes them. What the box applies is the list's
 * state (the address): the box hands it over, one search at a time (the words, the name or the SKU; the others off).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { apiSession } from '../../../../../../infra/index';
import type { OwnerHandler } from '../../../../../../components/owner-handler';
import { EXACT_MAX } from '../../products.key';
import { productSuggestQuery, type ProductFilters } from '../../products.query';
import type { BoxSearch } from '../product-list-filters';
import { ProductSearchBoxScope, suggestionOptions } from './product-search-box.scope';

/** How long after the last key the search box asks for suggestions (ms). */
export const SUGGEST_DELAY_MS = 250;

/** The fewest characters the search box asks suggestions for. */
export const SUGGEST_MIN_LENGTH = 2;

/** The longest words search applied. */
const SEARCH_MAX = 80;

/** The list's filters the suggestions are asked over (all but the box's own: the words, the exact name or SKU). */
export type SuggestFilters = Omit<ProductFilters, 'page' | 'size' | 'sort' | 'search' | 'name' | 'sku'>;

/** What the box asks of the list. */
export interface ProductSearchBoxHandlers {
  /** Applies the box's search (the words, or a suggestion's exact name or SKU); runs inside the box's action. */
  onApply: OwnerHandler<[BoxSearch]>;
  /** The list's other filters, at the moment the suggestions are asked. */
  filters: () => SuggestFilters;
}

/** The product list's search box. */
export class ProductSearchBoxPresenter extends ChildPresenter<IChildOwner, ProductSearchBoxScope> {
  // the timer after the last key and the ticket of the suggestions (rule 6: only counts up)
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending = 0;
  private readonly suggestNow: () => Promise<void>;

  constructor(
    owner: IChildOwner,
    private readonly handlers: ProductSearchBoxHandlers,
  ) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new ProductSearchBoxScope()),
    );
    const scope = this.scope;
    scope.onSyncText = (text) => this.typed(text);
    scope.onSearch = this.action(this.onSearch);
    scope.onPick = this.action(this.onPick);
    scope.onDismiss = () => this.dismiss();
    this.suggestNow = this.action(this.onSuggest);
  }

  override release(): void {
    this.cancel();
    super.release();
  }

  /**
   * The applied search (from the address: the words, or the exact name or SKU chosen). The text goes back to it only
   * when it changes: passing through the path (opening and closing the import) does not erase what was typed and not
   * yet applied.
   */
  show(search: string | undefined): void {
    const scope = this.scope;
    if (search !== scope.search) scope.text = search ?? '';
    scope.search = search;
  }

  /** Mirror of the typing (rule 18: outside the journal); the suggestions a moment after the last key. */
  private typed(text: string): void {
    untracked(() => (this.scope.text = text));
    this.cancel();
    if (text.trim().length < SUGGEST_MIN_LENGTH) {
      untracked(() => (this.scope.suggestions = []));
      return;
    }
    // the timer calls an action (rule 19): the request enters the queue like any outside request
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.suggestNow();
    }, SUGGEST_DELAY_MS);
  }

  /** Enter, the button: the words typed (none: no search). */
  protected async onSearch(): Promise<void> {
    this.close();
    await this.handlers.onApply({ search: this.scope.text.trim().slice(0, SEARCH_MAX) || undefined, name: undefined, sku: undefined });
  }

  /** A suggestion chosen: the list by its exact value — the name as it reads, or the SKU — the box showing it. */
  protected async onPick(id: string): Promise<void> {
    const option = this.scope.suggestions.find((s) => s.id === id);
    this.close();
    if (!option) return;
    const value = option.value.slice(0, EXACT_MAX);
    this.scope.text = value;
    await this.handlers.onApply({ search: undefined, name: option.kind === 'name' ? value : undefined, sku: option.kind === 'sku' ? value : undefined });
  }

  /** Asks the suggestions of the text typed, over the list's other filters; the newest wins. */
  protected async onSuggest(): Promise<void> {
    const text = this.scope.text.trim().slice(0, SEARCH_MAX);
    if (text.length < SUGGEST_MIN_LENGTH) return;
    const token = ++this.pending;
    const answer = productSuggestQuery(text, this.handlers.filters())
      .run(apiSession())
      .then((outcome) => outcome.suggestions);
    void this.deliver(
      answer,
      (found) => {
        if (token === this.pending) this.scope.suggestions = suggestionOptions(found);
      },
      () => {
        // the box keeps working without them
        if (token === this.pending) this.scope.suggestions = [];
      },
    );
  }

  /** Closes the suggestions until the next key (Escape, leaving the box): a view handler, outside the journal. */
  private dismiss(): void {
    this.cancel();
    untracked(() => (this.scope.suggestions = []));
  }

  /** No suggestion pending, none shown (inside an action). */
  private close(): void {
    this.cancel();
    this.scope.suggestions = [];
  }

  /** The timer stopped and the ticket moved on: an answer on the way stays quiet. */
  private cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    ++this.pending;
  }
}
