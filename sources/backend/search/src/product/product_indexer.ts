/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL → the `products` index. The products are read through the domain's repositories (no table is known here), with
 * projections: the record, the supplier's name and the stored stock totals in English (the default language), the
 * name, the line and the category's name in each language (`repo.withLocale`: the fallbacks the SQL reads apply), the
 * stock levels of the products and the units (a level per unit). The derived texts follow the SQL columns' rules: the
 * sort key (`sortKey`, as `*_sort`) and the search text (`Words.fold`, as the generated `*_search`), absent for an
 * empty text.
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
import type { DocQuery } from 'wdc-persistence-elastic';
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

  /** Writes every product again, then deletes the documents of the products no longer there. */
  async rebuild(repo: PetshopRepo): Promise<number> {
    // prettier-ignore
    const ids = (await fetchAll(repo.products, new ProductCriteria()
      .withProjection({ id: PV.i64 }))).map((p) => p.id!);

    const units = await this.#units(repo);
    for (let i = 0; i < ids.length; i += STEP) {
      const docs = await this.#read(repo, ids.slice(i, i + STEP), units);
      // the last step makes every one visible (and to the deletion of the others, which searches)
      await this.documents.bulk(
        docs.map((doc) => ({ save: doc })),
        { refresh: i + STEP >= ids.length },
      );
    }
    const keep = { terms: { [this.documents.field('id').exact]: ids } };
    await this.documents.deleteWhere(ids.length === 0 ? null : { bool: { must_not: [keep] } }, { refresh: true });
    return ids.length;
  }

  /**
   * Writes again the products a transaction touched: those written, those of the categories and suppliers written (a
   * name changed), every one when a unit came or went (a level per unit); a product no longer found is deleted.
   */
  async reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    if ((changes.get('units')?.size ?? 0) > 0) {
      await this.rebuild(repo);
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
      await this.documents.bulk([...docs.map((doc) => ({ save: doc })), ...gone.map((id) => ({ delete: id }))], { refresh: 'wait_for' });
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
      const total = { quantity: p.stock ?? 0, minimum: p.minimum ?? 0 };
      const status = stockStatusOf(total.quantity, total.minimum);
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
        supplierName: textOf(p.supplier?.name),
        nameEn: textOf(p.name),
        namePt: textOf(ptp?.name),
        nameIt: textOf(itp?.name),
        lineEn: textOf(p.line),
        linePt: textOf(ptp?.line),
        lineIt: textOf(itp?.line),
        nameSortEn: sortOf(p.name),
        nameSortPt: sortOf(ptp?.name),
        nameSortIt: sortOf(itp?.name),
        skuSort: sortOf(p.sku),
        categorySortEn: sortOf(p.category?.name),
        categorySortPt: sortOf(ptp?.category?.name),
        categorySortIt: sortOf(itp?.category?.name),
        supplierSort: sortOf(p.supplier?.name),
        nameSearchEn: searchOf(p.name),
        nameSearchPt: searchOf(ptp?.name),
        nameSearchIt: searchOf(itp?.name),
        skuSearch: searchOf(p.sku),
        eanSearch: searchOf(p.ean),
        categorySearchEn: searchOf(p.category?.name),
        categorySearchPt: searchOf(ptp?.category?.name),
        categorySearchIt: searchOf(itp?.category?.name),
        levels: units.map((unitId): ProductLevel => {
          const level = own?.get(unitId) ?? { quantity: 0, minimum: 0 };
          const levelStatus = stockStatusOf(level.quantity, level.minimum);
          return { unitId, quantity: level.quantity, minimum: level.minimum, status: levelStatus, alert: levelStatus !== 'ok' };
        }),
        stockTotal: total.quantity,
        minimumTotal: total.minimum,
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
        line:     PV.str,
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
      .withProjection({ id: PV.i64, name: PV.str, line: PV.str, category: { id: PV.i64, name: PV.str } }));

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
