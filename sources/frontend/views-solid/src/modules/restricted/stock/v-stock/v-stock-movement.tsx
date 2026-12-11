/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { StockMovementScope } from 'petshop-frontend-presentation/stock';
import { Slot } from '../../../../components/slot';
import { Button, RadioGroup, TextField } from '../../../../components/ui';
import { quantity } from './helpers';

/** Movimento de estoque (diálogo). */
export function StockMovementView(props: ViewProps<StockMovementScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}
        </p>
      </Show>
      <Show when={s.product !== undefined} fallback={<Slot scope={s.picker} />}>
        <div class="row stock-product">
          <Show when={s.imageUrl}>
            <img class="stock-product-img" src={s.imageUrl} alt="" />
          </Show>
          <div class="stack stock-product-text">
            <strong>{s.loading ? t('stock.movement.loading') : s.productName}</strong>
            <span class="muted">
              {s.sku} · {s.unitName} · {t('stock.movement.minimum', { qty: quantity(s.minimum) })}
            </span>
          </div>
          <div class="spacer" />
          <Button size="sm" variant="ghost" onClick={() => void s.onChangeProduct()}>
            {t('stock.movement.changeProduct')}
          </Button>
        </div>
      </Show>
      <RadioGroup
        label={t('stock.movement.kind')}
        options={s.kindLabels.map((label, index) => ({ value: String(index), label }))}
        value={String(s.kindIndex)}
        onChange={(value) => void s.onPickKind(Number(value))}
      />
      <TextField
        label={s.quantityCaption}
        value={s.quantityText}
        onInput={s.onSyncQuantity}
        error={s.quantityError ?? undefined}
        description={s.resultLabel}
        onEnter={() => s.canSave && void s.onSave()}
      />
      <Show when={s.recent.length}>
        <div>
          <div class="field-label">{t('stock.movement.recent')}</div>
          <ul class="stock-recent">
            <For each={s.recent}>
              {(movement) => (
                <li>
                  <span class="muted">{movement.at}</span>
                  <span>{movement.kindLabel}</span>
                  <strong class={movement.negative ? 'stock-out_of_stock' : 'stock-ok'}>{movement.quantity}</strong>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
          {s.saving ? t('stock.movement.saving') : t('stock.movement.save')}
        </Button>
      </div>
    </div>
  );
}
