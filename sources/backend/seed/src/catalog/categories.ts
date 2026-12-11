/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Category } from 'petshop-shared-api';
import type { WithTranslations } from 'petshop-backend-domain';
import { columns, listColumns } from '../text';
import type { Leaf, Node } from './leaf';
import { RELATIONS } from './relations';
import { TREE } from './tree';

/** Category with the definition of the leaf's products (generation only). */
export type CategorySeed = WithTranslations<Category, 'name' | 'attributes'> & { leaf?: Leaf };

/** Generates the categories (ids in traversal order). */
export function generateCategories(): Category[] {
  const list: CategorySeed[] = [];
  const walk = (nodes: Node[], parentId: number | null) => {
    for (const node of nodes) {
      const category: CategorySeed = {
        id: list.length + 1,
        parentId,
        ...columns('name', node.name),
        ...listColumns('attributes', node.attributes ?? []),
        relations: [],
      };
      if (node.leaf) category.leaf = node.leaf;
      list.push(category);
      if (node.children) walk(node.children, category.id);
    }
  };
  walk(TREE, null);
  // the relations refer to the Portuguese names
  const byName = new Map(list.map((c) => [c.name_pt!, c]));
  for (const [from, kind, to] of RELATIONS) byName.get(from)!.relations.push({ kind, targetId: byName.get(to)!.id });
  return list;
}

/** Strips the generation definition (only the contract record remains). */
export function stripLeaf(categories: readonly CategorySeed[]): Category[] {
  return categories.map(({ leaf: _leaf, ...category }) => category);
}
