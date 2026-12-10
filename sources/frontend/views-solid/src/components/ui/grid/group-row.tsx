/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linha de grupo (recolhível, com somas) da grade no cliente.
 */
import { For, Show, type Element } from 'solid-js';
import { Icon } from '../icon/icon';
import { type ClientColumn, type Item } from './client-grid-types';

export function GroupRow<T>(props: {
  item: Extract<Item<T>, { kind: 'group' }>;
  columns: readonly ClientColumn<T>[];
  caption: string;
  onToggle: (id: string) => void;
  show: (column: ClientColumn<T>, value: number) => string;
}): Element {
  return (
    <div class="grid-row cgrid-group" role="row">
      <For each={props.columns}>
        {(column, index) => (
          <div class={['grid-cell', `align-${column.align ?? 'left'}`]} role="cell">
            <Show when={index() === 0} fallback={column.sum ? <strong>{props.show(column, props.item.sums[column.id] ?? 0)}</strong> : ''}>
              <button type="button" class="cgrid-toggle" aria-expanded={props.item.open ? 'true' : 'false'} onClick={() => props.onToggle(props.item.id)}>
                <Icon name={props.item.open ? 'chevron-down' : 'chevron-right'} size={16} />
                <span>
                  {props.caption}: <strong>{props.item.label}</strong> ({props.item.count})
                </span>
              </button>
            </Show>
          </div>
        )}
      </For>
    </div>
  );
}
