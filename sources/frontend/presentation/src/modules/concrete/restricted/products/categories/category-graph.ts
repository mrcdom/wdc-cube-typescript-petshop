/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O grafo que o editor de ontologia desenha, calculado do modelo, do foco, da vista escolhida e
 * das posições guardadas pelo leitor. Função pura: o presenter só compara e publica no scope.
 */
import { t } from '../../../../../i18n/i18n';
import type { Category } from '../../../../../domain/index';
import { conceptId, findCategory } from './category-model';
import { RELATION_LABELS, type CategoryGraph, type GraphView } from './product-categories.scope';

/** Posição de um conceito no desenho. */
export interface ConceptPosition {
  x: number;
  y: number;
}

/**
 * O grafo. No ramo, a vizinhança da categoria em foco (mãe, ela, filhas e destinos das relações),
 * em posições calculadas aqui (o desenho é sempre o mesmo para o mesmo foco); sem foco, as de
 * primeiro nível. No catálogo inteiro, as posições guardadas pelo leitor (ou o layout em árvore).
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
  if (view === 'tudo') {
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
      // no ramo, só a em foco mostra os atributos (o desenho fica legível)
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
