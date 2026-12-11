/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The categories in memory (a tree: the parent and the children), with their attributes (a translatable list) and
 * relations (child tables, in cascade) and the derived count of their own products.
 */
import { Category, CategoryCriteria, CategoryRepository, columnOf, type CategoryRelation, type ChildRow, type VersionStamp } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { diffChildren, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { tableIndex } from '../base/table_index';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import type { StoredRow } from '../tables';
import { CategoryAttributeMapping } from './category_attribute_mapping';
import { CategoryRelationMapping } from './category_relation_mapping';

type CategoryRow = StoredRow<'categories'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const attributesOf = (c: Category) => c.attributes?.map((a) => a.name);
const relationsOf = (c: Category) => c.relations?.map((r) => [r.kind, r.target?.id]);
const relationRow = (relation: CategoryRelation) => ({ kind: relation.kind ?? null, targetId: relation.target?.id ?? null });

/** The products' category (the index of the product count and of the delete guard). */
const categoryOfProduct = (r: StoredRow<'products'>) => r.categoryId;

export class CategoryRepositoryImpl extends MemoryRepositoryBase<Category, CategoryCriteria, number> implements CategoryRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Category, CategoryRow> = new MemoryQueryBuilder<Category, CategoryRow>()
    .setBeanFactory(() => new Category())
    .setTable((ctx) => ctx.ambient.db.tables.categories)
    .setOrdering((criteria) => CategoryRepositoryImpl.orderingOf(criteria))
    .addI64('id',           (r) => r.id)
    .addStr('name',         (r, ctx) => translated(r, 'name', ctx))
    // derived, read-only: the category's own products (not its descendants')
    .addI32('productCount', (r, ctx) => tableIndex(ctx.ambient.db.tables.products, categoryOfProduct).get(r.id).length)
    .lazy((qb) => qb
      .addBeanField    ('parent',     CategoryRepositoryImpl.QUERY,   { parent: (r) => r.parentId, child: (r) => r.id },   CategoryRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.parentId))
      .addBeanListField('attributes', CategoryAttributeMapping.QUERY, { parent: (r) => r.id, child: (r) => r['categoryId'] })
      .addBeanListField('relations',  CategoryRelationMapping.QUERY,  { parent: (r) => r.id, child: (r) => r['categoryId'] })
      .addBeanListField('children',   CategoryRepositoryImpl.QUERY,   { parent: (r) => r.id, child: (r) => r.parentId },   CategoryRepositoryImpl.QUERY.applyConditions)
      .addBeanListField('products',   ProductRepositoryImpl.QUERY,    { parent: (r) => r.id, child: (r) => r.categoryId }, ProductRepositoryImpl.QUERY.applyConditions))
    .lazy((qb) => CategoryRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<CategoryRow>[] {
    if (criteria instanceof CategoryCriteria && criteria.orderBy) throw new InvalidRequestException(`categories: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of categories filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Category, CategoryRow>): void {
    qb.addKeyCriterion('categoryId', (r) => r.id).addCriterion('parentId', (r) => r.parentId);
  }

  // :: CategoryRepository

  newProjection(): Category {
    return CategoryRepository.newProjection();
  }

  fetchById(id: number, projection?: Category | null): Promise<Category | null> {
    return CategoryRepository.fetchById(this, id, projection);
  }

  async count(criteria: CategoryCriteria): Promise<number> {
    return CategoryRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: CategoryCriteria, offset = 0, limit = 0): Promise<Category[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return CategoryRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  /** The version stamp of the categories and their lists (the caches of the resources, `memo`). */
  version(): VersionStamp {
    const table = this.db.tables.categories;
    return { owner: table, version: table.version + this.db.child('category_attributes').version + this.db.child('category_relations').version };
  }

  async insert(category: Category): Promise<boolean> {
    const table = this.db.tables.categories;
    category.id ??= table.nextId();
    const row: Record<string, unknown> = { id: category.id, parentId: category.parent?.id ?? null };
    this.setTranslated(row, 'name', category.name ?? '', true);
    table.insert(row as unknown as CategoryRow);
    // a new list counts for the default language too (the rules of localized.ts)
    this.insertChildren(this.db.child('category_attributes'), 'categoryId', category.id, category.attributes, (attribute) => {
      const item: ChildRow = {};
      this.setTranslated(item, 'name', attribute.name ?? '', true);
      return item;
    });
    this.insertChildren(this.db.child('category_relations'), 'categoryId', category.id, category.relations, relationRow);
    return true;
  }

  async update(newBean: Category, oldBean?: Category | null, projection?: Category | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Category');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.categories.has(id)) return false;
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (c) => c.parent?.id)) changes['parentId'] = newBean.parent?.id ?? null;
    if (changed(newBean, oldBean, projection, (c) => c.name)) this.setTranslated(changes, 'name', newBean.name ?? '', false);
    let updated = Object.keys(changes).length > 0 && this.db.tables.categories.patch(id, changes as Partial<CategoryRow>);
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, attributesOf)) {
      this.#rewriteAttributes(
        id,
        (newBean.attributes ?? []).map((a) => a.name ?? ''),
      );
      updated = true;
    }
    if (changed(newBean, oldBean, projection, relationsOf)) {
      this.replaceChildren(this.db.child('category_relations'), 'categoryId', id, newBean.relations, relationRow);
      updated = true;
    }
    return updated;
  }

  /**
   * Rewrites the request language's list of attributes, keeping the other languages' (each language has its own list,
   * by position): the stored rows with the language's column replaced (`diffChildren`: only the changed positions are
   * written); the rows left empty in every language go.
   */
  #rewriteAttributes(id: number, names: readonly string[]): void {
    const table = this.db.child('category_attributes');
    const column = columnOf('name', this.locale);
    const columns = ['name', columnOf('name', 'pt-BR'), columnOf('name', 'it-IT')];
    const stored = table.filter((r) => r['categoryId'] === id).sort((a, b) => (a['pos'] as number) - (b['pos'] as number));
    const size = Math.max(stored.length, names.length);
    const merged: Record<string, unknown>[] = [];
    for (let i = 0; i < size; i++) {
      const row: Record<string, unknown> = {};
      for (const c of columns) row[c] = stored[i]?.[c] ?? null;
      row[column] = i < names.length ? names[i] : null;
      merged.push(row);
    }
    while (merged.length > 0 && columns.every((c) => merged.at(-1)![c] === null)) merged.pop();
    diffChildren({ table, oldRows: stored, newItems: merged, write: (row, i) => ({ ...row, categoryId: id, pos: i + 1 }) });
  }

  async delete(criteria: CategoryCriteria): Promise<number> {
    // categories go by any of their fields, but not by none: empty criteria would delete every category
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Category without any criterion');
    const ids = CategoryRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    // a category with products stays (the products would lose their category)
    const products = tableIndex(this.db.tables.products, categoryOfProduct);
    if (ids.some((id) => products.get(id).length > 0)) throw new InvalidRequestException('delete of a Category with products');
    this.deleteChildren(this.db.child('category_attributes'), 'categoryId', ids);
    this.deleteChildren(this.db.child('category_relations'), 'categoryId', ids);
    for (const id of ids) this.db.tables.categories.delete(id);
    return ids.length;
  }
}
