/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The Cytoscape style in the graph editor, taken from the theme variables. Only imported by `graph-editor-impl.tsx`
 * (loaded on demand), to stay out of the main bundle.
 */
import type { StylesheetJson } from 'cytoscape';
import { cssVar } from '../chart/chart';

/** The rules: concepts, the root, the focus, the tree and relation edges, and the edgehandles provisional line. */
export const graphStyle = (): StylesheetJson => [
  // concepts only (edgehandles creates a provisional node, without this data)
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
      // Cytoscape does not accept quotes in the family: the names go without them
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
  // edgehandles: the provisional line while linking
  {
    selector: '.eh-ghost-edge, .eh-preview',
    style: { 'line-color': cssVar('--brand-600'), 'target-arrow-color': cssVar('--brand-600'), 'line-style': 'dashed' },
  },
  { selector: '.eh-hover, .eh-target', style: { 'border-color': cssVar('--brand-700'), 'border-width': 3 } },
];
