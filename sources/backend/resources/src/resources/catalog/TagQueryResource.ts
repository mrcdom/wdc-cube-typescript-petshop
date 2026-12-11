/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /tags` on the server: the tags in use, with the name in the request language and the count (cached until
 * the products change), from most to least used.
 */
import { TagQuery } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { TAG_LABELS } from 'petshop-backend-domain/seed/catalog';
import { textKey } from 'petshop-backend-domain/seed/text';
import { memo } from '../shared-data';

export class TagQueryResource extends TagQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<TagQuery.Outcome> {
    const d = this.deps.repo;
    const counts = await memo(d, 'tags', [d.products], async () => {
      const map = new Map<string, number>();
      for (const p of await d.products.list(new ProductCriteria())) for (const t of p.tags) map.set(t, (map.get(t) ?? 0) + 1);
      return map;
    });
    const tags = [...counts]
      .map(([tag, count]) => ({ tag, label: TAG_LABELS[tag]?.[textKey(d.context.locale)] ?? tag, count }))
      .sort((a, b) => b.count - a.count);
    return this.outcome({ tags });
  }
}
