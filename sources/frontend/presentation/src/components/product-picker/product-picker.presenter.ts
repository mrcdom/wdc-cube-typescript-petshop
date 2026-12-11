/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Product picker in the minimal shape (pattern 9.4): the chosen one is the owner's state, which shows it with
 * `show`. The search is on demand, on the server, with a request ticket (rule 6): the response to an old
 * text stays quiet, and the one that counts arrives through `deliver` (rule 19). The owner can restrict the search (active only, from one supplier only).
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import { formatMoney } from '../../domain/index';
import { t } from '../../i18n/i18n';
import { apiSession } from '../../infra/index';
import { productQuery } from '../../modules/concrete/restricted/products/products.query';
import type { ProductRow } from '../../modules/concrete/restricted/products/products.types';
import type { OwnerHandler } from '../owner-handler';
import { ProductPickerScope } from './product-picker.scope';

/** Search restrictions, read on every search (the owner can change them). */
export interface ProductPickerFilter {
  /** Only this supplier's products. */
  supplierId?: number | undefined;
  /** Unit whose stock shows in the option. */
  unitId?: number | undefined;
  /** Includes inactive ones (default: active only). */
  includeInactive?: boolean;
}

/** How many options a search brings. */
export const PICKER_PAGE_SIZE = 25;

/** Text of an option. */
export function productOptionLabel(row: ProductRow): string {
  return t('components.productPicker.option', { sku: row.sku, name: row.name, price: formatMoney(row.price), stock: String(row.stock) });
}

/** Product picker. */
export class ProductPickerPresenter extends ChildPresenter<IChildOwner, ProductPickerScope> {
  #pending = 0;
  readonly #rows = new Map<number, ProductRow>();
  readonly #filter: () => ProductPickerFilter;

  /**
   * @param owner - The host: the picker redraws in its cycle and is released with it.
   * @param onChange - Notified when the user picks a product (the owner decides and calls `show`). Runs in the
   *   picker's action (`OwnerHandler`).
   * @param filter - Search restrictions.
   */
  constructor(owner: IChildOwner, onChange: OwnerHandler<[number]>, filter: () => ProductPickerFilter = () => ({})) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new ProductPickerScope()),
    );
    this.#filter = filter;
    this.scope.onSyncText = (text) => untracked(() => (this.scope.text = text));
    this.scope.onSearch = (text) => this.search(text);
    this.scope.onPick = this.action((id: number) => onChange(id));
  }

  /** Shows the chosen one; the same value changes nothing. */
  show(selectedId: number | undefined, label?: string): void {
    if (this.scope.selectedId !== selectedId) this.scope.selectedId = selectedId;
    const text =
      selectedId === undefined ? '' : (label ?? (this.#rows.has(selectedId) ? productOptionLabel(this.#rows.get(selectedId)!) : this.scope.selectedLabel));
    if (this.scope.selectedLabel !== text) this.scope.selectedLabel = text;
  }

  /** The row of a product found in a search (price, stock), if any. */
  rowOf(id: number): ProductRow | undefined {
    return this.#rows.get(id);
  }

  /** Turns the field on or off. */
  setEnabled(enabled: boolean): void {
    if (this.scope.enabled !== enabled) this.scope.enabled = enabled;
  }

  /**
   * Searches the server; the newest response wins. Called by the view (the combo asks for the items), outside
   * an action and a flip: the "searching" goes through `untracked` (transient, outside the identity), and the response
   * arrives through `deliver`, on its turn, and is discarded if the picker has already left (rule 19).
   */
  async search(text: string): Promise<void> {
    const token = ++this.#pending;
    const filter = this.#filter();
    untracked(() => (this.scope.loading = true));
    const answer = productQuery({
      search: text.trim().slice(0, 80) || undefined,
      active: filter.includeInactive ? undefined : true,
      supplierId: filter.supplierId,
      unitId: filter.unitId,
      page: 0,
      size: PICKER_PAGE_SIZE,
      sort: [{ field: 'name', desc: false }],
    })
      .run(apiSession())
      .then((outcome) => outcome.page);
    await this.deliver(
      answer,
      (page) => {
        if (token !== this.#pending) return; // lost the race: stays quiet
        for (const row of page.items) this.#rows.set(row.id, row);
        this.scope.options = page.items.map((row) => ({ id: row.id, label: productOptionLabel(row) }));
        this.scope.total = page.total;
        this.scope.loading = false;
      },
      (caught) => {
        if (token !== this.#pending) return;
        this.scope.loading = false;
        throw caught; // reported by the owner (`unexpected`)
      },
    );
  }
}
