/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O estilo do Cytoscape no editor de grafo, tirado das variáveis do tema. Só é importado por `graph-editor-impl.tsx`
 * (carregado sob demanda), para ficar fora do pacote principal.
 */
import type { StylesheetJson } from 'cytoscape';
import { cssVar } from '../chart/chart';

/** As regras: conceitos, a raiz, o foco, as arestas da árvore e das relações, e a linha provisória do edgehandles. */
export const graphStyle = (): StylesheetJson => [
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
