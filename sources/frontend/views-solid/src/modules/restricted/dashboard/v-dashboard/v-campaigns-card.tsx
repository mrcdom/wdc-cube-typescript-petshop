/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { createSignal, For, onCleanup, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CampaignsCardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Frame } from './frame';

/** Intervalo do banner rotativo. */
const BANNER_MS = 5000;

/** Campanhas no ar: banner rotativo (pausa com o ponteiro em cima). */
export function CampaignsCardView(props: ViewProps<CampaignsCardScope>): Element {
  const s = props.scope;
  const [index, setIndex] = createSignal(0);
  const [paused, setPaused] = createSignal(false);
  const current = () => (s.banners.length ? index() % s.banners.length : 0);
  const timer = setInterval(() => !paused() && s.banners.length > 1 && setIndex((i) => (i + 1) % s.banners.length), BANNER_MS);
  onCleanup(() => clearInterval(timer));
  return (
    <Frame card={s}>
      <Show when={s.banners.length} fallback={<p class="muted">{t('dashboard.campaigns.empty')}</p>}>
        <div
          class="carousel"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          aria-roledescription={t('dashboard.campaigns.carousel')}
        >
          <For each={s.banners}>
            {(banner, i) => (
              <button
                type="button"
                class={['carousel-slide', i() === current() && 'carousel-on']}
                aria-hidden={i() === current() ? 'false' : 'true'}
                tabindex={i() === current() ? 0 : -1}
                onClick={() => void s.onOpenCampaign(banner.id)}
              >
                <img src={banner.imageUrl} alt="" />
                <span class="carousel-title">{banner.title}</span>
              </button>
            )}
          </For>
          <div class="carousel-dots">
            <For each={s.banners}>
              {(banner, i) => (
                <button
                  type="button"
                  class={['carousel-dot', i() === current() && 'carousel-dot-on']}
                  aria-label={t('dashboard.campaigns.show', { title: banner.title })}
                  onClick={() => setIndex(i())}
                />
              )}
            </For>
          </div>
        </div>
      </Show>
    </Frame>
  );
}
