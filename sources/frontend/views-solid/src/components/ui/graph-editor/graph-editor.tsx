/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Editor de grafo (Cytoscape.js), carregado sob demanda: o Cytoscape e as extensões só são baixados na primeira vez
 * que a tela de categorias abre.
 */
import { lazy, Loading, type Element } from 'solid-js';

export type GraphNode = { id: string; name: string; x: number; y: number; root?: boolean; detail?: string };
export type GraphEdge = { from: string; to: string; label: string };
export type GraphMenuItem = { code: string; label: string; danger?: boolean };

export type GraphEditorProps = {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  /** Nó realçado (o em foco). */
  selected?: string | undefined;
  /** Rótulo das arestas da hierarquia (linha cheia, sem texto; o layout em árvore só considera estas). */
  treeLabel?: string;
  readOnly?: boolean;
  menu?: readonly GraphMenuItem[];
  onSelect?: (id: string) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onConnect?: (from: string, to: string) => void;
  onRename?: (id: string, name: string) => void;
  onMenu?: (code: string, id: string) => void;
  /** Sem posições (todas em 0,0): o editor organiza em árvore ao desenhar. */
  autoLayout?: boolean;
  /** Muda a cada pedido de "Organizar em árvore"; as posições novas voltam por `onMove`. */
  arrangeRequest?: number;
  /** Muda quando o grafo é trocado inteiro: o desenho é refeito e enquadrado. */
  version?: unknown;
  class?: string;
  ariaLabel?: string;
};

const GraphEditorImpl = lazy(() => import('./graph-editor-impl'));

/** O editor; enquanto o Cytoscape chega (só na primeira vez), o quadro vazio com o aviso. */
export function GraphEditor(props: GraphEditorProps): Element {
  return (
    <Loading fallback={<div class={['graph-editor', 'lazy-loading', props.class]} aria-busy="true" />}>
      <GraphEditorImpl {...props} />
    </Loading>
  );
}
