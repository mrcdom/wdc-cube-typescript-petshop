/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createMemo, createSignal, For, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { type CategoryOption } from 'petshop-frontend-presentation/products';
import { Icon } from '../../../../components/ui';

type TreeNode = { category: CategoryOption; children: TreeNode[] };

function buildTree(categories: readonly CategoryOption[]): TreeNode[] {
  const nodes = new Map(categories.map((category) => [category.id, { category, children: [] as TreeNode[] }]));
  const roots: TreeNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.category.parentId === null ? undefined : nodes.get(node.category.parentId);
    (parent ? parent.children : roots).push(node);
  }
  const sort = (list: TreeNode[]) => {
    list.sort((a, b) => I18n.INSTANCE.compare(a.category.name, b.category.name));
    list.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
}

/** The tree. What is open is view state; the choice (category) belongs to the address. */
export function CategoryTree(props: {
  categories: readonly CategoryOption[];
  selected: number | undefined;
  onSelect: (id: number | undefined) => void;
}): Element {
  const tree = createMemo(() => buildTree(props.categories));
  const [open, setOpen] = createSignal<ReadonlySet<number>>(new Set());
  /** Open: the ones picked by hand and the path to the picked category. */
  const isOpen = (id: number) => {
    if (open().has(id)) return true;
    let current = props.categories.find((c) => c.id === props.selected);
    while (current && current.parentId !== null) {
      if (current.parentId === id) return true;
      const parentId = current.parentId;
      current = props.categories.find((c) => c.id === parentId);
    }
    return false;
  };
  const toggle = (id: number) => {
    const next = new Set(open());
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const Node = (nodeProps: { node: TreeNode; depth: number }): Element => {
    const c = () => nodeProps.node.category;
    const branch = () => nodeProps.node.children.length > 0;
    return (
      <li
        role="treeitem"
        aria-expanded={branch() ? (isOpen(c().id) ? 'true' : 'false') : undefined}
        aria-selected={props.selected === c().id ? 'true' : 'false'}
      >
        <div class={['tree-row', props.selected === c().id && 'tree-row-on']} style={{ 'padding-left': `${nodeProps.depth * 14 + 4}px` }}>
          <button
            type="button"
            class="tree-twist"
            tabindex={-1}
            aria-hidden="true"
            style={{ visibility: branch() ? 'visible' : 'hidden' }}
            onClick={() => toggle(c().id)}
          >
            <Icon name={isOpen(c().id) ? 'chevron-down' : 'chevron-right'} size={14} />
          </button>
          <button type="button" class="tree-label" onClick={() => props.onSelect(props.selected === c().id ? undefined : c().id)}>
            <span>{c().name}</span>
            <span class="tree-count">{I18n.INSTANCE.number(c().count)}</span>
          </button>
        </div>
        <Show when={branch() && isOpen(c().id)}>
          <ul role="group">
            <For each={nodeProps.node.children} keyed={(child: TreeNode) => child.category.id}>
              {(child) => <Node node={child()} depth={nodeProps.depth + 1} />}
            </For>
          </ul>
        </Show>
      </li>
    );
  };
  return (
    <div class="tree">
      <button type="button" class={['tree-row', 'tree-all', props.selected === undefined && 'tree-row-on']} onClick={() => props.onSelect(undefined)}>
        <span>{t('products.list.allCategories')}</span>
        <span class="tree-count">{I18n.INSTANCE.number(tree().reduce((sum, node) => sum + node.category.count, 0))}</span>
      </button>
      <ul role="tree" aria-label={t('products.list.categories')}>
        {/* by id: the counts change with the filters, the nodes stay */}
        <For each={tree()} keyed={(node: TreeNode) => node.category.id}>
          {(node) => <Node node={node()} depth={0} />}
        </For>
      </ul>
    </div>
  );
}

// :: List
