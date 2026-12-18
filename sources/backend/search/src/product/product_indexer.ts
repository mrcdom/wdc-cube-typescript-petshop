/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL → the `products` index. The products are read through the domain's repositories (no table is known here), with
 * projections: what the list searches, filters and orders by — the record, the supplier's name and the stored stock
 * totals in English (the default language), the name and the category's name in each language (`repo.withLocale`: the
 * fallbacks the SQL reads apply), the stock levels of the products and the units (a level per unit). The derived texts
 * follow the SQL columns' rules: the sort key (`sortKey`, as `*_sort`) and the category's search text (`Words.fold`,
 * as the generated `*_search`), absent for an empty text.
 *
 * A full build writes every product (`writeAll`), into the index the backend gives (a new one behind the alias, on
 * Elasticsearch), and answers their keys; the backend drops the documents of the products no longer there.
 */
import {
  fetchAll,
  ProductCriteria,
  StockLevelCriteria,
  UnitCriteria,
  type Locale,
  type PetshopRepo,
  type Product,
  type SearchChanges,
} from 'petshop-backend-domain';
import { sortKey } from 'petshop-backend-domain/util/text';
import { ProjectionValues, RowCap, Words } from 'wdc-persistence-domain';
import type { DocQuery, EsExecutor } from 'wdc-persistence-elastic';
import { dropAbsent } from '../drop_absent';
import type { ProductDocument } from './product_document';
import { stockStatusOf, type ProductLevel } from './product_level';

const PV = ProjectionValues.INSTANCE;

/** How many products one step reads (and writes, in one `bulk`). */
const STEP = RowCap.MAX_ROWS;

/** The sort key of a text, absent when empty (the stored `*_sort` columns: `NULL`). */
function sortOf(text: string | null | undefined): string | undefined {
  return text ? sortKey(text) : undefined;
}

/** The search text of a text, absent when empty (the generated `*_search` columns: `NULLIF(wdc_fold(text), '')`). */
function searchOf(text: string | null | undefined): string | undefined {
  return (text && Words.fold(text)) || undefined;
}

/** A text as read, absent when there is none. */
function textOf(text: string | null | undefined): string | undefined {
  return text ?? undefined;
}

/** The products' documents, read from SQL; written to the index in steps. */
export class ProductIndexer {
  constructor(readonly documents: DocQuery<ProductDocument>) {}

  /**
   * Writes every product, through `executor` (the index's own by default); the keys written. The last step makes every
   * one visible.
   */
  async writeAll(repo: PetshopRepo, executor?: EsExecutor): Promise<number[]> {
    // prettier-ignore
    const ids = (await fetchAll(repo.products, new ProductCriteria()
      .withProjection({ id: PV.i64 }))).map((p) => p.id!);

    const units = await this.#units(repo);
    for (let i = 0; i < ids.length; i += STEP) {
      const docs = await this.#read(repo, ids.slice(i, i + STEP), units);
      await this.documents.bulk(
        docs.map((doc) => ({ save: doc })),
        { refresh: i + STEP >= ids.length, ...(executor && { executor }) },
      );
    }
    return ids;
  }

  /**
   * Writes again the products a transaction touched: those written, those of the categories and suppliers written (a
   * name changed), every one when a unit came or went (a level per unit); a product no longer found is deleted.
   */
  async reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    if ((changes.get('units')?.size ?? 0) > 0) {
      await dropAbsent(this.documents, await this.writeAll(repo));
      return;
    }
    // the products of the categories and suppliers written (`in([])`: none)
    // prettier-ignore
    const related = await fetchAll(repo.products, new ProductCriteria()
      .withAnyOf(
        new ProductCriteria().categoryId().in([...(changes.get('categories') ?? [])]),
        new ProductCriteria().supplierId().in([...(changes.get('suppliers') ?? [])]))
      .withProjection({ id: PV.i64 }));

    const ids = new Set([...(changes.get('products') ?? []), ...related.map((p) => p.id!)]);
    if (ids.size === 0) return;

    const units = await this.#units(repo);
    const all = [...ids];
    for (let i = 0; i < all.length; i += STEP) {
      const step = all.slice(i, i + STEP);
      const docs = await this.#read(repo, step, units);
      const found = new Set(docs.map((doc) => doc.id));
      const gone = step.filter((id) => !found.has(id));
      await this.documents.bulk([...docs.map((doc) => ({ save: doc })), ...gone.map((id) => ({ delete: id }))], { refresh: i + STEP >= all.length });
    }
  }

  /** The units' keys (a level per unit). */
  async #units(repo: PetshopRepo): Promise<number[]> {
    // prettier-ignore
    const units = await fetchAll(repo.units, new UnitCriteria()
      .withProjection({ id: PV.i64 }));

    return units.map((u) => u.id!);
  }

  /** The documents of these products (those that exist), in the order of the keys. */
  async #read(repo: PetshopRepo, ids: readonly number[], units: readonly number[]): Promise<ProductDocument[]> {
    if (ids.length === 0) return [];
    // one read after the other: they may share a connection
    const ofLocale = (locale: Locale) => this.#texts(repo.withLocale(locale), ids);
    const en = await this.#records(repo.withLocale('en-US'), ids);
    const pt = await ofLocale('pt-BR');
    const it = await ofLocale('it-IT');
    const levels = await this.#levels(repo, ids);
    return en.map((p) => {
      const id = p.id!;
      const ptp = pt.get(id);
      const itp = it.get(id);
      const own = levels.get(id);
      const status = stockStatusOf(p.stock ?? 0, p.minimum ?? 0);
      return {
        id,
        sku: textOf(p.sku),
        ean: textOf(p.ean),
        tags: p.tags ?? [],
        price: p.price,
        cost: p.cost,
        active: p.active,
        categoryId: p.category?.id ?? undefined,
        supplierId: p.supplier?.id ?? undefined,
        nameEn: textOf(p.name),
        namePt: textOf(ptp?.name),
        nameIt: textOf(itp?.name),
        nameSortEn: sortOf(p.name),
        nameSortPt: sortOf(ptp?.name),
        nameSortIt: sortOf(itp?.name),
        skuSort: sortOf(p.sku),
        categorySortEn: sortOf(p.category?.name),
        categorySortPt: sortOf(ptp?.category?.name),
        categorySortIt: sortOf(itp?.category?.name),
        supplierSort: sortOf(p.supplier?.name),
        categorySearchEn: searchOf(p.category?.name),
        categorySearchPt: searchOf(ptp?.category?.name),
        categorySearchIt: searchOf(itp?.category?.name),
        levels: units.map((unitId): ProductLevel => {
          const level = own?.get(unitId) ?? { quantity: 0, minimum: 0 };
          const levelStatus = stockStatusOf(level.quantity, level.minimum);
          return { unitId, quantity: level.quantity, status: levelStatus, alert: levelStatus !== 'ok' };
        }),
        stockTotal: p.stock ?? 0,
        status,
        alert: status !== 'ok',
      };
    });
  }

  /** The records in the default language: every field the document keeps, the supplier's name and the stored totals. */
  async #records(repo: PetshopRepo, ids: readonly number[]): Promise<Product[]> {
    // prettier-ignore
    return fetchAll(repo.products, new ProductCriteria()
      .productId().in(ids)
      .withProjection({
        id:       PV.i64,
        sku:      PV.str,
        ean:      PV.str,
        name:     PV.str,
        category: { id: PV.i64, name: PV.str },
        tags:     [],
        price:    PV.i32,
        cost:     PV.i32,
        supplier: { id: PV.i64, name: PV.str },
        active:   PV.bool,
        stock:    PV.i32,
        minimum:  PV.i32,
      }));
  }

  /** The translatable texts in the repo's language, by product. */
  async #texts(repo: PetshopRepo, ids: readonly number[]): Promise<Map<number, Product>> {
    // prettier-ignore
    const found = await fetchAll(repo.products, new ProductCriteria()
      .productId().in(ids)
      .withProjection({ id: PV.i64, name: PV.str, category: { id: PV.i64, name: PV.str } }));

    return new Map(found.map((p) => [p.id!, p]));
  }

  /** The products' levels, by product and unit. */
  async #levels(repo: PetshopRepo, ids: readonly number[]): Promise<Map<number, Map<number, { quantity: number; minimum: number }>>> {
    // prettier-ignore
    const levels = await fetchAll(repo.stock, new StockLevelCriteria()
      .productId().in(ids)
      .withProjection({ product: { id: PV.i64 }, unit: { id: PV.i64 }, quantity: PV.i32, minimum: PV.i32 }));

    const out = new Map<number, Map<number, { quantity: number; minimum: number }>>();
    for (const l of levels) {
      const productId = l.product!.id!;
      let own = out.get(productId);
      if (!own) out.set(productId, (own = new Map()));
      own.set(l.unit!.id!, { quantity: l.quantity ?? 0, minimum: l.minimum ?? 0 });
    }
    return out;
  }
}
