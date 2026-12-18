/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list over the index (`PetshopRepo.productList` when the backend has a search side): the criteria,
 * the order and the slices of `ProductRepositoryImpl`, with its answers, over the documents read in the request's
 * language (`productEntries`).
 *
 * - The stock of a unit (`ProductCriteria.stockOf`) is that unit's element of the nested `levels` (every unit has one):
 *   its status and alert by a `nested` query, its quantity ordered by a nested sort; of every unit, the stored totals.
 * - The texts order by their sort keys (code points, as SQL's `COLLATE "C"`), an absent key last ascending and first
 *   descending (SQL's `NULL`); every order ends with the id.
 * - The search: each word, folded (`Words.fold`), inside the folded name, SKU, EAN or category name
 *   (`containingFolded` on their `fold` subfields), as SQL's `strpos` over the generated search texts.
 * - The index answers the keys of the slice and the total; the rows come from SQL by key (`rowsByKey`), with the
 *   projection asked for and the criteria's unit (`stockOf`), as the SQL repository reads them.
 * - A slice past the last product answers nothing, as SQL does, also where it would end past the index's window (the
 *   list's page past the last: the total first, then the last page).
 */
import {
  fetchAll,
  Product,
  PRODUCT_DISTINCT_FIELDS,
  ProductCriteria,
  productOrderTerms,
  type ProductDistinctField,
  type ProductListRepository,
  type ProductOrderField,
  type ProductPanel,
  type ProductPanelAsk,
  type ProductRepository,
  type CountGroup,
} from 'petshop-backend-domain';
import {
  InvalidRequestException,
  ProjectionValues,
  RowCap,
  TextCriterion,
  Words,
  type Counted,
  type DistinctValues,
  type DistinctValuesOptions,
} from 'wdc-persistence-domain';
import { countEachOver } from '../count_each';
import { EsCriterionTranslator as T, type DocDistinctField, type DocQuery, type DocSort, type EsQuery } from 'wdc-persistence-elastic';
import { PRODUCTS_MAX_RESULT_WINDOW } from './product_documents';
import type { ProductEntry } from './product_entry';
import { asksKeyOnly, rowsByKey } from '../rows_by_key';

const PV = ProjectionValues.INSTANCE;

/** How many values of the totals' `status` a panel reads: its three, and room. */
const STATUS_LIMIT = 10;

export class ProductSearchRepository implements ProductListRepository {
  constructor(
    readonly entries: DocQuery<ProductEntry>,
    /** The request's SQL repository: the rows by key. */
    readonly rows: ProductRepository,
  ) {}

  count(criteria: ProductCriteria): Promise<number> {
    return this.entries.fetchCount(this.#where(criteria));
  }

  /**
   * The count of each case with the criteria (`countEachOver`): by `stockStatus`, of every unit, one aggregate over the
   * totals' status; of a unit, one count per case (its status is an element of the nested levels: no faster grouped).
   */
  countEach<K extends string>(criteria: ProductCriteria, cases: { readonly [P in K]: ProductCriteria }, group?: CountGroup): Promise<Record<K, number>> {
    const conditions = Object.fromEntries(Object.entries<ProductCriteria>(cases).map(([key, which]) => [key, this.#where(which)])) as Record<K, EsQuery | null>;
    const totals = group === 'stockStatus' && criteria?.stockUnitId == null;
    return countEachOver(this.entries, this.#where(criteria), conditions, totals ? 'status' : undefined);
  }

  async fetch(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Product[]> {
    if (this.#pastWindow(offset, limit) && offset >= (await this.count(criteria))) return [];
    // prettier-ignore
    const keys = await this.entries.fetch({ id: PV.i64 }, this.#where(criteria), {
      orderBy: this.#order(criteria),
      offset,
      limit:   RowCap.queryLimit(offset, limit),
    });
    return this.#rowsOf(RowCap.fetched(limit, keys), criteria);
  }

  async fetchAndCount(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Counted<Product>> {
    if (this.#pastWindow(offset, limit)) {
      const totalItems = await this.count(criteria);
      if (offset >= totalItems) return { items: [], totalItems };
    }
    // prettier-ignore
    const { items, totalItems } = await this.entries.fetchAndCount({ id: PV.i64 }, this.#where(criteria), {
      orderBy: this.#order(criteria),
      offset,
      limit:   RowCap.queryLimit(offset, limit),
    });
    return { items: await this.#rowsOf(RowCap.fetched(limit, [...items]), criteria), totalItems };
  }

  /** The rows of the keys the index answered, in its order: from SQL, with the projection and the unit asked for. */
  #rowsOf(keys: readonly ProductEntry[], criteria: ProductCriteria | null | undefined): Promise<Product[]> {
    const ids = keys.map((entry) => entry.id!);
    const projection = criteria?.projection;
    if (asksKeyOnly(projection)) return Promise.resolve(ids.map((id) => Object.assign(new Product(), { id })));
    return rowsByKey(ids, (step) =>
      // prettier-ignore
      fetchAll(this.rows, new ProductCriteria()
        .productId().in([...step])
        .stockOf(criteria?.stockUnitId)
        .withProjection(projection ?? undefined)),
    );
  }

  /**
   * The domains of the list's panel and search box: the framework's `distinctValues` over the documents in the
   * language (`categoryId`, each tag of `tags`, the `name` and the `sku`, those two by a text on their `fold`
   * subfields), with the answers of `DistinctValuesRule`, as SQL gives them.
   */
  async distinctValues(field: string, criteria: ProductCriteria | null | undefined, options: DistinctValuesOptions): Promise<DistinctValues> {
    if (!PRODUCT_DISTINCT_FIELDS.includes(field as ProductDistinctField)) {
      throw new InvalidRequestException(`distinct values of products.${field}: only ${PRODUCT_DISTINCT_FIELDS.join(', ')}`);
    }
    if (field === 'categoryId' && options.text !== undefined) {
      throw new InvalidRequestException('distinct values of products.categoryId by a text need a text field');
    }
    const { values, more } = await this.entries.distinctValues(field as ProductDistinctField, this.#where(criteria), options);
    return { values: values.map(({ value, count }) => ({ value, count })), more };
  }

  /**
   * The panel's reads under one criteria in one search (`distinctValuesOf`): each field's values and, by `stockStatus`
   * of every unit, the totals' `status` among them — the criteria's documents matched once (on Orama, a folded
   * `*text*` search read again by each aggregate cost as much as the aggregate: docs/search.md). The cases of a unit
   * (its level's status) or of no group: counted (`countEach`), side by side.
   */
  async panelOf<F extends ProductDistinctField, K extends string>(criteria: ProductCriteria, ask: ProductPanelAsk<F, K>): Promise<ProductPanel<F, K>> {
    for (const field of ask.fields) {
      if (!PRODUCT_DISTINCT_FIELDS.includes(field))
        throw new InvalidRequestException(`distinct values of products.${field}: only ${PRODUCT_DISTINCT_FIELDS.join(', ')}`);
    }
    const keys = Object.keys(ask.cases) as K[];
    const totals = ask.group === 'stockStatus' && criteria?.stockUnitId == null && keys.length > 0;
    const fields: (ProductDistinctField | DocDistinctField<ProductEntry>)[] = [...ask.fields];
    if (totals) fields.push({ field: 'status', limit: STATUS_LIMIT, blank: false });
    const [read, counted] = await Promise.all([
      fields.length === 0 ? ({} as Record<string, DistinctValues>) : this.entries.distinctValuesOf(fields, this.#where(criteria), ask.options),
      totals ? undefined : this.countEach(criteria, ask.cases, ask.group),
    ]);
    const answer = (name: string): DistinctValues => {
      const { values, more } = read[name] ?? { values: [], more: false };
      return { values: values.map(({ value, count }) => ({ value, count })), more };
    };
    const statuses = totals ? new Map(answer('status').values.map((v) => [String(v.value), v.count])) : undefined;
    return {
      values: Object.fromEntries(ask.fields.map((field) => [field, answer(field)])) as Record<F, DistinctValues>,
      counts: counted ?? (Object.fromEntries(keys.map((key) => [key, statuses!.get(key) ?? 0])) as Record<K, number>),
    };
  }

  /** Whether the slice ends past the index's window (the engine refuses it). */
  #pastWindow(offset: number, limit: number): boolean {
    return offset + RowCap.queryLimit(offset, limit) > PRODUCTS_MAX_RESULT_WINDOW;
  }

  #where(criteria: ProductCriteria | null | undefined): EsQuery | null {
    return new ApplyConditions(this.entries, criteria?.stockUnitId).apply(criteria);
  }

  /** The requested order (`PRODUCT_ORDER_FIELDS` terms), the id breaking the ties (the mapping adds it); none: by id. */
  #order(criteria: ProductCriteria | null | undefined): DocSort[] {
    if (!criteria?.orderBy) return [this.entries.field('id').asc()];
    return productOrderTerms(criteria.orderBy).map(({ field, desc }) => this.#sortOf(field, desc, criteria.stockUnitId));
  }

  /** The sort of a field: its sort key for a text, the unit's level (0 without one) or the totals for the stock; `id` itself. */
  #sortOf(field: ProductOrderField, desc: boolean, unitId: number | undefined): DocSort {
    const f = (name: keyof ProductEntry & string) => (desc ? this.entries.field(name).desc() : this.entries.field(name).asc());
    switch (field) {
      case 'sku':
        return f('skuSort');
      case 'name':
        return f('nameSort');
      case 'categoryName':
        return f('categorySort');
      case 'supplierName':
        return f('supplierSort');
      case 'price':
        return f('price');
      case 'cost':
        return f('cost');
      case 'active':
        return f('active');
      case 'stock': {
        if (unitId === undefined) return f('stockTotal');
        const levels = this.entries.nested('levels');
        const options = { where: ofUnit(this.entries, unitId), mode: 'sum', missing: 0 } as const;
        return desc ? levels.desc('quantity', options) : levels.asc('quantity', options);
      }
      default:
        return f('id');
    }
  }
}

/** The unit's element of the levels. */
function ofUnit(entries: DocQuery<ProductEntry>, unitId: number): EsQuery {
  return { term: { [entries.nested('levels').field('unitId').exact]: unitId } };
}

/** The products' criteria → a query over the documents of a language. */
class ApplyConditions {
  constructor(
    readonly entries: DocQuery<ProductEntry>,
    /** The unit of the stock criteria (the top criteria's, as SQL's query ambient: also for the `anyOf` groups). */
    readonly unitId: number | undefined,
  ) {}

  apply(criteria: ProductCriteria | null | undefined): EsQuery | null {
    if (criteria == null) return null;
    const f = (name: keyof ProductEntry & string) => this.entries.field(name);
    return T.and([
      T.translate(f('id'), criteria.productId()),
      T.translate(f('categoryId'), criteria.categoryId()),
      T.translate(f('supplierId'), criteria.supplierId()),
      T.translate(f('sku'), criteria.sku()),
      T.translate(f('ean'), criteria.ean()),
      // the name in the request's language (as it reads)
      T.translate(f('name'), criteria.name()),
      T.translate(f('active'), criteria.active()),
      T.translate(f('price'), criteria.price()),
      this.tags(criteria.tags()),
      this.search(criteria.search()),
      this.stock(criteria),
      T.anyOf(criteria.anyOf() as ProductCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Each requested tag in the list, all of them (`or()`: any). */
  tags(criterion: ReturnType<ProductCriteria['tags']>): EsQuery | null {
    if (!criterion.isSet()) return null;
    const exact = this.entries.field('tags').exact;
    const each = criterion.values().map((tag) => ({ term: { [exact]: tag } }));
    return criterion.disjunctive() ? T.or(each) : T.and(each);
  }

  /** Each word inside the folded name (in the language), SKU, EAN or category name (in the language); all of them (`or()`: any). */
  search(criterion: ReturnType<ProductCriteria['search']>): EsQuery | null {
    if (!criterion.isSet()) return null;
    const each = criterion.values().map((text) => {
      const word = Words.fold(text);
      const inside = (name: keyof ProductEntry & string) => {
        const pattern = new TextCriterion<undefined>(undefined, 'search');
        pattern.containingFolded(word);
        return T.translate(this.entries.field(name), pattern);
      };
      return T.or([inside('name'), inside('sku'), inside('ean'), inside('categorySearch')]);
    });
    return criterion.disjunctive() ? T.or(each) : T.and(each);
  }

  /** The stock's status and alert: of the unit's level (one element of `levels`), or of the totals. */
  stock(criteria: ProductCriteria): EsQuery | null {
    if (this.unitId === undefined) {
      return T.and([T.translate(this.entries.field('status'), criteria.stockStatus()), T.translate(this.entries.field('alert'), criteria.alert())]);
    }
    const levels = this.entries.nested('levels');
    const own = T.and([T.translate(levels.field('status'), criteria.stockStatus()), T.translate(levels.field('alert'), criteria.alert())]);
    return own === null ? null : levels.where(T.and([ofUnit(this.entries, this.unitId), own]));
  }
}
