/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Graph editor (Cytoscape.js), loaded on demand: Cytoscape and the extensions are only downloaded the first time
 * the categories screen opens.
 */
import { lazy, Loading, type Element } from 'solid-js';

export type GraphNode = { id: string; name: string; x: number; y: number; root?: boolean; detail?: string };
export type GraphEdge = { from: string; to: string; label: string };
export type GraphMenuItem = { code: string; label: string; danger?: boolean };

export type GraphEditorProps = {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  /** Highlighted node (the one in focus). */
  selected?: string | undefined;
  /** Label of the hierarchy edges (solid line, no text; the tree layout only considers these). */
  treeLabel?: string;
  readOnly?: boolean;
  menu?: readonly GraphMenuItem[];
  onSelect?: (id: string) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onConnect?: (from: string, to: string) => void;
  onRename?: (id: string, name: string) => void;
  onMenu?: (code: string, id: string) => void;
  /** No positions (all at 0,0): the editor lays out as a tree when drawing. */
  autoLayout?: boolean;
  /** Changes on each "Arrange as tree" request; the new positions come back through `onMove`. */
  arrangeRequest?: number;
  /** Changes when the whole graph is replaced: the drawing is rebuilt and fitted. */
  version?: unknown;
  class?: string;
  ariaLabel?: string;
};

const GraphEditorImpl = lazy(() => import('./graph-editor-impl'));

/** The editor; while Cytoscape arrives (only the first time), the empty frame with the notice. */
export function GraphEditor(props: GraphEditorProps): Element {
  return (
    <Loading fallback={<div class={['graph-editor', 'lazy-loading', props.class]} aria-busy="true" />}>
      <GraphEditorImpl {...props} />
    </Loading>
  );
}
