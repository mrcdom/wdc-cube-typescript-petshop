/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import { type DashCardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../../../../components/ui';

/** The shared frame: title and the actions that arrange the stack. */
export function Frame(props: { card: DashCardScope; class?: string; action?: Element; children?: Element }): Element {
  const c = props.card;
  return (
    <section class={['card', 'dash-card', props.class, c.loading && 'dash-loading']} aria-busy={c.loading ? 'true' : 'false'}>
      <header class="card-header">
        <h2 class="card-title">{c.title}</h2>
        <div class="spacer" />
        {props.action}
        <div class="dash-tools">
          <button type="button" class="icon-btn" aria-label={t('dashboard.moveUp', { title: c.title })} disabled={c.first} onClick={() => void c.onMoveUp()}>
            ↑
          </button>
          <button type="button" class="icon-btn" aria-label={t('dashboard.moveDown', { title: c.title })} disabled={c.last} onClick={() => void c.onMoveDown()}>
            ↓
          </button>
          <button type="button" class="icon-btn" aria-label={t('dashboard.remove', { title: c.title })} onClick={() => void c.onRemove()}>
            <Icon name="close" size={14} />
          </button>
        </div>
      </header>
      {props.children}
    </section>
  );
}
