/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Graph editor implementation (loaded on demand by the `GraphEditor` in `graph-editor.tsx`), on top of
 * Cytoscape.js (MIT), with `cytoscape-edgehandles` (MIT) for linking and `cytoscape-dagre`
 * (MIT) for the tree layout. Concepts are boxes; relations, labeled arrows.
 *
 * Gestures: dragging a box moves it; with "Link" on, dragging from one box to another links them; double click
 * renames; right button opens the menu; dragging the background pans and the wheel zooms.
 *
 * The drawn graph mirrors the props: on each new version, the Cytoscape elements are rebuilt. Gestures that
 * change the model do not stay in Cytoscape: they become requests (`onConnect`, `onRename`, `onMove`), and the owner redraws.
 */
import cytoscape, { type Core, type ElementDefinition, type NodeSingular } from 'cytoscape';
import dagre from 'cytoscape-dagre';
import edgehandles from 'cytoscape-edgehandles';
import { createEffect, createSignal, For, onCleanup, onSettled, Show, untrack, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import { graphStyle } from './graph-style';

cytoscape.use(edgehandles);
cytoscape.use(dagre);

import type { GraphEdge, GraphEditorProps, GraphNode } from './graph-editor';

/** The editor. */
export default function GraphEditor(props: GraphEditorProps): Element {
  let host!: HTMLDivElement;
  let cy: Core | undefined;
  let handles: ReturnType<Core['edgehandles']> | undefined;
  const [linking, setLinking] = createSignal(false);
  const [menuAt, setMenuAt] = createSignal<{ id: string; x: number; y: number } | undefined>();
  const [editing, setEditing] = createSignal<{ id: string; name: string; x: number; y: number; w: number } | undefined>();

  const elements = (): ElementDefinition[] => [
    ...props.nodes.map((node) => ({
      group: 'nodes' as const,
      data: { id: node.id, label: node.name, detail: node.detail ?? '', w: Math.max(80, node.name.length * 7.4 + 30) },
      position: { x: node.x, y: node.y },
      classes: [node.root && 'root', node.id === props.selected && 'focus'].filter(Boolean).join(' '),
    })),
    ...props.edges.map((edge, index) => ({
      group: 'edges' as const,
      data: { id: `e${index}:${edge.from}>${edge.to}`, source: edge.from, target: edge.to, label: edge.label },
      classes: edge.label === props.treeLabel ? 'tree' : 'rel',
    })),
  ];

  /** Lays out as a tree (left → right), by the hierarchy edges only. */
  const arrange = (report: boolean) => {
    const c = cy;
    if (!c) return;
    const layout = c
      .elements('node, edge.tree')
      .layout({ name: 'dagre', rankDir: 'LR', nodeSep: 12, rankSep: 60, animate: false, fit: false } as cytoscape.LayoutOptions);
    layout.run();
    if (report) c.nodes().forEach((node) => emitMove(node));
  };

  const emitMove = (node: NodeSingular) => {
    const p = node.position();
    props.onMove?.(node.id(), Math.round(p.x), Math.round(p.y));
  };

  const fit = () => cy?.fit(undefined, 20);

  /** Rebuilds the drawing from the props. */
  const paint = () => {
    const c = cy;
    if (!c) return;
    setMenuAt(undefined);
    setEditing(undefined);
    c.batch(() => {
      c.elements().remove();
      c.add(elements());
    });
    if (props.autoLayout) arrange(false);
    fit();
  };

  onSettled(() => {
    const c = cytoscape({ container: host, style: graphStyle(), layout: { name: 'preset' }, minZoom: 0.15, maxZoom: 2.5, boxSelectionEnabled: false });
    cy = c;
    c.autoungrabify(!!props.readOnly);

    // link: edgehandles creates the edge; it becomes a request and is removed (the owner redraws with the relation, if accepted)
    handles = c.edgehandles({ canConnect: (source, target) => !source.same(target), snap: true, hoverDelay: 80 });
    c.on('ehcomplete', (_event, source: NodeSingular, target: NodeSingular, added) => {
      (added as cytoscape.EdgeCollection).remove();
      props.onConnect?.(source.id(), target.id());
    });

    // move: reports the center of the dropped box
    c.on('dragfree', 'node', (event) => emitMove(event.target as NodeSingular));

    // pick: single tap (the double one, which renames, cancels the pending single one)
    let pendingSelect: ReturnType<typeof setTimeout> | undefined;
    c.on('tap', 'node', (event) => {
      setMenuAt(undefined);
      const id = (event.target as NodeSingular).id();
      clearTimeout(pendingSelect);
      if (id !== props.selected) pendingSelect = setTimeout(() => props.onSelect?.(id), 250);
    });
    c.on('tap', (event) => event.target === c && setMenuAt(undefined));
    c.on('dbltap', 'node', (event) => {
      clearTimeout(pendingSelect);
      if (props.readOnly) return;
      const node = event.target as NodeSingular;
      const box = node.renderedBoundingBox();
      setEditing({ id: node.id(), name: node.data('label') as string, x: box.x1, y: box.y1, w: Math.max(160, box.w) });
    });
    // context menu (right button / long press)
    c.on('cxttap', 'node', (event) => {
      if (!props.menu?.length) return;
      const p = event.renderedPosition;
      // near the edge, the menu opens inward (height estimated from the items)
      const width = 180;
      const height = props.menu.length * 36 + 10;
      const x = p.x + width > host.clientWidth ? Math.max(0, p.x - width) : p.x;
      const y = p.y + height > host.clientHeight ? Math.max(0, p.y - height) : p.y;
      setMenuAt({ id: (event.target as NodeSingular).id(), x, y });
    });
    c.on('viewport', () => setMenuAt(undefined));
    // tooltip with the attributes
    c.on('mouseover', 'node', (event) => (host.title = (event.target as NodeSingular).data('detail') || (event.target as NodeSingular).data('label')));
    c.on('mouseout', 'node', () => (host.title = ''));

    untrack(paint);
    return () => {
      clearTimeout(pendingSelect);
      handles?.destroy();
      c.destroy();
      cy = undefined;
    };
  });

  // new graph, new focus: redraw (the drawing reads the whole props on purpose; it fires on the version and the focus)
  createEffect(
    () => [props.version, props.selected] as const,
    () => untrack(paint),
  );
  // "Arrange as tree": lays out and returns the positions
  createEffect(
    () => props.arrangeRequest,
    (request) => {
      if (request) {
        untrack(() => arrange(true));
        fit();
      }
    },
  );
  // link mode: dragging from a box creates the link instead of moving
  createEffect(
    () => linking(),
    (on) => {
      if (on) handles?.enableDrawMode();
      else handles?.disableDrawMode();
    },
  );
  onCleanup(() => cy?.destroy());

  return (
    <div class={['graph-editor', props.class]}>
      <div class="graph-tools">
        <Show when={!props.readOnly && props.onConnect}>
          <button
            type="button"
            class={['btn', 'btn-sm', linking() ? 'btn-primary' : 'btn-ghost']}
            aria-pressed={linking() ? 'true' : 'false'}
            onClick={() => setLinking(!linking())}
          >
            {linking() ? t('components.graph.linking') : t('components.graph.link')}
          </button>
        </Show>
        <button type="button" class="btn btn-sm btn-ghost" onClick={fit}>
          {t('components.graph.fit')}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          onClick={() => cy?.zoom({ level: cy.zoom() * 1.2, renderedPosition: { x: host.clientWidth / 2, y: host.clientHeight / 2 } })}
          aria-label={t('components.graph.zoomIn')}
        >
          +
        </button>
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          onClick={() => cy?.zoom({ level: cy.zoom() / 1.2, renderedPosition: { x: host.clientWidth / 2, y: host.clientHeight / 2 } })}
          aria-label={t('components.graph.zoomOut')}
        >
          −
        </button>
      </div>
      <div ref={(el) => (host = el)} class="graph-canvas" role="application" aria-label={props.ariaLabel} onContextMenu={(event) => event.preventDefault()} />

      <Show when={editing()}>
        {(edit) => (
          <input
            class="input graph-rename"
            aria-label={t('components.graph.newName')}
            style={{ left: `${edit().x}px`, top: `${edit().y}px`, width: `${edit().w}px` }}
            value={edit().name}
            ref={(el) => requestAnimationFrame(() => (el.focus(), el.select()))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                const name = event.currentTarget.value.trim();
                if (name && name !== edit().name) props.onRename?.(edit().id, name);
                setEditing(undefined);
              }
              if (event.key === 'Escape') {
                event.stopPropagation();
                setEditing(undefined);
              }
            }}
            onBlur={() => setEditing(undefined)}
          />
        )}
      </Show>

      <Show when={menuAt()}>
        {(at) => (
          <div class="popover menu graph-menu" role="menu" style={{ left: `${at().x}px`, top: `${at().y}px` }}>
            <For each={props.menu}>
              {(item) => (
                <button
                  type="button"
                  role="menuitem"
                  class={['menu-item', item.danger && 'menu-danger']}
                  onClick={() => {
                    setMenuAt(undefined);
                    props.onMenu?.(item.code, at().id);
                  }}
                >
                  {item.label}
                </button>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}
