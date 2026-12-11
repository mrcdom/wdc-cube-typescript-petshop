/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pure operations on the working copy of the category model: each returns a new model
 * (or a value) and does not touch the scope; whoever keeps the result and redraws is the presenter.
 */
import type { Category } from '../../../../../domain/index';
import type { RelationKind } from './product-categories.scope';

/**
 * Id of the concept in the drawing: `c` + category id. The bare number would collide with the cells "0" and "1"
 * that maxGraph reserves (root and layer).
 */
export const conceptId = (id: number): string => `c${id}`;

/** The category id of a concept (`c12` → 12), or `undefined`. */
export const categoryIdOf = (concept: string): number | undefined => (/^c\d+$/.test(concept) ? Number(concept.slice(1)) : undefined);

/** The category with id `id`, or `undefined`. */
export function findCategory(model: readonly Category[], id: number | null | undefined): Category | undefined {
  return id === null || id === undefined ? undefined : model.find((c) => c.id === id);
}

/** The model with `category` in place of the one with the same id. */
export function replaceCategory(model: readonly Category[], category: Category): Category[] {
  return model.map((c) => (c.id === category.id ? category : c));
}

/** The ids of all descendants of `id`. */
export function descendantsOf(model: readonly Category[], id: number): Set<number> {
  const ids = new Set<number>();
  for (let grew = true; grew;) {
    grew = false;
    for (const c of model) {
      if (c.parentId !== null && (c.parentId === id || ids.has(c.parentId)) && !ids.has(c.id)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Can `id` get `parentId` as parent without forming a cycle? (`null` is root). */
export function canReparent(model: readonly Category[], id: number, parentId: number | null): boolean {
  return parentId === null || !descendantsOf(model, id).has(parentId);
}

/** The model without the category `id` and without the relations that pointed to it. */
export function removeCategory(model: readonly Category[], id: number): Category[] {
  return model.filter((c) => c.id !== id).map((c) => ({ ...c, relations: c.relations.filter((r) => r.targetId !== id) }));
}

/** The next free id (the largest + 1). */
export function nextCategoryId(model: readonly Category[]): number {
  return model.reduce((max, c) => Math.max(max, c.id), 0) + 1;
}

/** The category without the relation `kind` → `targetId`. */
export function withoutRelation(category: Category, kind: RelationKind, targetId: number): Category {
  return { ...category, relations: category.relations.filter((r) => !(r.kind === kind && r.targetId === targetId)) };
}

/** The typed attributes (one per line): trimmed, without empty ones or repeats, at most 20. */
export function parseAttributes(text: string): string[] {
  return [
    ...new Set(
      text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ].slice(0, 20);
}

/** The typed name, trimmed and limited to 60 characters. */
export function cleanCategoryName(label: string): string {
  return label.trim().slice(0, 60);
}
