/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/products/list`: filters (category tree, tags, price range, stock,
 * search) and the server's product grid, in controlled mode (the query belongs to the presenter).
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { type NumberRange } from '../../../../../domain/index';
import {
  formatPriceRange,
  PRICE_BOUNDS,
  formatQuantity,
  gridQueryOf,
  STOCK_FILTER_LABELS,
  STOCK_FILTERS,
  type GridQuery,
  type StockFilter,
} from '../catalog-format';
import type { ProductGridRow } from '../products-table';

/** A category in the filter tree. */
export interface CategoryOption {
  id: number;
  parentId: number | null;
  name: string;
  /** Products of the category and its descendants. */
  count: number;
}

/** A tag in the filter cloud. */
export interface TagOption {
  tag: string;
  label: string;
  count: number;
  /** Is in the filter. */
  selected: boolean;
}

/** A filter in use (the "chip" removed with a click). */
export interface ActiveFilter {
  /** `search`, `category`, `price`, `stock` or `tag:<code>`. */
  id: string;
  label: string;
}

/** Product list screen. */
@Observable
export class ProductListScope extends Scope {
  /** Loading the grid page. */
  @observe() loading = false;
  /** Failure of the last load (the grid keeps what it had). */
  @observe() error?: string;
  /** The rows of the page. */
  @observe() rows: ProductGridRow[] = [];
  /** Total of products matching the filters. */
  @observe() total = 0;
  /** The grid query (order and page), from the address. */
  @observe() query: GridQuery = gridQueryOf(1, 25, []);

  /** Text typed in the search (mirror of the typing). */
  @observe() searchText = '';
  /** Applied search (from the address). */
  @observe() search?: string;
  /** Chosen category (from the address). */
  @observe() category?: number;
  /** The categories, for the tree. */
  @observe() categories: CategoryOption[] = [];
  /** The tags, for the cloud. */
  @observe() tags: TagOption[] = [];
  /** Chosen tags (from the address). */
  @observe() selectedTags: string[] = [];
  /** Price range (from the address), in reais. */
  @observe() price?: NumberRange;
  /** Stock status (from the address). */
  @observe() stock?: StockFilter;
  /** Name of the unit whose stock the grid shows. */
  @observe() unitName = '';

  /** The stock filters, in the choice's order. */
  readonly stockChoices = STOCK_FILTERS;
  /** Limits of the price range. */
  readonly priceBounds = PRICE_BOUNDS;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  /** Aplica a busca digitada. */
  onSearch = Scope.ASYNC_ACTION;
  onSelectCategory = Scope.ASYNC_ACTION_ONE<number | undefined>();
  onToggleTag = Scope.ASYNC_ACTION_STRING;
  /** Price range; the full range (or `undefined`) removes the filter. */
  onPriceRange = Scope.ASYNC_ACTION_ONE<NumberRange | undefined>();
  onStockFilter = Scope.ASYNC_ACTION_ONE<StockFilter | undefined>();
  /** Removes a filter in use (`ActiveFilter.id`). */
  onRemoveFilter = Scope.ASYNC_ACTION_STRING;
  onClearFilters = Scope.ASYNC_ACTION;
  /** Grid request (order, page, rows per page). */
  onQuery = Scope.ASYNC_ACTION_ONE<GridQuery>();
  /** Opens the product record. */
  onOpen = Scope.ASYNC_ACTION_NUMBER;
  onNew = Scope.ASYNC_ACTION;
  onImport = Scope.ASYNC_ACTION;
  onCategories = Scope.ASYNC_ACTION;
  onRefresh = Scope.ASYNC_ACTION;

  /** "5.000 produtos". */
  get totalLabel(): string {
    return t('products.count', { count: this.total, qty: formatQuantity(this.total) });
  }

  /** Name of the chosen category, with the path. */
  get categoryLabel(): string {
    const names: string[] = [];
    let current = this.categories.find((c) => c.id === this.category);
    for (let guard = 0; current && guard < 10; guard++) {
      names.unshift(current.name);
      const parentId = current.parentId;
      current = parentId === null ? undefined : this.categories.find((c) => c.id === parentId);
    }
    return names.join(' › ');
  }

  /** The filters in use, for the chips. */
  get activeFilters(): ActiveFilter[] {
    const list: ActiveFilter[] = [];
    if (this.search) list.push({ id: 'search', label: `“${this.search}”` });
    if (this.category !== undefined)
      list.push({ id: 'category', label: this.categoryLabel || t('products.list.categoryFilter', { id: String(this.category) }) });
    for (const tag of this.selectedTags) {
      list.push({ id: `tag:${tag}`, label: `#${this.tags.find((t) => t.tag === tag)?.label ?? tag}` });
    }
    if (this.price) list.push({ id: 'price', label: formatPriceRange(this.price) });
    if (this.stock) list.push({ id: 'stock', label: t('products.list.stockFilter', { label: STOCK_FILTER_LABELS[this.stock] }) });
    return list;
  }

  /** There is an advanced filter (price or stock): their panel starts open. */
  get hasAdvancedFilters(): boolean {
    return !!this.price || !!this.stock;
  }

  /** Position of the stock filter in the choice (0 = all). */
  get stockIndex(): number {
    return this.stock ? STOCK_FILTERS.indexOf(this.stock) + 1 : 0;
  }

  /** Labels of the stock choice (the first one is "all"). */
  get stockLabels(): string[] {
    return [t('products.list.all'), ...STOCK_FILTERS.map((filter) => STOCK_FILTER_LABELS[filter])];
  }

  /** The range shown (the chosen one or the full one). */
  get priceShown(): NumberRange {
    return this.price ?? PRICE_BOUNDS;
  }

  /** The range shown for display, written as in the filter chip ("R$ 10,00 a R$ 80,00"). */
  get priceShownLabel(): string {
    return formatPriceRange(this.priceShown);
  }
}
