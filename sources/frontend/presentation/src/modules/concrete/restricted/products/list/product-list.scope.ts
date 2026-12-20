/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/products/list`: filters (category tree, tags, price range, stock,
 * search, the exact name or SKU of a suggestion chosen) and the server's product grid, in controlled mode (the query belongs to the presenter); the panel's counts
 * (the facets: each choice's products under the other filters) and the search box's suggestions.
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
import { PRICE_BUCKETS, type ProductFacets } from 'petshop-shared-api';
import { priceBucketOptions, type PriceBucketOption } from './product-facets';
import type { ProductSearchBoxScope } from './search-box/product-search-box.scope';

/** A category in the filter tree. */
export interface CategoryOption {
  id: number;
  parentId: number | null;
  name: string;
  /** Products of the category and its descendants (under the other filters, once the facets arrived). */
  count: number;
}

/** A tag in the filter cloud. */
export interface TagOption {
  tag: string;
  label: string;
  /** Products with the tag (under the other filters, once the facets arrived). */
  count: number;
  /** Is in the filter. */
  selected: boolean;
  /** No product with the tag under the other filters: greyed out, and only removable (when selected). */
  empty: boolean;
}

/** A filter in use (the "chip" removed with a click). */
export interface ActiveFilter {
  /** `search`, `name`, `sku`, `category`, `price`, `stock` or `tag:<code>`. */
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

  /** The search box (its own presenter: the text typed, the suggestions). */
  @observe() searchBox?: ProductSearchBoxScope;
  /** Applied search (from the address). */
  @observe() search?: string;
  /** Exact name chosen among the suggestions (from the address). */
  @observe() name?: string;
  /** Exact SKU chosen among the suggestions (from the address). */
  @observe() sku?: string;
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
  /** The counts of the panel for the filters in use (the newest that arrived); `undefined` before the first. */
  @observe() facets?: ProductFacets;

  /** The stock filters, in the choice's order. */
  readonly stockChoices = STOCK_FILTERS;
  /** Limits of the price range. */
  readonly priceBounds = PRICE_BOUNDS;

  onSelectCategory = Scope.ASYNC_ACTION_ONE<number | undefined>();
  onToggleTag = Scope.ASYNC_ACTION_STRING;
  /** Price range; the full range (or `undefined`) removes the filter. */
  onPriceRange = Scope.ASYNC_ACTION_ONE<NumberRange | undefined>();
  onStockFilter = Scope.ASYNC_ACTION_ONE<StockFilter | undefined>();
  /** A price bucket as the price filter (`PriceBucketOption.index`); the chosen one again removes it. */
  onPriceBucket = Scope.ASYNC_ACTION_NUMBER;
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
    if (this.name) list.push({ id: 'name', label: t('products.list.nameFilter', { value: this.name }) });
    if (this.sku) list.push({ id: 'sku', label: t('products.list.skuFilter', { value: this.sku }) });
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

  /** Labels of the stock choice (the first one is "all"), each with its products under the other filters when known. */
  get stockLabels(): string[] {
    const counts = this.facets?.stock;
    const withCount = (label: string, count: number | undefined) =>
      count === undefined ? label : t('products.list.withCount', { label, qty: formatQuantity(count) });
    const statuses = counts?.filter((c) => c.status !== 'alert');
    const all = statuses && statuses.reduce((sum, c) => sum + c.count, 0);
    return [
      withCount(t('products.list.all'), all),
      ...STOCK_FILTERS.map((filter) => withCount(STOCK_FILTER_LABELS[filter], counts?.find((c) => c.status === filter)?.count)),
    ];
  }

  /** The price buckets as quick picks, with their counts and the chosen one marked. */
  get priceBuckets(): PriceBucketOption[] {
    return priceBucketOptions(PRICE_BUCKETS, this.facets, this.price);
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
