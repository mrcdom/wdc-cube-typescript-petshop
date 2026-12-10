/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ProductsCardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Frame } from './frame';

/** Mais vendidos: nuvem de produtos. */
export function ProductsCardView(props: ViewProps<ProductsCardScope>): Element {
  const s = props.scope;
  return (
    <Frame card={s}>
      <Show when={s.products.length} fallback={<p class="muted">{t('dashboard.products.empty')}</p>}>
        <div class="tag-cloud dash-cloud">
          <For each={s.products}>
            {(product) => (
              <button
                type="button"
                class="tag"
                style={{ 'font-size': `${0.8 + product.weight * 0.22}em` }}
                title={product.hint}
                onClick={() => void s.onOpenProduct(product.id)}
              >
                {product.shortName}
              </button>
            )}
          </For>
        </div>
      </Show>
    </Frame>
  );
}
