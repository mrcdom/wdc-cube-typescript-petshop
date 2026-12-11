/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { createSignal, For, onCleanup, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PosScope } from 'petshop-frontend-presentation/pos';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, Card, DataGrid, DialogFrame, Icon, PageHeader, RadioGroup, TextField, type GridColumn } from '../../../../components/ui';
import { CellNumber } from './cell-number';
import { HitRow } from './hit-row';

type CartLine = PosScope['lines'][number];

/** Espera da digitação antes de buscar (gesto da view, não regra de negócio). */
const SEARCH_DELAY_MS = 250;

/** Tela do PDV. */
export function PosView(props: ViewProps<PosScope>): Element {
  const s = props.scope;
  const [confirmDiscard, setConfirmDiscard] = createSignal(false);
  let searchBox: HTMLDivElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const focusSearch = () => searchBox?.querySelector('input')?.focus();
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'F2') {
      event.preventDefault();
      focusSearch();
    }
  };
  window.addEventListener('keydown', onKey);
  onCleanup(() => {
    window.removeEventListener('keydown', onKey);
    clearTimeout(timer);
  });

  const onType = (text: string) => {
    s.onSyncSearch(text);
    clearTimeout(timer);
    timer = setTimeout(() => void s.onSearch(text), SEARCH_DELAY_MS);
  };

  const cartColumns: GridColumn<CartLine>[] = [
    { id: 'name', header: t('pos.col.item'), width: 'minmax(180px, 3fr)', cell: (l) => <span>{l.name}</span> },
    { id: 'kind', header: t('pos.col.kind'), width: '90px', cell: (l) => l.kindLabel },
    {
      id: 'qty',
      header: t('pos.col.qty'),
      align: 'right',
      width: '86px',
      cell: (l) => (
        <CellNumber
          value={l.quantity}
          min={1}
          step={1}
          label={t('pos.quantityOf', { name: l.name })}
          onCommit={(q) => void s.onEditLine(l.key, q, l.discountAmount)}
        />
      ),
    },
    { id: 'price', header: t('pos.col.price'), align: 'right', width: '100px', cell: (l) => l.priceLabel },
    {
      id: 'discount',
      header: t('pos.col.discount'),
      align: 'right',
      width: '110px',
      cell: (l) => (
        <CellNumber
          value={l.discountAmount}
          min={0}
          step={0.01}
          label={t('pos.discountOf', { name: l.name })}
          onCommit={(d) => void s.onEditLine(l.key, l.quantity, d)}
        />
      ),
    },
    { id: 'subtotal', header: t('pos.col.subtotal'), align: 'right', width: '110px', cell: (l) => <strong>{l.subtotalLabel}</strong> },
    {
      id: 'remove',
      header: '',
      align: 'center',
      width: '48px',
      cell: (l) => (
        <button type="button" class="icon-btn" aria-label={t('pos.removeOf', { name: l.name })} disabled={s.busy} onClick={() => void s.onRemoveLine(l.key)}>
          <Icon name="trash" size={16} />
        </button>
      ),
    },
  ];

  return (
    <div class="pos">
      <PageHeader title={s.title} subtitle={s.saleLabel} />
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('pos.retry')}
          </Button>
        </p>
      </Show>

      <div class="pos-layout">
        <div class="pos-left stack">
          <Card title={t('pos.itemsCard')}>
            <div class="stack">
              <div class="row pos-search-row">
                <div ref={(el) => (searchBox = el)} class="pos-search">
                  <TextField
                    type="search"
                    label={t('pos.searchLabel')}
                    placeholder={t('pos.searchPlaceholder')}
                    value={s.search}
                    onInput={onType}
                    onEnter={() => void s.onAddFirst()}
                    autofocus
                  />
                </div>
                <RadioGroup
                  label={t('pos.size')}
                  options={s.sizeOptions.map((size, index) => ({ value: String(index), label: size }))}
                  value={String(s.sizeIndex)}
                  onChange={(value) => void s.onSelectSize(Number(value))}
                />
              </div>
              <Show when={s.search.trim()}>
                <ul class="pos-results" aria-busy={s.searching ? 'true' : 'false'}>
                  <Show when={!s.searching && s.results.length === 0}>
                    <li class="muted pos-results-none">{t('pos.nothingFound')}</li>
                  </Show>
                  <For each={s.results}>{(hit) => <HitRow hit={hit} disabled={s.busy} onAdd={() => void s.onAddHit(hit.key)} />}</For>
                </ul>
              </Show>
            </div>
          </Card>

          <Card title={t('pos.shortcuts')}>
            <div class="pos-shortcuts">
              <For each={s.shortcuts}>
                {(shortcut) => (
                  <button
                    type="button"
                    class="pos-shortcut"
                    style={{ '--svc': shortcut.color }}
                    disabled={s.busy}
                    onClick={() => void s.onAddShortcut(shortcut.refId)}
                  >
                    <Icon name="paw" size={18} />
                    <span class="pos-shortcut-name">{shortcut.name}</span>
                    <span class="pos-shortcut-price">{shortcut.priceLabel}</span>
                  </button>
                )}
              </For>
            </div>
          </Card>
        </div>

        <Card class="pos-cart" title={t('pos.cart')} actions={<span class="muted">{s.itemCountLabel}</span>}>
          <div class="stack pos-cart-body">
            <div class="pos-customer">
              <Slot scope={s.customerPicker} />
            </div>
            <DataGrid
              class="pos-cart-grid"
              ariaLabel={t('pos.cart')}
              rowKey={(line) => line.key}
              columns={cartColumns}
              rows={s.lines}
              loading={s.loading || s.busy}
              empty={t('pos.cartEmpty')}
            />
            <dl class="pos-totals">
              <dt>{t('pos.gross')}</dt>
              <dd>{s.grossLabel}</dd>
              <dt>{t('pos.discounts')}</dt>
              <dd class={s.discounts ? 'pos-discount' : undefined}>{s.discountsLabel}</dd>
              <dt class="pos-total">{t('pos.total')}</dt>
              <dd class="pos-total">{s.totalLabel}</dd>
            </dl>
            <div class="form-actions">
              <Button variant="danger" disabled={!s.sale || s.busy} onClick={() => setConfirmDiscard(true)}>
                {t('pos.discard')}
              </Button>
              <Button variant="primary" disabled={!s.canCheckout} onClick={() => void s.onCheckout()}>
                {t('pos.checkout')}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Show when={confirmDiscard()}>
        <DialogFrame
          title={t('pos.discardTitle')}
          size="sm"
          role="alertdialog"
          onClose={() => setConfirmDiscard(false)}
          footer={
            <>
              <Button onClick={() => setConfirmDiscard(false)}>{t('pos.keep')}</Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmDiscard(false);
                  void s.onDiscard();
                }}
              >
                {t('pos.discard')}
              </Button>
            </>
          }
        >
          <p>{t('pos.discardText')}</p>
        </DialogFrame>
      </Show>
    </div>
  );
}
