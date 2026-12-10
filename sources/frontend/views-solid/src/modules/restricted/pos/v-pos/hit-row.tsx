/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import { type SearchHit } from 'petshop-frontend-presentation/pos';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button } from '../../../../components/ui';

export function HitRow(props: { hit: SearchHit; disabled: boolean; onAdd: () => void }): Element {
  return (
    <li class={['pos-hit', !props.hit.available && 'pos-hit-off']}>
      <div class="pos-hit-text">
        <strong>{props.hit.name}</strong>
        <span class="muted">{props.hit.detail}</span>
      </div>
      <Show when={props.hit.stockLabel}>
        <span class={['pos-hit-stock', !props.hit.available && 'pos-hit-out']}>{props.hit.stockLabel}</span>
      </Show>
      <span class="pos-hit-price">{props.hit.priceLabel}</span>
      <Button size="sm" disabled={props.disabled || !props.hit.available} onClick={props.onAdd}>
        {t('pos.add')}
      </Button>
    </li>
  );
}
