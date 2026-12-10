/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Barra de abas.
 */
import { Tabs as KTabs } from '@kobalte/core/tabs';
import { For, type Element } from 'solid-js';

export type TabItem = { value: string; label: string };

/**
 * Barra de abas. Só a barra: o conteúdo da aba ativa é um scope (o presenter troca), desenhado pelo dono abaixo
 * da barra. A aba ativa é parâmetro do endereço, por isso `value` vem do scope e a troca é pedida (`onChange`).
 */
export function TabBar(props: { tabs: readonly TabItem[]; value: string; onChange: (value: string) => void; class?: string; ariaLabel?: string }): Element {
  return (
    <KTabs value={props.value} onChange={(value) => value !== props.value && props.onChange(value)} class={['tabs', props.class]}>
      <KTabs.List class="tabs-list" aria-label={props.ariaLabel}>
        <For each={props.tabs}>
          {(tab) => (
            <KTabs.Trigger class="tabs-trigger" value={tab.value}>
              {tab.label}
            </KTabs.Trigger>
          )}
        </For>
        <KTabs.Indicator class="tabs-indicator" />
      </KTabs.List>
    </KTabs>
  );
}
