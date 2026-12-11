/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /categories` on the server: the body is the whole model (a list). Validates the fields, unique ids, parents and
 * relation targets within the model, no cycles and no removal of a category with products; deletes the removed ones
 * and saves the rest.
 */
import { CategoryUpdate, type Category } from 'petshop-shared-api';
import { CategoryCriteria, fetchAll, fetchOne, ProductCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { badRequest } from '../../http';
import { BAD_JSON, fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, objects, oneOf, str, strs } from '../../validate';
import { categoryBeanOf, categoryOf, categoryRecordProjection } from '../shared-data';

const PV = ProjectionValues.INSTANCE;

/** The body as a list; otherwise, 400 (`request.badJson` if malformed or empty, `request.notList` for another value). */
function listBody(body: unknown): unknown[] {
  if (body === undefined || body === BAD_JSON) throw badRequest('request.badJson');
  if (!Array.isArray(body)) throw badRequest('request.notList');
  return body;
}

export class CategoryUpdateResource extends CategoryUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CategoryUpdate.Outcome> {
    const { repo } = this.deps;
    const categories = await this.#read(listBody(this.body));
    const ids = new Set(categories.map((c) => c.id));
    // prettier-ignore
    const before = await fetchAll(repo.categories, new CategoryCriteria()
      .withProjection(categoryRecordProjection()));
    const stored = new Map(before.map((c) => [c.id!, c]));
    for (const id of stored.keys()) {
      if (!ids.has(id)) await repo.categories.delete(new CategoryCriteria().categoryId().eq(id));
    }
    for (const c of categories) {
      const old = stored.get(c.id);
      if (old) await repo.categories.update(categoryBeanOf(c), old, categoryRecordProjection());
      else await repo.categories.insert(categoryBeanOf(c));
    }
    // the model as stored, in the body's order
    // prettier-ignore
    const saved = await fetchAll(repo.categories, new CategoryCriteria()
      .categoryId().in([...ids])
      .withProjection(categoryRecordProjection()));
    const byId = new Map(saved.map((c) => [c.id!, categoryOf(c)]));
    return this.outcome({ categories: categories.map((c) => byId.get(c.id)!) });
  }

  async #read(list: unknown[]): Promise<Category[]> {
    const categories = objects({ list }, 'list', { label: 'categories' }).map((o) => ({
      id: int(o, 'id', { label: 'id', min: 1 }),
      parentId: o['parentId'] === null ? null : int(o, 'parentId', { label: 'parentCategory' }),
      name: str(o, 'name', { label: 'name', max: 60 }),
      attributes: strs(o, 'attributes', { label: 'attributes', required: false }) ?? [],
      relations: objects(o, 'relations', { label: 'relations', required: false }).map((r) => ({
        kind: oneOf(r, 'kind', ['is_a', 'compatible_with'] as const, { label: 'relationKind' }),
        targetId: int(r, 'targetId', { label: 'destination' }),
      })),
    }));
    const ids = new Set(categories.map((c) => c.id));
    if (ids.size !== categories.length) throw fail(CategoryUpdate.Errors.CategoryIdsRepeated, 'catalog.categoryIdsRepeated');
    for (const c of categories) {
      if (c.parentId !== null && !ids.has(c.parentId)) throw fail(CategoryUpdate.Errors.ParentMissing, 'catalog.parentMissing', { id: c.parentId });
      for (const r of c.relations) if (!ids.has(r.targetId)) throw fail(CategoryUpdate.Errors.RelationMissing, 'catalog.relationMissing', { id: r.targetId });
      // no cycles
      const seen = new Set<number>();
      for (let p: number | null = c.id; p !== null; p = categories.find((x) => x.id === p)!.parentId) {
        if (seen.has(p)) throw fail(CategoryUpdate.Errors.Cycle, 'catalog.cycle', { name: c.name });
        seen.add(p);
      }
    }
    // the first product (by key) of a category the model removes
    // prettier-ignore
    const used = await fetchAll(this.deps.repo.categories, new CategoryCriteria()
      .withProjection({ id: PV.i64, productCount: PV.i32 }));
    const removed = used.filter((c) => !ids.has(c.id!) && (c.productCount ?? 0) > 0).map((c) => c.id!);
    if (removed.length > 0) {
      // prettier-ignore
      const product = await fetchOne(this.deps.repo.products, new ProductCriteria()
        .categoryId().in(removed)
        .withProjection({ id: PV.i64, category: { id: PV.i64 } }));
      if (product) throw fail(CategoryUpdate.Errors.CategoryInUse, 'catalog.categoryInUse', { id: product.category!.id! });
    }

    return categories;
  }
}
