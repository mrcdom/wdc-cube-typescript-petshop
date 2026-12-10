/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { SettingsScope } from 'petshop-frontend-presentation/settings';
import { Slot } from '../../../../components/slot';
import { PageHeader } from '../../../../components/ui';

const SECTION_IDS = ['unidade', 'horarios', 'usuarios', 'aparencia', 'api'] as const;

/** A tela de configurações. */
export function SettingsView(props: ViewProps<SettingsScope>): Element {
  const s = props.scope;
  const scopeOf = (id: (typeof SECTION_IDS)[number]) => s[id];
  return (
    <div class="settings">
      <PageHeader title={s.title} subtitle={s.unitLabel} />
      <div class="settings-layout">
        <nav class="settings-nav card" aria-label={t('settings.sectionsAria')}>
          <For each={s.sections}>
            {(section) => (
              <button
                type="button"
                class={['settings-nav-item', section.id === s.section && 'settings-nav-on']}
                aria-current={section.id === s.section ? 'page' : undefined}
                onClick={() => section.id !== s.section && void s.onSelectSection(section.id)}
              >
                {section.label}
              </button>
            )}
          </For>
        </nav>
        <div class="settings-body">
          <Show when={s.current}>
            {(current) => (
              <header class="settings-head">
                <h2 class="card-title">{current().label}</h2>
                <p class="muted">{current().note}</p>
              </header>
            )}
          </Show>
          <For each={SECTION_IDS}>
            {(id) => (
              <Show when={scopeOf(id)}>
                {(section) => (
                  <div class="settings-section" hidden={id !== s.section}>
                    <Slot scope={section()} />
                  </div>
                )}
              </Show>
            )}
          </For>
        </div>
      </div>
    </div>
  );
}
