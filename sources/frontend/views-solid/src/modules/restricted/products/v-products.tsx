/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Produtos: a lista (árvore de categorias, nuvem de tags, busca, filtros avançados com faixa de preço e
 * estoque, chips dos filtros em uso, grade paginada no servidor), a ficha do produto (dados e estoque por
 * unidade) e o diálogo de importação de planilha.
 */
import { Collapsible } from '@kobalte/core/collapsible';
import { createMemo, createSignal, For, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import {
  PRODUCT_TABS,
  ProductDetailScope,
  ProductImportScope,
  ProductListScope,
  type CategoryOption,
  type LevelRow,
  type ProductGridRow,
} from 'petshop-frontend-presentation/products';
import { DIALOG_SIZES } from '../../v-root';
import {
  Badge,
  Button,
  Checkbox,
  DataGrid,
  DialogFrame,
  Dropzone,
  Icon,
  PageHeader,
  Pagination,
  RangeSlider,
  Select,
  TabBar,
  TextField,
  type GridColumn,
  type GridSort,
  type Tone,
} from '../../../components/ui';
import './products.css';

const STOCK_TONES: Record<string, Tone> = { ok: 'ok', baixo: 'warn', zerado: 'danger' };

// :: Árvore de categorias

type TreeNode = { category: CategoryOption; children: TreeNode[] };

function buildTree(categories: readonly CategoryOption[]): TreeNode[] {
  const nodes = new Map(categories.map((category) => [category.id, { category, children: [] as TreeNode[] }]));
  const roots: TreeNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.category.parentId === null ? undefined : nodes.get(node.category.parentId);
    (parent ? parent.children : roots).push(node);
  }
  const sort = (list: TreeNode[]) => {
    list.sort((a, b) => I18n.INSTANCE.compare(a.category.name, b.category.name));
    list.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
}

/** A árvore. O que está aberto é estado da view; a escolha (categoria) é do endereço. */
function CategoryTree(props: { categories: readonly CategoryOption[]; selected: number | undefined; onSelect: (id: number | undefined) => void }): Element {
  const tree = createMemo(() => buildTree(props.categories));
  const [open, setOpen] = createSignal<ReadonlySet<number>>(new Set());
  /** Abertos: os escolhidos à mão e o caminho até a categoria escolhida. */
  const isOpen = (id: number) => {
    if (open().has(id)) return true;
    let current = props.categories.find((c) => c.id === props.selected);
    while (current && current.parentId !== null) {
      if (current.parentId === id) return true;
      const parentId = current.parentId;
      current = props.categories.find((c) => c.id === parentId);
    }
    return false;
  };
  const toggle = (id: number) => {
    const next = new Set(open());
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const Node = (nodeProps: { node: TreeNode; depth: number }): Element => {
    const c = () => nodeProps.node.category;
    const branch = () => nodeProps.node.children.length > 0;
    return (
      <li role="treeitem" aria-expanded={branch() ? (isOpen(c().id) ? 'true' : 'false') : undefined} aria-selected={props.selected === c().id ? 'true' : 'false'}>
        <div class={['tree-row', props.selected === c().id && 'tree-row-on']} style={{ 'padding-left': `${nodeProps.depth * 14 + 4}px` }}>
          <button type="button" class="tree-twist" tabindex={-1} aria-hidden="true" style={{ visibility: branch() ? 'visible' : 'hidden' }} onClick={() => toggle(c().id)}>
            <Icon name={isOpen(c().id) ? 'chevron-down' : 'chevron-right'} size={14} />
          </button>
          <button type="button" class="tree-label" onClick={() => props.onSelect(props.selected === c().id ? undefined : c().id)}>
            <span>{c().name}</span>
            <span class="tree-count">{I18n.INSTANCE.number(c().count)}</span>
          </button>
        </div>
        <Show when={branch() && isOpen(c().id)}>
          <ul role="group">
            <For each={nodeProps.node.children}>{(child) => <Node node={child} depth={nodeProps.depth + 1} />}</For>
          </ul>
        </Show>
      </li>
    );
  };
  return (
    <div class="tree">
      <button type="button" class={['tree-row', 'tree-all', props.selected === undefined && 'tree-row-on']} onClick={() => props.onSelect(undefined)}>
        <span>{t('products.list.allCategories')}</span>
        <span class="tree-count">{I18n.INSTANCE.number(tree().reduce((sum, node) => sum + node.category.count, 0))}</span>
      </button>
      <ul role="tree" aria-label={t('products.list.categories')}>
        <For each={tree()}>{(node) => <Node node={node} depth={0} />}</For>
      </ul>
    </div>
  );
}

// :: Lista

/** Lista de produtos. */
export function ProductListView(props: ViewProps<ProductListScope>): Element {
  const s = props.scope;
  const maxTag = () => Math.max(1, ...s.tags.map((tag) => tag.count));
  const page = () => s.query.pageIndex + 1;
  const sort = (): GridSort[] => s.query.sorting.map((term) => ({ field: term.id, desc: term.desc }));
  const request = (changes: { page?: number; sort?: GridSort[]; size?: number }) =>
    void s.onQuery({
      ...s.query,
      sorting: changes.sort ? changes.sort.map((term) => ({ id: term.field, desc: term.desc })) : s.query.sorting,
      pageIndex: changes.page !== undefined ? changes.page - 1 : changes.sort || changes.size ? 0 : s.query.pageIndex,
      pageSize: changes.size ?? s.query.pageSize,
    });
  const columns: GridColumn<ProductGridRow>[] = [
    { id: 'image', header: '', width: '52px', cell: (r) => <img class="product-thumb" src={r.imageUrl} alt="" loading="lazy" /> },
    { id: 'sku', header: t('products.col.sku'), sortable: true, width: '100px', cell: (r) => r.sku },
    { id: 'name', header: t('products.col.product'), sortable: true, width: 'minmax(220px, 3fr)', cell: (r) => <span title={r.tags}>{r.name}</span> },
    { id: 'categoryName', header: t('products.col.category'), sortable: true, width: 'minmax(140px, 1.5fr)', cell: (r) => <span title={r.categoryPath}>{r.categoryName}</span> },
    { id: 'supplierName', header: t('products.col.supplier'), sortable: true, width: 'minmax(140px, 1.3fr)', cell: (r) => <span>{r.supplierName}</span> },
    { id: 'price', header: t('products.col.price'), sortable: true, align: 'right', width: '110px', cell: (r) => r.priceText },
    {
      id: 'stock',
      header: t('products.col.stock'),
      sortable: true,
      align: 'right',
      width: '100px',
      cell: (r) => (
        <strong class={`stock-${r.stockStatus}`} title={r.stockStatusLabel}>
          {r.stockText}
        </strong>
      ),
    },
    { id: 'active', header: t('products.col.status'), sortable: true, width: '100px', cell: (r) => (r.active ? <Badge tone="ok">{t('products.active')}</Badge> : <Badge>{t('products.inactive')}</Badge>) },
  ];
  return (
    <div class="products">
      <aside class="products-side">
        <section class="card products-tree">
          <h2 class="card-title">{t('products.list.categories')}</h2>
          <CategoryTree categories={s.categories} selected={s.category} onSelect={(id) => void s.onSelectCategory(id)} />
        </section>
        <section class="card">
          <h2 class="card-title">{t('products.list.tags')}</h2>
          <div class="tag-cloud">
            <For each={s.tags} keyed={(tag: (typeof s.tags)[number]) => tag.tag}>
              {(tag) => (
                <button
                  type="button"
                  class={['tag', tag().selected && 'tag-on']}
                  aria-pressed={tag().selected ? 'true' : 'false'}
                  style={{ 'font-size': `${0.8 + (tag().count / maxTag()) * 0.55}em` }}
                  title={t('products.tagCount', { count: tag().count, qty: I18n.INSTANCE.number(tag().count) })}
                  onClick={() => void s.onToggleTag(tag().tag)}
                >
                  #{tag().label}
                </button>
              )}
            </For>
          </div>
        </section>
      </aside>

      <div class="page-fill products-main">
        <PageHeader
          title={t('products.title')}
          subtitle={`${s.totalLabel}${s.unitName ? t('products.list.unitStock', { name: s.unitName }) : ''}`}
          actions={
            <>
              <Button onClick={() => void s.onCategories()}>{t('products.list.categories')}</Button>
              <Button icon="upload" onClick={() => void s.onImport()}>
                {t('products.list.import')}
              </Button>
              <Button variant="primary" onClick={() => void s.onNew()}>
                {t('products.list.newProduct')}
              </Button>
            </>
          }
        />
        <div class="toolbar">
          <TextField class="toolbar-search" type="search" label={t('products.list.search')} placeholder={t('products.list.searchPlaceholder')} value={s.searchText} onInput={s.onSyncSearch} onEnter={() => void s.onSearch()} />
          <Button onClick={() => void s.onSearch()}>{t('products.list.search')}</Button>
        </div>
        <Collapsible class="advanced" defaultOpen={s.hasAdvancedFilters}>
          <Collapsible.Trigger class="advanced-trigger">
            <Icon name="chevron-right" size={16} />
            {t('products.list.advanced')}
          </Collapsible.Trigger>
          <Collapsible.Content class="advanced-content">
            <RangeSlider
              class="advanced-price"
              label={t('products.list.price')}
              min={s.priceBounds.min}
              max={s.priceBounds.max}
              step={5}
              value={s.priceShown}
              valueLabel={s.priceShownLabel}
              onCommit={(range) => void s.onPriceRange(range)}
            />
            <Select
              label={t('products.list.stock')}
              options={s.stockLabels.map((label, index) => ({ value: String(index), label }))}
              value={String(s.stockIndex)}
              onChange={(value) => void s.onStockFilter(Number(value) === 0 ? undefined : s.stockChoices[Number(value) - 1])}
            />
          </Collapsible.Content>
        </Collapsible>
        <Show when={s.activeFilters.length}>
          <div class="chips" aria-label={t('products.list.activeFilters')}>
            <For each={s.activeFilters} keyed={(filter: (typeof s.activeFilters)[number]) => filter.id}>
              {(filter) => (
                <span class="chip">
                  {filter().label}
                  <button type="button" class="chip-x" aria-label={t('products.list.removeFilter', { label: filter().label })} onClick={() => void s.onRemoveFilter(filter().id)}>
                    <Icon name="close" size={12} />
                  </button>
                </span>
              )}
            </For>
            <Button size="sm" variant="ghost" onClick={() => void s.onClearFilters()}>
              {t('products.list.clearFilters')}
            </Button>
          </div>
        </Show>
        <DataGrid
          ariaLabel={t('products.title')}
          rowKey={(row) => row.id}
          columns={columns}
          rows={s.rows}
          sort={sort()}
          onSort={(next) => request({ sort: next })}
          onRowClick={(row) => void s.onOpen(row.id)}
          loading={s.loading}
          error={s.error}
          onRetry={() => void s.onRefresh()}
          empty={t('products.list.empty')}
          footer={
            <div class="row">
              <Select
                class="page-size"
                ariaLabel={t('products.list.pageSize')}
                options={[10, 25, 50, 100].map((n) => ({ value: String(n), label: t('products.list.perPage', { count: n }) }))}
                value={String(s.query.pageSize)}
                onChange={(value) => request({ size: Number(value) })}
              />
              <div class="spacer">
                <Pagination page={page()} pageSize={s.query.pageSize} total={s.total} onPage={(p) => request({ page: p })} />
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}

// :: Ficha

const levelColumns = (): GridColumn<LevelRow>[] => [
  { id: 'unit', header: t('products.col.unit'), width: 'minmax(160px, 2fr)', cell: (l) => <span>{l.unitName}</span> },
  { id: 'qty', header: t('products.col.quantity'), align: 'right', width: '110px', cell: (l) => I18n.INSTANCE.number(l.quantity) },
  { id: 'min', header: t('products.col.minimum'), align: 'right', width: '100px', cell: (l) => I18n.INSTANCE.number(l.minimum) },
  { id: 'status', header: t('products.col.status'), width: '110px', cell: (l) => <Badge tone={STOCK_TONES[l.status] ?? 'neutral'}>{l.statusLabel}</Badge> },
  { id: 'batch', header: t('products.col.batch'), width: '110px', cell: (l) => l.batch || '—' },
  { id: 'expires', header: t('products.col.expires'), width: '110px', cell: (l) => l.expires || '—' },
];

/** Ficha do produto. */
export function ProductDetailView(props: ViewProps<ProductDetailScope>): Element {
  const s = props.scope;
  const [confirmDelete, setConfirmDelete] = createSignal(false);
  // a escolha vai ao presenter pelo id (não pela posição)
  const choices = (options: readonly { id: number; label: string }[]) => options.map((option) => ({ value: String(option.id), label: option.label }));
  return (
    <div class="product-detail stack">
      <header class="product-head">
        <Show when={s.imageUrl}>
          <img class="product-photo" src={s.imageUrl} alt="" />
        </Show>
        <div class="product-head-text">
          <h1 class="page-title">{s.heading}</h1>
          <p class="page-subtitle">{[s.sku, s.categoryPath, s.stockSummary].filter(Boolean).join(' · ')}</p>
          <div class="row">
            <Show when={!s.isNew}>{s.active ? <Badge tone="ok">{t('products.active')}</Badge> : <Badge>{t('products.inactive')}</Badge>}</Show>
          </div>
        </div>
        <div class="spacer" />
        <div class="page-actions">
          <Button icon="chevron-left" onClick={() => void s.onBack()}>
            {t('products.detail.back')}
          </Button>
          <Show when={!s.isNew}>
            <Button onClick={() => void s.onMoveStock()}>{t('products.detail.moveStock')}</Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              {t('products.detail.delete')}
            </Button>
          </Show>
        </div>
      </header>

      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>

      <Show when={!s.isNew}>
        <TabBar ariaLabel={t('products.detail.sections')} tabs={PRODUCT_TABS.map((tab, index) => ({ value: tab, label: s.tabLabels[index]! }))} value={s.tab} onChange={(value) => void s.onSelectTab(value as typeof s.tab)} />
      </Show>

      <Show when={s.tab === 'dados' || s.isNew}>
        <section class={['card', s.loading && 'is-loading']}>
          <div class="form-grid">
            <TextField class="span-8" label={t('products.detail.name')} value={s.name} onInput={s.onSyncName} error={s.nameError ?? undefined} />
            <TextField class="span-4" label={t('products.detail.ean')} value={s.ean} onInput={s.onSyncEan} error={s.eanError ?? undefined} placeholder={t('products.detail.eanPlaceholder')} />
            <Select
              class="span-8"
              label={t('products.detail.category')}
              placeholder={t('products.detail.choose')}
              options={choices(s.categoryOptions)}
              value={s.categoryId === undefined ? '' : String(s.categoryId)}
              onChange={(value) => s.onPickCategory(Number(value))}
              error={s.categoryError ?? undefined}
            />
            <Select
              class="span-4"
              label={t('products.detail.supplier')}
              placeholder={t('products.detail.choose')}
              options={choices(s.supplierOptions)}
              value={s.supplierId === undefined ? '' : String(s.supplierId)}
              onChange={(value) => s.onPickSupplier(Number(value))}
              error={s.supplierError ?? undefined}
            />
            <TextField class="span-3" label={t('products.detail.price')} value={s.priceText} onInput={s.onSyncPrice} error={s.priceError ?? undefined} placeholder={t('products.detail.moneyPlaceholder')} />
            <TextField class="span-3" label={t('products.detail.cost')} value={s.costText} onInput={s.onSyncCost} error={s.costError ?? undefined} placeholder={t('products.detail.moneyPlaceholder')} />
            <div class="field span-2">
              <span class="field-label">{t('products.detail.margin')}</span>
              <span class="product-margin">{s.marginLabel}</span>
            </div>
            <div class="field span-4 product-active">
              <Checkbox label={t('products.detail.activeCheck')} checked={s.active} onChange={s.onSyncActive} />
            </div>
            <TextField class="span-12" label={t('products.detail.tags')} value={s.tagsText} onInput={s.onSyncTags} description={t('products.detail.tagsHint')} />
          </div>
          <div class="form-actions product-form-actions">
            <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
              {t('products.detail.discard')}
            </Button>
            <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
              {s.saving ? t('products.detail.saving') : t('products.detail.save')}
            </Button>
          </div>
        </section>
      </Show>

      <Show when={s.tab === 'estoque' && !s.isNew}>
        <DataGrid ariaLabel={t('products.detail.levels')} columns={levelColumns()} rows={s.levels} loading={s.loading} empty={t('products.detail.noLevels')} />
      </Show>

      <Show when={confirmDelete()}>
        <DialogFrame
          title={t('products.detail.confirmTitle')}
          size="sm"
          role="alertdialog"
          onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <Button onClick={() => setConfirmDelete(false)}>{t('products.detail.keep')}</Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmDelete(false);
                  void s.onDelete();
                }}
              >
                {t('products.detail.delete')}
              </Button>
            </>
          }
        >
          <p>{t('products.detail.confirmText', { name: s.title })}</p>
        </DialogFrame>
      </Show>
    </div>
  );
}

// :: Importação

/** Importação de planilha (diálogo). */
export function ProductImportView(props: ViewProps<ProductImportScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}
        </p>
      </Show>

      <Show when={s.phase === 'escolher'}>
        <p>{t('products.import.intro')}</p>
        <table class="import-columns">
          <tbody>
            <For each={s.columns}>
              {(column) => (
                <tr>
                  <th>
                    <code>{column.name}</code>
                    {column.required ? ' *' : ''}
                  </th>
                  <td>{column.note}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <Dropzone text={t('products.import.drop')} accept=".csv,text/csv" maxBytes={2_000_000} onFiles={(files) => void s.onFile(files[0]!.name, files[0]!)} />
        <div class="form-actions">
          <Button variant="ghost" onClick={() => void s.onTemplate()}>
            {t('products.import.template')}
          </Button>
          <div class="spacer" />
          <Button onClick={() => void s.onClose()}>{t('common.close')}</Button>
        </div>
      </Show>

      <Show when={s.phase === 'enviando'}>
        <div class="stack import-progress" role="status" aria-live="polite">
          <strong>{s.status}</strong>
          <progress class="progress" max={100} value={s.progress} />
        </div>
        <div class="form-actions">
          <Button onClick={() => void s.onStopWatching()}>{t('products.import.keepImporting')}</Button>
        </div>
      </Show>

      <Show when={s.phase === 'concluido' || s.phase === 'falhou'}>
        <Show when={s.phase === 'concluido'}>
          <p class="import-summary">
            <Icon name="check" /> {s.fileName}: {s.summary}.
          </p>
        </Show>
        <Show when={s.errors.length}>
          <div class="import-errors">
            <div class="field-label">{t('products.import.rejectedTitle')}</div>
            <ul>
              <For each={s.errors}>
                {(error) => (
                  <li>
                    <strong>{t('products.import.line', { line: error.line })}</strong> — {error.message}
                  </li>
                )}
              </For>
            </ul>
          </div>
        </Show>
        <div class="form-actions">
          <Button onClick={() => void s.onRestart()}>{t('products.import.another')}</Button>
          <Button variant="primary" onClick={() => void s.onClose()}>
            {t('common.close')}
          </Button>
        </div>
      </Show>
    </div>
  );
}

/** Registra as views de produtos. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ProductListScope, ProductListView);
  rv(ProductDetailScope, ProductDetailView);
  rv(ProductImportScope, ProductImportView);
  DIALOG_SIZES.set(ProductImportScope, 'lg');
}
