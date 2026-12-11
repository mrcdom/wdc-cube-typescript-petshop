/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../../../components/ui';

/** Shared frame: the background and the brand. */
export function Door(props: { subtitle: string; children?: Element }): Element {
  return (
    <main class="door">
      <div class="door-card">
        <div class="door-brand">
          <span class="door-mark">
            <Icon name="paw" size={26} />
          </span>
          <div>
            <div class="door-name">{t('common.brand')}</div>
            <div class="door-subtitle">{props.subtitle}</div>
          </div>
        </div>
        {props.children}
      </div>
    </main>
  );
}
