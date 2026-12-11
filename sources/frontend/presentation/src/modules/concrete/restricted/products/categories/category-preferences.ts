/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reader's preferences in the category editor (local storage, out of the address): the graph
 * view and the positions of the concepts in the whole catalog.
 */
import { readStored, writeStored } from '../../../../../infra/index';
import type { ConceptPosition } from './category-graph';
import { GRAPH_VIEWS, type GraphView } from './product-categories.scope';

const POSITIONS_KEY = 'petshop:categories:positions';
const VIEW_KEY = 'petshop:categories:graph';

/** The stored view, or `branch` (storage may be missing or bring garbage). */
export function readGraphView(): GraphView {
  return parseGraphView(readStored('local', VIEW_KEY));
}

export function writeGraphView(view: GraphView): void {
  writeStored('local', VIEW_KEY, view);
}

/** The stored positions (storage may be missing or bring garbage). */
export function readPositions(): Map<string, ConceptPosition> {
  return parsePositions(readStored('local', POSITIONS_KEY));
}

export function writePositions(positions: ReadonlyMap<string, ConceptPosition>): void {
  writeStored('local', POSITIONS_KEY, JSON.stringify([...positions]));
}

/** The stored text becomes the view; whatever is not a known view becomes `branch`. */
export function parseGraphView(text: string | null | undefined): GraphView {
  return (GRAPH_VIEWS as readonly string[]).includes(text ?? '') ? (text as GraphView) : 'branch';
}

/** The stored text becomes the map; invalid entries (or invalid JSON) are left out. */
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
