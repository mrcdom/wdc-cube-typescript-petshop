/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The graph the ontology editor draws, calculated from the model, the focus, the chosen view and
 * the positions stored by the reader. A pure function: the presenter only compares and publishes to the scope.
 */
import { t } from '../../../../../i18n/i18n';
import type { Category } from '../../../../../domain/index';
import { conceptId, findCategory } from './category-model';
import { RELATION_LABELS, type CategoryGraph, type GraphView } from './product-categories.scope';

/** Position of a concept in the drawing. */
export interface ConceptPosition {
  x: number;
  y: number;
}

/**
 * The graph. In the branch, the neighborhood of the focused category (parent, itself, children and relation targets),
 * in positions calculated here (the drawing is always the same for the same focus); without focus, the
 * top-level ones. In the whole catalog, the positions stored by the reader (or the tree layout).
 */
export function buildCategoryGraph(
  model: readonly Category[],
  focusId: number | undefined,
  view: GraphView,
  positions: ReadonlyMap<string, ConceptPosition>,
): CategoryGraph {
  const focus = findCategory(model, focusId);
  const placed = new Map<number, ConceptPosition>();
  let whole = false;
  if (view === 'all') {
    whole = true;
    for (const c of model) placed.set(c.id, positions.get(conceptId(c.id)) ?? { x: 0, y: 0 });
  } else if (!focus) {
    model.filter((c) => c.parentId === null).forEach((c, i) => placed.set(c.id, { x: 20 + (i % 3) * 205, y: 30 + Math.floor(i / 3) * 170 }));
  } else {
    const parent = findCategory(model, focus.parentId);
    const children = model.filter((c) => c.parentId === focus.id);
    const perRow = 3;
    const width = Math.min(children.length, perRow) * 205;
    const center = Math.max(20, width / 2 - 95);
    if (parent) placed.set(parent.id, { x: center, y: 20 });
    const focusY = parent ? 140 : 30;
    placed.set(focus.id, { x: center, y: focusY });
    const childrenY = focusY + 90 + focus.attributes.length * 22;
    children.forEach((c, i) => placed.set(c.id, { x: 20 + (i % perRow) * 205, y: childrenY + Math.floor(i / perRow) * 110 }));
    const right = Math.max(width, center + 240) + 80;
    focus.relations.forEach((r, i) => {
      if (!placed.has(r.targetId)) placed.set(r.targetId, { x: right, y: focusY + i * 90 });
    });
  }
  const concepts = model
    .filter((c) => placed.has(c.id))
    .map((c) => {
      const at = placed.get(c.id)!;
      // in the branch, only the focused one shows the attributes (the drawing stays readable)
      const attributes = whole || c.id === focus?.id || (!focus && c.parentId === null) ? c.attributes : [];
      return { id: conceptId(c.id), name: c.name, root: c.parentId === null, x: at.x, y: at.y, attributes };
    });
  const relations = [];
  for (const c of model) {
    if (!placed.has(c.id)) continue;
    if (c.parentId !== null && placed.has(c.parentId))
      relations.push({ from: conceptId(c.parentId), to: conceptId(c.id), label: t('products.categories.contains') });
    for (const r of c.relations)
      if (placed.has(r.targetId)) relations.push({ from: conceptId(c.id), to: conceptId(r.targetId), label: RELATION_LABELS[r.kind] });
  }
  const positioned = !whole || model.every((c) => positions.has(conceptId(c.id)));
  return { concepts, relations, positioned };
}
