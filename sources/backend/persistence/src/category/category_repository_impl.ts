/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The categories over SQL (a tree: the parent and the children), with their attributes (a translatable list) and
 * relations (child tables, in cascade) and the derived count of their own products.
 */
import { Category, CategoryCriteria, CategoryRepository, type CategoryAttribute, type CategoryRelation } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  CriterionTranslator,
  deleteFrom,
  diffChildren,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  sql,
  update,
  type ColumnSetter,
  type Condition,
  type Field,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { CORRELATED_JSON_DIALECT } from '../base/correlated_json_dialect';
import { SqlRepositoryBase, type TranslatedCollated, type TranslatedColumns } from '../base/sql_repository_base';
import { EN_PRODUCT } from '../product/en_product';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { CategoryAttributeMapping } from './category_attribute_mapping';
import { CategoryRelationMapping } from './category_relation_mapping';
import { EN_CATEGORY, SQ_CATEGORY, type EnCategory } from './en_category';
import { EN_CATEGORY_ATTRIBUTE, type EnCategoryAttribute } from './en_category_attribute';
import { EN_CATEGORY_RELATION, type EnCategoryRelation } from './en_category_relation';

const changed = Repository.changed;
const { translated } = SqlRepositoryBase;
const nameOf = (t: EnCategory): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];
/** The stored sort keys and search texts of the name's columns. */
const collatedNameOf = (t: EnCategory): TranslatedCollated => [
  { sort: t.NAME_SORT, search: t.NAME_SEARCH },
  { sort: t.NAME_PT_SORT, search: t.NAME_PT_SEARCH },
  { sort: t.NAME_IT_SORT, search: t.NAME_IT_SEARCH },
];
const attributeColumnsOf = (t: EnCategoryAttribute): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const attributesOf = (c: Category) => c.attributes?.map((a) => a.name);
const relationsOf = (c: Category) => c.relations?.map((r) => [r.kind, r.target?.id]);

/** The count of the category's own products (derived, read-only). */
function productCountExpr(t: EnCategory): Field<number> {
  const p = EN_PRODUCT.as(`${t.qualifier}_products`);
  return sql<number>`(${select(sql`count(*)::int`)
    .from(p)
    .where(p.CATEGORY_ID.eq(t.ID))})`;
}

export class CategoryRepositoryImpl extends SqlRepositoryBase<Category, CategoryCriteria, number> implements CategoryRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Category, EnCategory> = new JsonQueryBuilder<Category, EnCategory>()
    .setAlias('ca')
    .setBeanFactory(() => new Category())
    .setTableFactory((alias) => EN_CATEGORY.as(alias))
    .setDialect(CORRELATED_JSON_DIALECT)
    .setOrdering((t, criteria, ctx) => CategoryRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',           (t) => t.ID)
    .addStr('name',         (t, ctx) => translated(nameOf(t), ctx))
    // derived, read-only: the category's own products (not its descendants')
    .addI32('productCount', (t) => productCountExpr(t))
    .lazy((qb) => qb
      .addBeanField    ('parent',     CategoryRepositoryImpl,   (cq) => cq.child.ID.eq(cq.parent.PARENT_ID), (k) => k.addI64('id', (t) => t.PARENT_ID))
      .addBeanListField('attributes', CategoryAttributeMapping, (cq) => cq.where(cq.child.CATEGORY_ID.eq(cq.parent.ID), CategoryAttributeMapping.inLanguage(cq.child, cq.ctx)))
      .addBeanListField('relations',  CategoryRelationMapping,  (cq) => cq.child.CATEGORY_ID.eq(cq.parent.ID))
      .addBeanListField('children',   CategoryRepositoryImpl,   (cq) => cq.child.PARENT_ID.eq(cq.parent.ID))
      .addBeanListField('products',   ProductRepositoryImpl,    (cq) => cq.child.CATEGORY_ID.eq(cq.parent.ID)))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnCategory, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (criteria instanceof CategoryCriteria && criteria.orderBy) throw new InvalidRequestException(`categories: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of categories: the children, a product's category)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnCategory>): Condition {
    return cq.criteria instanceof CategoryCriteria ? CategoryRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnCategory, criteria: CategoryCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: CategoryRepository

  newProjection(): Category {
    return CategoryRepository.newProjection();
  }

  fetchById(id: number, projection?: Category | null): Promise<Category | null> {
    return CategoryRepository.fetchById(this, id, projection);
  }

  count(criteria: CategoryCriteria): Promise<number> {
    return this.countWhere(CategoryRepositoryImpl.QUERY, (t, ctx) => CategoryRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: CategoryCriteria, offset = 0, limit = 0): Promise<Category[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      CategoryRepositoryImpl.QUERY,
      projection,
      (t, ctx) => CategoryRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => CategoryRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(category: Category): Promise<boolean> {
    category.id ??= await nextval(this.executor, SQ_CATEGORY);
    const id = category.id;
    const step = insertInto(EN_CATEGORY).set(EN_CATEGORY.ID, id);
    if (category.parent?.id != null) step.set(EN_CATEGORY.PARENT_ID, category.parent.id);
    this.setTranslated(step, nameOf(EN_CATEGORY), category.name ?? '', true, collatedNameOf(EN_CATEGORY));
    const inserted = (await this.execute(step)) > 0;
    if (inserted) {
      // a new list counts for the default language too (the rules of localized.ts)
      const own = this.languageColumn(attributeColumnsOf(EN_CATEGORY_ATTRIBUTE));
      await this.insertChildren(
        EN_CATEGORY_ATTRIBUTE,
        (t) => t.CATEGORY_ID,
        id,
        category.attributes,
        (s, t, attribute: CategoryAttribute) => {
          s.set(t.NAME, attribute.name ?? '');
          if (own !== t.NAME) s.set(own, attribute.name ?? '');
        },
      );
      await this.insertChildren(EN_CATEGORY_RELATION, (t) => t.CATEGORY_ID, id, category.relations, setRelation);
    }
    return inserted;
  }

  async update(newBean: Category, oldBean?: Category | null, projection?: Category | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Category');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_CATEGORY).set(EN_CATEGORY.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (c) => c.parent?.id)) {
      step.set(EN_CATEGORY.PARENT_ID, newBean.parent?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.name)) {
      this.setTranslated(step, nameOf(EN_CATEGORY), newBean.name ?? '', false, collatedNameOf(EN_CATEGORY));
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(step.where(EN_CATEGORY.ID.eq(id)))) > 0;
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, attributesOf)) {
      await this.#rewriteAttributes(id, newBean.attributes ?? []);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, relationsOf)) {
      await this.replaceChildren(EN_CATEGORY_RELATION, (t) => t.CATEGORY_ID, id, newBean.relations, setRelation);
      updated = true;
    }
    return updated;
  }

  /**
   * Rewrites the request language's list of attributes, keeping the other languages' (each language has its own list,
   * by position): the stored rows with the language's column replaced (`diffChildren`: only that column is written);
   * the rows left empty in every language go.
   */
  async #rewriteAttributes(id: number, attributes: readonly CategoryAttribute[]): Promise<void> {
    const t = EN_CATEGORY_ATTRIBUTE;
    const columns = attributeColumnsOf(t);
    const own = this.languageColumn(columns);
    const rows = await select(t.POS, ...columns)
      .from(t)
      .where(t.CATEGORY_ID.eq(id))
      .orderBy([t.POS.asc()])
      .fetch(this.executor);
    const stored = rows.map((row) => columns.map((c) => (row[c.name] ?? null) as string | null));
    const ownAt = columns.indexOf(own);
    const size = Math.max(stored.length, attributes.length);
    const merged: (string | null)[][] = [];
    for (let i = 0; i < size; i++) {
      const row = [...(stored[i] ?? columns.map(() => null))];
      row[ownAt] = i < attributes.length ? (attributes[i]!.name ?? '') : null;
      merged.push(row);
    }
    while (merged.length > 0 && merged.at(-1)!.every((v) => v === null)) merged.pop();
    await diffChildren(this.executor, {
      table: t,
      ownerColumn: t.CATEGORY_ID,
      ownerKey: id,
      positionColumn: t.POS,
      oldItems: stored,
      newItems: merged,
      write: (row, values, old) => columns.forEach((c, i) => (old === undefined || old[i] !== values[i] ? row.set(c, values[i] ?? null) : undefined)),
    });
  }

  async delete(criteria: CategoryCriteria): Promise<number> {
    // categories go by any of their fields, but not by none: empty criteria would delete every category
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Category without any criterion');
    const keys = () =>
      select(EN_CATEGORY.ID)
        .from(EN_CATEGORY)
        .where(CategoryRepositoryImpl.conditions(EN_CATEGORY, criteria, this.queryContext()));
    // a category with products stays (the products would lose their category)
    const withProducts = await selectOne().from(EN_PRODUCT).where(EN_PRODUCT.CATEGORY_ID.in(keys())).limit(1).fetch(this.executor);
    if (withProducts.length > 0) throw new InvalidRequestException('delete of a Category with products');
    await this.deleteChildrenWhere(EN_CATEGORY_ATTRIBUTE, (t) => t.CATEGORY_ID, keys());
    await this.deleteChildrenWhere(EN_CATEGORY_RELATION, (t) => t.CATEGORY_ID, keys());
    return this.execute(deleteFrom(EN_CATEGORY).where(CategoryRepositoryImpl.conditions(EN_CATEGORY, criteria, this.queryContext())));
  }
}

/** A relation's columns. */
function setRelation(step: ColumnSetter, t: EnCategoryRelation, relation: CategoryRelation): void {
  step.set(t.KIND, relation.kind ?? null).set(t.TARGET_ID, relation.target?.id ?? null);
}

/** The categories' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnCategory,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: CategoryCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.categoryId()),
      CriterionTranslator.translate(t.PARENT_ID, criteria.parentId()),
      CriterionTranslator.anyOf(criteria.anyOf() as CategoryCriteria[], (group) => this.apply(group)),
    ]);
  }
}
