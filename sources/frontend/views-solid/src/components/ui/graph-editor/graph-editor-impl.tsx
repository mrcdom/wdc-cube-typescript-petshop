/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Implementação do editor de grafo (carregada sob demanda pelo `GraphEditor` de `graph-editor.tsx`), sobre o
 * Cytoscape.js (MIT), com `cytoscape-edgehandles` (MIT) para ligar e `cytoscape-dagre`
 * (MIT) para organizar em árvore. Conceitos são caixas; relações, setas com rótulo.
 *
 * Gestos: arrastar uma caixa a move; com "Ligar" ativo, arrastar de uma caixa até outra as liga; duplo clique
 * renomeia; botão direito abre o menu; arrastar o fundo desloca e a roda aproxima.
 *
 * O grafo desenhado é espelho das props: a cada versão nova, os elementos do Cytoscape são refeitos. Gestos que
 * mudam o modelo não ficam no Cytoscape: viram pedido (`onConnect`, `onRename`, `onMove`), e o dono redesenha.
 */
import cytoscape, { type Core, type ElementDefinition, type NodeSingular } from 'cytoscape';
import dagre from 'cytoscape-dagre';
import edgehandles from 'cytoscape-edgehandles';
import { createEffect, createSignal, For, onCleanup, onSettled, Show, untrack, type Element } from 'solid-js';
import { cssVar } from '../chart/chart';
import { t } from 'petshop-frontend-presentation/i18n';

cytoscape.use(edgehandles);
cytoscape.use(dagre);

import type { GraphEdge, GraphEditorProps, GraphNode } from './graph-editor';

/** O editor. */
export default function GraphEditor(props: GraphEditorProps): Element {
  let host!: HTMLDivElement;
  let cy: Core | undefined;
  let handles: ReturnType<Core['edgehandles']> | undefined;
  const [linking, setLinking] = createSignal(false);
  const [menuAt, setMenuAt] = createSignal<{ id: string; x: number; y: number } | undefined>();
  const [editing, setEditing] = createSignal<{ id: string; name: string; x: number; y: number; w: number } | undefined>();

  const style = (): cytoscape.StylesheetJson => [
    // só os conceitos (o edgehandles cria um nó provisório, sem esses dados)
    {
      selector: 'node[label]',
      style: {
        shape: 'round-rectangle',
        label: 'data(label)',
        width: 'data(w)',
        height: 34,
        'text-valign': 'center',
        'text-halign': 'center',
        'font-size': 13,
        // o Cytoscape não aceita aspas na família: os nomes vão sem elas
        'font-family': (cssVar('--font') || 'sans-serif').replace(/['"]/g, ''),
        color: cssVar('--ink'),
        'background-color': cssVar('--surface'),
        'border-width': 1.5,
        'border-color': cssVar('--brand-600'),
      },
    },
    {
      selector: 'node.root',
      style: { 'background-color': cssVar('--brand-700'), 'border-color': cssVar('--brand-800'), color: '#ffffff', 'font-weight': 'bold' },
    },
    { selector: 'node.focus', style: { 'border-color': cssVar('--warn'), 'border-width': 3 } },
    {
      selector: 'edge',
      style: {
        width: 1.4,
        'curve-style': 'bezier',
        'target-arrow-shape': 'triangle',
        'line-color': cssVar('--ink-mute'),
        'target-arrow-color': cssVar('--ink-mute'),
      },
    },
    {
      selector: 'edge.rel',
      style: {
        'line-style': 'dashed',
        'line-color': cssVar('--info'),
        'target-arrow-color': cssVar('--info'),
        label: 'data(label)',
        'font-size': 11,
        color: cssVar('--info'),
        'text-background-color': cssVar('--surface'),
        'text-background-opacity': 1,
        'text-background-padding': '2px',
      },
    },
    // edgehandles: a linha provisória enquanto liga
    {
      selector: '.eh-ghost-edge, .eh-preview',
      style: { 'line-color': cssVar('--brand-600'), 'target-arrow-color': cssVar('--brand-600'), 'line-style': 'dashed' },
    },
    { selector: '.eh-hover, .eh-target', style: { 'border-color': cssVar('--brand-700'), 'border-width': 3 } },
  ];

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

  /** Organiza em árvore (esquerda → direita), só pelas arestas da hierarquia. */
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

  /** Refaz o desenho a partir das props. */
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
    const c = cytoscape({ container: host, style: style(), layout: { name: 'preset' }, minZoom: 0.15, maxZoom: 2.5, boxSelectionEnabled: false });
    cy = c;
    c.autoungrabify(!!props.readOnly);

    // ligar: o edgehandles cria a aresta; ela vira pedido e sai (o dono redesenha com a relação, se aceitar)
    handles = c.edgehandles({ canConnect: (source, target) => !source.same(target), snap: true, hoverDelay: 80 });
    c.on('ehcomplete', (_event, source: NodeSingular, target: NodeSingular, added) => {
      (added as cytoscape.EdgeCollection).remove();
      props.onConnect?.(source.id(), target.id());
    });

    // mover: avisa o centro da caixa solta
    c.on('dragfree', 'node', (event) => emitMove(event.target as NodeSingular));

    // escolher: toque simples (o duplo, que renomeia, cancela o simples pendente)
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
    // menu de contexto (botão direito / toque longo)
    c.on('cxttap', 'node', (event) => {
      if (!props.menu?.length) return;
      const p = event.renderedPosition;
      // perto da borda, o menu abre para dentro (altura estimada pelos itens)
      const width = 180;
      const height = props.menu.length * 36 + 10;
      const x = p.x + width > host.clientWidth ? Math.max(0, p.x - width) : p.x;
      const y = p.y + height > host.clientHeight ? Math.max(0, p.y - height) : p.y;
      setMenuAt({ id: (event.target as NodeSingular).id(), x, y });
    });
    c.on('viewport', () => setMenuAt(undefined));
    // dica com os atributos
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

  // grafo novo, foco novo: redesenha (o desenho lê as props inteiras de propósito; dispara pela versão e pelo foco)
  createEffect(
    () => [props.version, props.selected] as const,
    () => untrack(paint),
  );
  // "Organizar em árvore": organiza e devolve as posições
  createEffect(
    () => props.arrangeRequest,
    (request) => {
      if (request) {
        untrack(() => arrange(true));
        fit();
      }
    },
  );
  // modo de ligar: arrastar de uma caixa cria a ligação em vez de mover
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
