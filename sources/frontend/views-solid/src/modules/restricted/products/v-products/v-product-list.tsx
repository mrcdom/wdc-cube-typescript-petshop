/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Collapsible } from '@kobalte/core/collapsible';
import { For, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { ProductListScope, type ProductGridRow } from 'petshop-frontend-presentation/products';
import { Badge, Button, DataGrid, Icon, PageHeader, Pagination, RangeSlider, Select, type GridColumn, type GridSort } from '../../../../components/ui';
import { Slot } from '../../../../components/slot';
import { CategoryTree } from './category-tree';

/** Product list. */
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
    {
      id: 'categoryName',
      header: t('products.col.category'),
      sortable: true,
      width: 'minmax(140px, 1.5fr)',
      cell: (r) => <span title={r.categoryPath}>{r.categoryName}</span>,
    },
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
    {
      id: 'active',
      header: t('products.col.status'),
      sortable: true,
      width: '100px',
      cell: (r) => (r.active ? <Badge tone="ok">{t('products.active')}</Badge> : <Badge>{t('products.inactive')}</Badge>),
    },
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
                  class={['tag', tag().selected && 'tag-on', tag().empty && 'tag-empty']}
                  aria-pressed={tag().selected ? 'true' : 'false'}
                  // a tag with no product under the other filters: only removable, when chosen
                  disabled={tag().empty && !tag().selected}
                  style={{ 'font-size': `${0.8 + (tag().count / maxTag()) * 0.55}em` }}
                  title={tag().empty ? t('products.list.tagNone') : t('products.count', { count: tag().count, qty: I18n.INSTANCE.number(tag().count) })}
                  aria-label={t('products.list.withCount', { label: `#${tag().label}`, qty: I18n.INSTANCE.number(tag().count) })}
                  onClick={() => void s.onToggleTag(tag().tag)}
                >
                  #{tag().label}
                  <span class="tag-count" aria-hidden="true">
                    {I18n.INSTANCE.number(tag().count)}
                  </span>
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
          <Slot scope={s.searchBox} />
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
            <div class="price-buckets" role="group" aria-label={t('products.list.priceBuckets')}>
              <For each={s.priceBuckets} keyed={(bucket: (typeof s.priceBuckets)[number]) => bucket.index}>
                {(bucket) => (
                  <button
                    type="button"
                    class={['price-bucket', bucket().selected && 'price-bucket-on']}
                    aria-pressed={bucket().selected ? 'true' : 'false'}
                    aria-label={
                      bucket().count === undefined
                        ? bucket().label
                        : t('products.list.withCount', { label: bucket().label, qty: I18n.INSTANCE.number(bucket().count!) })
                    }
                    disabled={bucket().count === 0 && !bucket().selected}
                    onClick={() => void s.onPriceBucket(bucket().index)}
                  >
                    <span>{bucket().label}</span>
                    <Show when={bucket().count !== undefined}>
                      <span class="price-bucket-count" aria-hidden="true">
                        {I18n.INSTANCE.number(bucket().count ?? 0)}
                      </span>
                    </Show>
                  </button>
                )}
              </For>
            </div>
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
                  <button
                    type="button"
                    class="chip-x"
                    aria-label={t('products.list.removeFilter', { label: filter().label })}
                    onClick={() => void s.onRemoveFilter(filter().id)}
                  >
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

// :: Record
