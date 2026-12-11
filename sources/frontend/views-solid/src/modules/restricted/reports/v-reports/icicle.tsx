/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createMemo, createSignal, For, Show, type Element } from 'solid-js';
import { type ChartNode } from 'petshop-frontend-presentation/reports';
import { t } from 'petshop-frontend-presentation/i18n';
import { hierarchy, partition } from 'd3-hierarchy';
import { CHART_COLORS, cssVar } from '../../../../components/ui';

/** Icicle (partition into bands per level) with d3-hierarchy's `partition`, drawn in SVG; clicking a block
 * zooms into it, clicking the top band goes back. */
export function Icicle(props: { root: ChartNode; height?: number }): Element {
  const [focus, setFocus] = createSignal<ChartNode | undefined>();
  const shown = () => focus() ?? props.root;
  const W = 1000;
  const H = () => props.height ?? 360;
  /** The blocks: d3 sums the leaves (each branch's value is the sum of its children) and splits the width and the levels. */
  const boxes = createMemo(() => {
    const root = hierarchy(shown(), (node) => node.children)
      .sum((node) => (node.children.length ? 0 : node.value))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return partition<ChartNode>()
      .size([W, H()])
      .padding(1)(root)
      .descendants()
      .filter((box) => box.x1 - box.x0 > 1);
  });
  type Box = ReturnType<typeof boxes>[number];
  /** The color comes from the first-level branch; the lower levels get lighter. */
  const colorOf = (box: Box) => {
    if (box.depth === 0) return cssVar('--brand-800');
    const branch = box.ancestors().find((a) => a.depth === 1)!;
    return CHART_COLORS[(branch.parent?.children?.indexOf(branch) ?? 0) % CHART_COLORS.length]!;
  };
  return (
    <svg class="icicle" viewBox={`0 0 ${W} ${H()}`} role="img" aria-label={t('reports.tree.icicle', { name: shown().name })}>
      <For each={boxes()}>
        {(box) => {
          const width = () => box.x1 - box.x0;
          return (
            <g
              class="icicle-box"
              onClick={() => {
                if (box.depth === 0) setFocus(undefined);
                else if (box.data.children.length) setFocus(box.data);
              }}
              style={{ cursor: box.depth === 0 && focus() ? 'zoom-out' : box.data.children.length ? 'zoom-in' : 'default' }}
            >
              <title>{box.data.hint}</title>
              <rect
                x={box.x0}
                y={box.y0}
                width={width()}
                height={box.y1 - box.y0}
                fill={colorOf(box)}
                opacity={box.depth === 0 ? 1 : 1 - Math.min(0.5, (box.depth - 1) * 0.18)}
              />
              <Show when={width() > 60}>
                <text x={box.x0 + 6} y={box.y0 + 18} class="icicle-text">
                  {box.data.name.length > width() / 8 ? `${box.data.name.slice(0, Math.floor(width() / 8) - 1)}…` : box.data.name}
                </text>
              </Show>
            </g>
          );
        }}
      </For>
    </svg>
  );
}
