/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { PRODUCT_TABS, ProductDetailScope, type LevelRow } from 'petshop-frontend-presentation/products';
import { Badge, Button, Checkbox, DataGrid, DialogFrame, Select, TabBar, TextField, type GridColumn, type Tone } from '../../../../components/ui';

const STOCK_TONES: Record<string, Tone> = { ok: 'ok', low: 'warn', out_of_stock: 'danger' };

// :: Category tree

const levelColumns = (): GridColumn<LevelRow>[] => [
  { id: 'unit', header: t('products.col.unit'), width: 'minmax(160px, 2fr)', cell: (l) => <span>{l.unitName}</span> },
  { id: 'qty', header: t('products.col.quantity'), align: 'right', width: '110px', cell: (l) => I18n.INSTANCE.number(l.quantity) },
  { id: 'min', header: t('products.col.minimum'), align: 'right', width: '100px', cell: (l) => I18n.INSTANCE.number(l.minimum) },
  { id: 'status', header: t('products.col.status'), width: '110px', cell: (l) => <Badge tone={STOCK_TONES[l.status] ?? 'neutral'}>{l.statusLabel}</Badge> },
  { id: 'batch', header: t('products.col.batch'), width: '110px', cell: (l) => l.batch || '—' },
  { id: 'expires', header: t('products.col.expires'), width: '110px', cell: (l) => l.expires || '—' },
];

/** Product record. */
export function ProductDetailView(props: ViewProps<ProductDetailScope>): Element {
  const s = props.scope;
  const [confirmDelete, setConfirmDelete] = createSignal(false);
  // the choice goes to the presenter by id (not by position)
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
        <TabBar
          ariaLabel={t('products.detail.sections')}
          tabs={PRODUCT_TABS.map((tab, index) => ({ value: tab, label: s.tabLabels[index]! }))}
          value={s.tab}
          onChange={(value) => void s.onSelectTab(value as typeof s.tab)}
        />
      </Show>

      <Show when={s.tab === 'data' || s.isNew}>
        {/* busy while the record loads: the fields still show the previous values */}
        <section class={['card', s.loading && 'is-loading']} aria-busy={s.loading ? 'true' : 'false'}>
          <div class="form-grid">
            <TextField class="span-8" label={t('products.detail.name')} value={s.name} onInput={s.onSyncName} error={s.nameError ?? undefined} />
            <TextField
              class="span-4"
              label={t('products.detail.ean')}
              value={s.ean}
              onInput={s.onSyncEan}
              error={s.eanError ?? undefined}
              placeholder={t('products.detail.eanPlaceholder')}
            />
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
            <TextField
              class="span-3"
              label={t('products.detail.price')}
              value={s.priceText}
              onInput={s.onSyncPrice}
              error={s.priceError ?? undefined}
              placeholder={t('products.detail.moneyPlaceholder')}
            />
            <TextField
              class="span-3"
              label={t('products.detail.cost')}
              value={s.costText}
              onInput={s.onSyncCost}
              error={s.costError ?? undefined}
              placeholder={t('products.detail.moneyPlaceholder')}
            />
            <div class="field span-2">
              <span class="field-label">{t('products.detail.margin')}</span>
              <span class="product-margin">{s.marginLabel}</span>
            </div>
            <div class="field span-4 product-active">
              <Checkbox label={t('products.detail.activeCheck')} checked={s.active} onChange={s.onSyncActive} />
            </div>
            <TextField
              class="span-12"
              label={t('products.detail.tags')}
              value={s.tagsText}
              onInput={s.onSyncTags}
              description={t('products.detail.tagsHint')}
            />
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

      <Show when={s.tab === 'stock' && !s.isNew}>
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

// :: Import
