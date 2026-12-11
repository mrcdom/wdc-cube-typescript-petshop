/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import { type TaxonNode } from 'petshop-frontend-presentation/breeds';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../../../../components/ui';

/** The list tree: opens the branches by hand and the path to the picked node. */
export function TaxonTree(props: { root: TaxonNode; selected: string; openPath: TaxonNode[]; onPick: (node: TaxonNode) => void }): Element {
  const [open, setOpen] = createSignal<ReadonlySet<string>>(new Set());
  const isOpen = (id: string) => open().has(id) || props.openPath.some((node) => node.id === id);
  const toggle = (id: string) => {
    const next = new Set(open());
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const Node = (nodeProps: { node: TaxonNode; depth: number }): Element => {
    const n = () => nodeProps.node;
    const branch = () => n().children.length > 0;
    return (
      <li
        role="treeitem"
        aria-expanded={branch() ? (isOpen(n().id) ? 'true' : 'false') : undefined}
        aria-selected={props.selected === n().id ? 'true' : 'false'}
      >
        <div class={['tree-row', props.selected === n().id && 'tree-row-on']} style={{ 'padding-left': `${nodeProps.depth * 14 + 4}px` }}>
          <button
            type="button"
            class="tree-twist"
            tabindex={-1}
            aria-hidden="true"
            style={{ visibility: branch() ? 'visible' : 'hidden' }}
            onClick={() => toggle(n().id)}
          >
            <Icon name={isOpen(n().id) ? 'chevron-down' : 'chevron-right'} size={14} />
          </button>
          <button type="button" class="tree-label" onClick={() => props.onPick(n())}>
            <span>{n().name}</span>
            <span class="tree-count">{I18n.INSTANCE.number(n().pets)}</span>
          </button>
        </div>
        <Show when={branch() && isOpen(n().id)}>
          <ul role="group">
            <For each={n().children}>{(child) => <Node node={child} depth={nodeProps.depth + 1} />}</For>
          </ul>
        </Show>
      </li>
    );
  };
  return (
    <ul class="tree" role="tree" aria-label={t('breeds.tree')}>
      <Node node={props.root} depth={0} />
    </ul>
  );
}
