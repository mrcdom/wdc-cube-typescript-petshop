/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, untrack, type Element } from 'solid-js';
import { type ChartNode } from 'petshop-frontend-presentation/reports';
import { t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../../../../components/ui';

/** Grade em árvore: nome, valor e participação, com ramos que abrem e fecham. */
export function TreeTable(props: { root: ChartNode }): Element {
  // começa com a raiz aberta (valor inicial: lido uma vez, de propósito)
  const [open, setOpen] = createSignal<ReadonlySet<string>>(new Set([untrack(() => props.root.id)]));
  const toggle = (id: string) => {
    const next = new Set(open());
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const rows = () => {
    const out: { node: ChartNode; depth: number }[] = [];
    const walk = (node: ChartNode, depth: number) => {
      out.push({ node, depth });
      if (open().has(node.id)) node.children.forEach((child) => walk(child, depth + 1));
    };
    walk(props.root, 0);
    return out;
  };
  return (
    <table class="report-table tree-table">
      <thead>
        <tr>
          <th>{t('reports.tree.name')}</th>
          <th class="num">{t('reports.tree.value')}</th>
          <th class="num">{t('reports.tree.share')}</th>
        </tr>
      </thead>
      <tbody>
        <For each={rows()}>
          {(row) => (
            <tr>
              <td style={{ 'padding-left': `${8 + row.depth * 18}px` }}>
                <Show when={row.node.children.length} fallback={<span class="tree-pad" />}>
                  <button
                    type="button"
                    class="tree-twist"
                    aria-expanded={open().has(row.node.id) ? 'true' : 'false'}
                    aria-label={t('reports.tree.open', { name: row.node.name })}
                    onClick={() => toggle(row.node.id)}
                  >
                    <Icon name={open().has(row.node.id) ? 'chevron-down' : 'chevron-right'} size={14} />
                  </button>
                </Show>
                {row.node.name}
              </td>
              <td class="num">{row.node.valueLabel}</td>
              <td class="num">{row.node.shareLabel}</td>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  );
}
