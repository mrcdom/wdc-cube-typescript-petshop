/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The category as the API sees it: the projections the resources fetch with, the bean → DTO conversion (and back,
 * for the writes) and the reads over the tree (the path of a category, a category and its descendants). The tree is
 * small (tens of categories): it is read whole, in one query, and walked here.
 */
import type { Category as CategoryDto } from 'petshop-shared-api';
import { Category, CategoryCriteria, fetchAll, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the attributes and the relations): what the API's `Category` has. */
// prettier-ignore
export function categoryRecordProjection(): Category {
  return {
    id:         PV.i64,
    parent:     { id: PV.i64 },
    name:       PV.str,
    attributes: PV.singletonList({ name: PV.str }),
    relations:  PV.singletonList({ kind: 'is_a', target: { id: PV.i64 } }),
  };
};

/** The API's record of a category bean (fetched with `categoryRecordProjection`). */
export function categoryOf(category: Category): CategoryDto {
  return {
    id: category.id!,
    parentId: category.parent?.id ?? null,
    name: category.name ?? '',
    attributes: (category.attributes ?? []).map((a) => a.name ?? ''),
    relations: (category.relations ?? []).map((r) => ({ kind: r.kind ?? 'is_a', targetId: r.target?.id ?? 0 })),
  };
}

/** A category bean from the API's record (for the writes). */
export function categoryBeanOf(category: CategoryDto): Category {
  const bean = new Category();
  bean.id = category.id;
  bean.parent = category.parentId === null ? {} : { id: category.parentId };
  bean.name = category.name;
  bean.attributes = category.attributes.map((name) => ({ name }));
  bean.relations = category.relations.map((r) => ({ kind: r.kind, target: { id: r.targetId } }));
  return bean;
}

/** The tree: each category's name and parent, by id (one query). */
export async function readCategoryTree(repo: PetshopRepo): Promise<Map<number, { name: string; parentId: number | null }>> {
  // prettier-ignore
  const all = await fetchAll(repo.categories, new CategoryCriteria()
    .withProjection({ id: PV.i64, name: PV.str, parent: { id: PV.i64 } }));

  return new Map(all.map((c) => [c.id!, { name: c.name ?? '', parentId: c.parent?.id ?? null }]));
}

/** The path of names from the root to the category (up to 10 levels), over the tree. */
export function pathIn(tree: ReadonlyMap<number, { name: string; parentId: number | null }>, categoryId: number): string[] {
  const names: string[] = [];
  let current = tree.get(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? undefined : tree.get(current.parentId);
  }
  return names;
}

/** Category path up to the root ("Alimentação › Ração para cães › ..."). */
export async function categoryPath(repo: PetshopRepo, categoryId: number): Promise<string[]> {
  return pathIn(await readCategoryTree(repo), categoryId);
}

/** Ids of the category and all its descendants, over the tree. */
export function descendantsIn(tree: ReadonlyMap<number, { name: string; parentId: number | null }>, categoryId: number): Set<number> {
  const ids = new Set([categoryId]);
  const all = [...tree];
  for (let grew = true; grew;) {
    grew = false;
    for (const [id, c] of all) {
      if (c.parentId === null || !ids.has(c.parentId) || ids.has(id)) continue;
      ids.add(id);
      grew = true;
    }
  }
  return ids;
}

/** Ids of the category and all its descendants. */
export async function categoryAndDescendants(repo: PetshopRepo, categoryId: number): Promise<Set<number>> {
  return descendantsIn(await readCategoryTree(repo), categoryId);
}
