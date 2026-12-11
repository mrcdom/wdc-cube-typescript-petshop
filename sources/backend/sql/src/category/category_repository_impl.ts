/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The categories over SQL (a tree: the parent and the children), with their attributes (a translatable list) and
 * relations (child tables, in cascade) and the derived count of their own products.
 */
import { Category, CategoryCriteria, CategoryRepository, type CategoryAttribute, type CategoryRelation } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  sql,
  update,
  type Column,
  type Condition,
  type Field,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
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
  static readonly QUERY: JsonQuery<Category, EnCategory> = new JsonQueryBuilder<Category, EnCategory>()
    .setAlias('ca')
    .setBeanFactory(() => new Category())
    .setTableFactory((alias) => EN_CATEGORY.as(alias))
    .setOrdering((t, criteria) => CategoryRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => translated(nameOf(t)),
    )
    // derived, read-only: the category's own products (not its descendants')
    .addI32(
      'productCount',
      (b) => b.productCount,
      (b, v) => (b.productCount = v),
      (t) => productCountExpr(t),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'parent',
        (b) => b.parent,
        (b, v) => (b.parent = v),
        CategoryRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PARENT_ID), CategoryRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PARENT_ID),
      );
      qb.addBeanListField(
        'attributes',
        (b) => b.attributes,
        (b, v) => (b.attributes = v),
        CategoryAttributeMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().CATEGORY_ID.eq(cq.getSuperTable().ID), CategoryAttributeMapping.inLanguage(cq.getChildTable())),
      );
      qb.addBeanListField(
        'relations',
        (b) => b.relations,
        (b, v) => (b.relations = v),
        CategoryRelationMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().CATEGORY_ID.eq(cq.getSuperTable().ID)),
      );
      qb.addBeanListField(
        'children',
        (b) => b.children,
        (b, v) => (b.children = v),
        CategoryRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().PARENT_ID.eq(cq.getSuperTable().ID), CategoryRepositoryImpl.applyConditions(cq)),
      );
      qb.addBeanListField(
        'products',
        (b) => b.products,
        (b, v) => (b.products = v),
        ProductRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().CATEGORY_ID.eq(cq.getSuperTable().ID), ProductRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnCategory, criteria: unknown): SortField[] {
    if (criteria instanceof CategoryCriteria && criteria.orderBy) throw new InvalidRequestException(`categories: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of categories: the children, a product's category)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnCategory>): Condition {
    return cq.criteria instanceof CategoryCriteria ? CategoryRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnCategory, criteria: CategoryCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: CategoryRepository

  newProjection(): Category {
    return CategoryRepository.newProjection();
  }

  fetchById(id: number, projection?: Category | null): Promise<Category | null> {
    return CategoryRepository.fetchById(this, id, projection);
  }

  count(criteria: CategoryCriteria): Promise<number> {
    return this.countWhere(EN_CATEGORY, (t) => CategoryRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: CategoryCriteria, offset = 0, limit = 0): Promise<Category[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(CategoryRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => CategoryRepositoryImpl.conditions(x, criteria),
        (x) => CategoryRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(category: Category): Promise<boolean> {
    category.id ??= await nextval(this.executor, SQ_CATEGORY);
    const id = category.id;
    const step = insertInto(EN_CATEGORY).set(EN_CATEGORY.ID, id);
    if (category.parent?.id != null) step.set(EN_CATEGORY.PARENT_ID, category.parent.id);
    this.setTranslated(step, nameOf(EN_CATEGORY), category.name ?? '', true);
    const inserted = (await this.execute(() => step)) > 0;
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
      this.setTranslated(step, nameOf(EN_CATEGORY), newBean.name ?? '', false);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_CATEGORY.ID.eq(id)))) > 0;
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
   * by position): the stored rows with the language's column replaced; the rows left empty in every language go.
   */
  async #rewriteAttributes(id: number, attributes: readonly CategoryAttribute[]): Promise<void> {
    const t = EN_CATEGORY_ATTRIBUTE;
    const columns = attributeColumnsOf(t);
    const own = this.languageColumn(columns);
    const statement = this.render(() =>
      select(t.POS, ...columns)
        .from(t)
        .where(t.CATEGORY_ID.eq(id))
        .orderBy([t.POS.asc()]),
    );
    const { rows } = await this.executor.query(statement.sql, statement.params);
    const stored = rows.map((row) => columns.map((c) => (row[c.name] ?? null) as string | null));
    const ownAt = columns.indexOf(own);
    const size = Math.max(stored.length, attributes.length);
    const merged: (string | null)[][] = [];
    for (let i = 0; i < size; i++) {
      const row = stored[i] ?? columns.map(() => null);
      row[ownAt] = i < attributes.length ? (attributes[i]!.name ?? '') : null;
      merged.push(row);
    }
    while (merged.length > 0 && merged.at(-1)!.every((v) => v === null)) merged.pop();
    await this.replaceChildren(
      t,
      (x) => x.CATEGORY_ID,
      id,
      merged,
      (s, x, values) => {
        attributeColumnsOf(x).forEach((c: Column<string>, i) => s.set(c, values[i] ?? null));
      },
    );
  }

  async delete(criteria: CategoryCriteria): Promise<number> {
    // categories go by any of their fields, but not by none: empty criteria would delete every category
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Category without any criterion');
    const keys = () => select(EN_CATEGORY.ID).from(EN_CATEGORY).where(CategoryRepositoryImpl.conditions(EN_CATEGORY, criteria));
    // a category with products stays (the products would lose their category)
    const statement = this.render(() => selectOne().from(EN_PRODUCT).where(EN_PRODUCT.CATEGORY_ID.in(keys())).limit(1));
    if ((await this.executor.query(statement.sql, statement.params)).rows.length > 0) throw new InvalidRequestException('delete of a Category with products');
    await this.deleteChildrenWhere(EN_CATEGORY_ATTRIBUTE, (t) => t.CATEGORY_ID, keys);
    await this.deleteChildrenWhere(EN_CATEGORY_RELATION, (t) => t.CATEGORY_ID, keys);
    return this.execute(() => deleteFrom(EN_CATEGORY).where(CategoryRepositoryImpl.conditions(EN_CATEGORY, criteria)));
  }
}

/** A relation's columns. */
function setRelation(step: Insert, t: EnCategoryRelation, relation: CategoryRelation): void {
  step.set(t.KIND, relation.kind ?? null).set(t.TARGET_ID, relation.target?.id ?? null);
}

/** The categories' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnCategory) {}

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
