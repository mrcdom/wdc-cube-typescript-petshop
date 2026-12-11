/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /categories` on the server: o corpo é o modelo inteiro (lista). Valida os campos, ids únicos, pais e destinos de
 * relação no modelo, sem ciclos e sem tirar categoria com produtos; apaga as que saíram e grava as demais.
 */
import { CategoryUpdate, type Category } from 'petshop-shared-api';
import { CategoryCriteria, ProductCriteria } from 'petshop-backend-domain';
import { badRequest } from '../../http';
import { BAD_JSON, fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, objects, oneOf, str, strs } from '../../validate';

/** O corpo como lista; senão, 400 (`request.badJson` se malformado ou vazio, `request.notList` se outro valor). */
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
    const { data } = this.deps;
    const categories = await this.#read(listBody(this.body));
    const ids = new Set(categories.map((c) => c.id));
    for (const c of await data.categories.list(new CategoryCriteria())) {
      if (!ids.has(c.id)) await data.categories.delete(new CategoryCriteria().categoryId().eq(c.id));
    }
    const saved: Category[] = [];
    for (const c of categories) saved.push(await data.categories.save(c));
    return this.outcome({ categories: saved });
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
      // sem ciclos
      const seen = new Set<number>();
      for (let p: number | null = c.id; p !== null; p = categories.find((x) => x.id === p)!.parentId) {
        if (seen.has(p)) throw fail(CategoryUpdate.Errors.Cycle, 'catalog.cycle', { name: c.name });
        seen.add(p);
      }
    }
    for (const product of await this.deps.data.products.list(new ProductCriteria())) {
      if (!ids.has(product.categoryId)) throw fail(CategoryUpdate.Errors.CategoryInUse, 'catalog.categoryInUse', { id: product.categoryId });
    }
    return categories;
  }
}
