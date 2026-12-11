/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /categories` on the server: the categories with the product count (its own and its descendants'), the count
 * cached until the products or the categories change.
 */
import { CategoryQuery } from 'petshop-shared-api';
import { CategoryCriteria, ProductCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { memo } from '../shared-data';

/** Ids of the category and its ancestors (up to 10 levels), through the id → parent map. */
function ancestors(parents: Map<number, number | null>, categoryId: number): number[] {
  const ids: number[] = [];
  for (let c: number | null | undefined = categoryId; c != null && parents.has(c) && ids.length < 10; c = parents.get(c)) ids.push(c);
  return ids;
}

export class CategoryQueryResource extends CategoryQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CategoryQuery.Outcome> {
    const d = this.deps.data;
    const counts = await memo(d, 'categories:contagem', [d.products, d.categories], async () => {
      const parents = new Map((await d.categories.list(new CategoryCriteria())).map((c) => [c.id, c.parentId]));
      const map = new Map<number, number>();
      for (const p of await d.products.list(new ProductCriteria())) for (const id of ancestors(parents, p.categoryId)) map.set(id, (map.get(id) ?? 0) + 1);
      return map;
    });
    return this.outcome({ categories: (await d.categories.list(new CategoryCriteria())).map((c) => ({ ...c, productCount: counts.get(c.id) ?? 0 })) });
  }
}
