/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Preferências do leitor no editor de categorias (armazenamento local, fora do endereço): a vista
 * do grafo e as posições dos conceitos no catálogo inteiro.
 */
import { readStored, writeStored } from '../../../../../infra/index';
import type { ConceptPosition } from './category-graph';
import { GRAPH_VIEWS, type GraphView } from './product-categories.scope';

const POSITIONS_KEY = 'petshop:categorias:posicoes';
const VIEW_KEY = 'petshop:categorias:grafo';

/** A vista guardada, ou `ramo` (o armazenamento pode faltar ou trazer lixo). */
export function readGraphView(): GraphView {
  return parseGraphView(readStored('local', VIEW_KEY));
}

export function writeGraphView(view: GraphView): void {
  writeStored('local', VIEW_KEY, view);
}

/** As posições guardadas (o armazenamento pode faltar ou trazer lixo). */
export function readPositions(): Map<string, ConceptPosition> {
  return parsePositions(readStored('local', POSITIONS_KEY));
}

export function writePositions(positions: ReadonlyMap<string, ConceptPosition>): void {
  writeStored('local', POSITIONS_KEY, JSON.stringify([...positions]));
}

/** O texto guardado vira a vista; o que não for uma vista conhecida vira `ramo`. */
export function parseGraphView(text: string | null | undefined): GraphView {
  return (GRAPH_VIEWS as readonly string[]).includes(text ?? '') ? (text as GraphView) : 'ramo';
}

/** O texto guardado vira o mapa; entradas inválidas (ou JSON inválido) ficam de fora. */
export function parsePositions(text: string | null | undefined): Map<string, ConceptPosition> {
  try {
    const list = JSON.parse(text ?? '[]') as unknown;
    if (!Array.isArray(list)) return new Map();
    return new Map(
      list.filter(
        (entry): entry is [string, ConceptPosition] =>
          Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1]?.x === 'number' && typeof entry[1]?.y === 'number',
      ),
    );
  } catch {
    return new Map();
  }
}
