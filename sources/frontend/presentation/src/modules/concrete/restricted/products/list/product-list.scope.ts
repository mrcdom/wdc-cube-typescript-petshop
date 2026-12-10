/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/produtos/lista`: filtros (árvore de categorias, tags, faixa de preço, estoque,
 * busca) e a grade de produtos do servidor, no modo controlado (a consulta é do presenter).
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

/** Uma categoria na árvore de filtro. */
export interface CategoryOption {
  id: number;
  parentId: number | null;
  name: string;
  /** Produtos da categoria e das descendentes. */
  count: number;
}

/** Uma tag na nuvem de filtro. */
export interface TagOption {
  tag: string;
  label: string;
  count: number;
  /** Está no filtro. */
  selected: boolean;
}

/** Um filtro em uso (o "chip" que se tira com um clique). */
export interface ActiveFilter {
  /** `busca`, `categoria`, `preco`, `estoque` ou `tag:<código>`. */
  id: string;
  label: string;
}

/** Tela da lista de produtos. */
@Observable
export class ProductListScope extends Scope {
  /** Carregando a página da grade. */
  @observe() loading = false;
  /** Falha da última carga (a grade fica com o que tinha). */
  @observe() error?: string;
  /** As linhas da página. */
  @observe() rows: ProductGridRow[] = [];
  /** Total de produtos que atendem aos filtros. */
  @observe() total = 0;
  /** A consulta da grade (ordem e página), do endereço. */
  @observe() query: GridQuery = gridQueryOf(1, 25, []);

  /** Texto digitado na busca (espelho da digitação). */
  @observe() searchText = '';
  /** Busca aplicada (do endereço). */
  @observe() search?: string;
  /** Categoria escolhida (do endereço). */
  @observe() category?: number;
  /** As categorias, para a árvore. */
  @observe() categories: CategoryOption[] = [];
  /** As tags, para a nuvem. */
  @observe() tags: TagOption[] = [];
  /** Tags escolhidas (do endereço). */
  @observe() selectedTags: string[] = [];
  /** Faixa de preço (do endereço), em reais. */
  @observe() price?: NumberRange;
  /** Situação do estoque (do endereço). */
  @observe() stock?: StockFilter;
  /** Nome da unidade cujo estoque a grade mostra. */
  @observe() unitName = '';

  /** Os filtros de estoque, na ordem da escolha. */
  readonly stockChoices = STOCK_FILTERS;
  /** Limites da faixa de preço. */
  readonly priceBounds = PRICE_BOUNDS;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  /** Aplica a busca digitada. */
  onSearch = Scope.ASYNC_ACTION;
  onSelectCategory = Scope.ASYNC_ACTION_ONE<number | undefined>();
  onToggleTag = Scope.ASYNC_ACTION_STRING;
  /** Faixa de preço; a faixa inteira (ou `undefined`) tira o filtro. */
  onPriceRange = Scope.ASYNC_ACTION_ONE<NumberRange | undefined>();
  onStockFilter = Scope.ASYNC_ACTION_ONE<StockFilter | undefined>();
  /** Tira um filtro em uso (`ActiveFilter.id`). */
  onRemoveFilter = Scope.ASYNC_ACTION_STRING;
  onClearFilters = Scope.ASYNC_ACTION;
  /** Pedido da grade (ordem, página, linhas por página). */
  onQuery = Scope.ASYNC_ACTION_ONE<GridQuery>();
  /** Abre a ficha do produto. */
  onOpen = Scope.ASYNC_ACTION_NUMBER;
  onNew = Scope.ASYNC_ACTION;
  onImport = Scope.ASYNC_ACTION;
  onCategories = Scope.ASYNC_ACTION;
  onRefresh = Scope.ASYNC_ACTION;

  /** "5.000 produtos". */
  get totalLabel(): string {
    return t('products.count', { count: this.total, qty: formatQuantity(this.total) });
  }

  /** Nome da categoria escolhida, com o caminho. */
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

  /** Os filtros em uso, para os chips. */
  get activeFilters(): ActiveFilter[] {
    const list: ActiveFilter[] = [];
    if (this.search) list.push({ id: 'busca', label: `“${this.search}”` });
    if (this.category !== undefined)
      list.push({ id: 'categoria', label: this.categoryLabel || t('products.list.categoryFilter', { id: String(this.category) }) });
    for (const tag of this.selectedTags) {
      list.push({ id: `tag:${tag}`, label: `#${this.tags.find((t) => t.tag === tag)?.label ?? tag}` });
    }
    if (this.price) list.push({ id: 'preco', label: formatPriceRange(this.price) });
    if (this.stock) list.push({ id: 'estoque', label: t('products.list.stockFilter', { label: STOCK_FILTER_LABELS[this.stock] }) });
    return list;
  }

  /** Há filtro avançado (preço ou estoque): o painel deles começa aberto. */
  get hasAdvancedFilters(): boolean {
    return !!this.price || !!this.stock;
  }

  /** Posição do filtro de estoque na escolha (0 = todos). */
  get stockIndex(): number {
    return this.stock ? STOCK_FILTERS.indexOf(this.stock) + 1 : 0;
  }

  /** Rótulos da escolha de estoque (o primeiro é "todos"). */
  get stockLabels(): string[] {
    return [t('products.list.all'), ...STOCK_FILTERS.map((filter) => STOCK_FILTER_LABELS[filter])];
  }

  /** A faixa mostrada (a escolhida ou a inteira). */
  get priceShown(): NumberRange {
    return this.price ?? PRICE_BOUNDS;
  }

  /** A faixa mostrada para leitura, escrita como no chip do filtro ("R$ 10,00 a R$ 80,00"). */
  get priceShownLabel(): string {
    return formatPriceRange(this.priceShown);
  }
}
