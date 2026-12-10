/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Category } from 'petshop-shared-api';
import type { WithTranslations } from '../../data/localized';
import { columns, listColumns } from '../text';
import type { Leaf, Node } from './leaf';
import { RELATIONS } from './relations';
import { TREE } from './tree';

/** Categoria com a definição dos produtos da folha (só na geração). */
export type CategorySeed = WithTranslations<Category, 'name' | 'attributes'> & { leaf?: Leaf };

/** Gera as categorias (ids na ordem de percurso). */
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
  // as relações citam os nomes em português
  const byName = new Map(list.map((c) => [c.name_pt!, c]));
  for (const [from, kind, to] of RELATIONS) byName.get(from)!.relations.push({ kind, targetId: byName.get(to)!.id });
  return list;
}

/** Tira a definição de geração (só fica o registro do contrato). */
export function stripLeaf(categories: readonly CategorySeed[]): Category[] {
  return categories.map(({ leaf: _leaf, ...category }) => category);
}
