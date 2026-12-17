/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** How deep the walk up the tree goes (a cycle, which the writes do not make, ends there). */
const MAX_DEPTH = 10;

/**
 * The top category of each category (the root of its path: itself for a root), by id, from each category's parent.
 * The analytics group the sale items by it (`PetshopAnalytics.saleCategoryTotals`), over SQL and over the index alike.
 */
export function categoryRoots(parents: ReadonlyMap<number, number | null>): Map<number, number> {
  const roots = new Map<number, number>();
  for (const id of parents.keys()) {
    let current = id;
    for (let depth = 0; depth < MAX_DEPTH; depth++) {
      const parent = parents.get(current);
      if (parent == null || !parents.has(parent)) break;
      current = parent;
    }
    roots.set(id, current);
  }
  return roots;
}
