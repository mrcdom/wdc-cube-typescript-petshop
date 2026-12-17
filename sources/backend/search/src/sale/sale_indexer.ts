/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * SQL → the `sales` index. The sales are read through the domain's repositories (no table is known here), with
 * projections: the row (the names of the unit, the seller and the customer, the item count), the items and the
 * payments; the items' products' categories, and the category tree for their top ones (`categoryRoots`). The derived
 * texts follow the SQL rules: the sort key (`sortKey`) and the search text (`Words.fold`), absent for an empty text.
 */
import {
  CategoryCriteria,
  categoryRoots,
  fetchAll,
  ProductCriteria,
  SaleCriteria,
  SaleRepository,
  type PetshopRepo,
  type Sale,
  type SearchChanges,
} from 'petshop-backend-domain';
import { sortKey } from 'petshop-backend-domain/util/text';
import { ProjectionValues, RowCap, Words } from 'wdc-persistence-domain';
import type { DocQuery } from 'wdc-persistence-elastic';
import type { SaleDocument } from './sale_document';
import { LINE_SPAN } from './sale_documents';
import { minuteOf } from '../text_minute';
import type { SaleItemFact } from './sale_item_fact';

const PV = ProjectionValues.INSTANCE;

/** How many sales one step reads (and writes, in one `bulk`). */
const STEP = RowCap.MAX_ROWS;

/** The sort key of a text, absent when empty. */
function sortOf(text: string | null | undefined): string | undefined {
  return text ? sortKey(text) : undefined;
}

/** The search text of a text, absent when empty (`Words.fold`). */
function searchOf(text: string | null | undefined): string | undefined {
  return (text && Words.fold(text)) || undefined;
}

/** The categories the items read: each product's, and each category's top one. */
interface Categories {
  readonly roots: ReadonlyMap<number, number>;
  readonly parents: ReadonlyMap<number, number | null>;
}

/** The sales' documents, read from SQL; written to the index in steps. */
export class SaleIndexer {
  constructor(readonly documents: DocQuery<SaleDocument>) {}

  /** Writes every sale again, then deletes the documents of the sales no longer there. */
  async rebuild(repo: PetshopRepo): Promise<number> {
    // prettier-ignore
    const ids = (await fetchAll(repo.sales, new SaleCriteria()
      .withProjection({ id: PV.i64 }))).map((s) => s.id!);

    const categories = await this.#categories(repo);
    for (let i = 0; i < ids.length; i += STEP) {
      const docs = await this.#read(repo, ids.slice(i, i + STEP), categories);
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
   * Writes again the sales a transaction touched: those written, and those holding what changed elsewhere — the name
   * of their unit, seller or customer, the category of one of their products (a product moved, a category moved, a
   * product deleted); a sale no longer found is deleted.
   */
  async reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    const units = [...(changes.get('unitNames') ?? [])];
    const sellers = [...(changes.get('userNames') ?? [])];
    const customers = [...(changes.get('customerNames') ?? [])];
    const products = await this.#productsOf(repo, changes);
    // prettier-ignore
    const related = units.length + sellers.length + customers.length + products.length === 0 ? [] : await fetchAll(repo.sales, new SaleCriteria()
      .withAnyOf(
        new SaleCriteria().unitId().in(units),
        new SaleCriteria().sellerId().in(sellers),
        new SaleCriteria().customerId().in(customers),
        new SaleCriteria().productId().in(products))
      .withProjection({ id: PV.i64 }));

    const ids = [...new Set([...(changes.get('sales') ?? []), ...related.map((s) => s.id!)])];
    if (ids.length === 0) return;
    const categories = await this.#categories(repo);
    for (let i = 0; i < ids.length; i += STEP) {
      const step = ids.slice(i, i + STEP);
      const docs = await this.#read(repo, step, categories);
      const found = new Set(docs.map((doc) => doc.id));
      const gone = step.filter((id) => !found.has(id));
      await this.documents.bulk([...docs.map((doc) => ({ save: doc })), ...gone.map((id) => ({ delete: id }))], { refresh: 'wait_for' });
    }
  }

  /**
   * The products whose sales' items changed category: those moved to another category, those under a category moved
   * (its descendants' too), and those deleted (of the products written, the ones no longer there).
   */
  async #productsOf(repo: PetshopRepo, changes: SearchChanges): Promise<number[]> {
    const out = new Set(changes.get('productCategories') ?? []);
    const moved = [...(changes.get('categoryParents') ?? [])];
    if (moved.length > 0) {
      const { parents } = await this.#categories(repo);
      const under = new Set(moved);
      // the descendants: a category whose path (up to 10 levels) reaches a moved one
      for (const id of parents.keys()) {
        for (let at: number | null | undefined = id, depth = 0; at != null && depth < 10; at = parents.get(at), depth++) {
          if (moved.includes(at)) {
            under.add(id);
            break;
          }
        }
      }
      // prettier-ignore
      const inside = await fetchAll(repo.products, new ProductCriteria()
        .categoryId().in([...under])
        .withProjection({ id: PV.i64 }));
      for (const p of inside) out.add(p.id!);
    }
    const written = [...(changes.get('products') ?? [])];
    if (written.length > 0) {
      // prettier-ignore
      const there = await fetchAll(repo.products, new ProductCriteria()
        .productId().in(written)
        .withProjection({ id: PV.i64 }));
      const found = new Set(there.map((p) => p.id!));
      for (const id of written) if (!found.has(id)) out.add(id);
    }
    return [...out];
  }

  /** The category tree: each category's parent and top one. */
  async #categories(repo: PetshopRepo): Promise<Categories> {
    // prettier-ignore
    const all = await fetchAll(repo.categories, new CategoryCriteria()
      .withProjection({ id: PV.i64, parent: { id: PV.i64 } }));
    const parents = new Map(all.map((c) => [c.id!, c.parent?.id ?? null]));
    return { parents, roots: categoryRoots(parents) };
  }

  /** The documents of these sales (those that exist), in the order of the keys. */
  async #read(repo: PetshopRepo, ids: readonly number[], categories: Categories): Promise<SaleDocument[]> {
    if (ids.length === 0) return [];
    // one read after the other: they may share a connection
    const sales = await this.#records(repo, ids);
    const productIds = [...new Set(sales.flatMap((s) => (s.items ?? []).filter((i) => i.kind === 'product').map((i) => i.refId!)))];
    // prettier-ignore
    const products = productIds.length === 0 ? [] : await fetchAll(repo.products, new ProductCriteria()
      .productId().in(productIds)
      .withProjection({ id: PV.i64, category: { id: PV.i64 } }));
    const categoryOf = new Map(products.map((p) => [p.id!, p.category?.id ?? undefined]));
    return sales.map((s) => this.#document(s, categoryOf, categories.roots));
  }

  /** A sale's document. */
  #document(s: Sale, categoryOf: ReadonlyMap<number, number | undefined>, roots: ReadonlyMap<number, number>): SaleDocument {
    const id = s.id!;
    const unitId = s.unit?.id ?? 0;
    const customerId = s.customer?.id ?? undefined;
    const items: SaleItemFact[] = (s.items ?? []).map((i, index) => {
      const position = i.position ?? index + 1;
      const kind = i.kind ?? 'product';
      const quantity = i.quantity ?? 0;
      const price = i.price ?? 0;
      const discount = i.discount ?? 0;
      const categoryId = kind === 'product' ? categoryOf.get(i.refId!) : undefined;
      return {
        position,
        kind,
        refId: i.refId ?? 0,
        quantity,
        price,
        discount,
        revenue: price * quantity - discount,
        line: id * LINE_SPAN + position,
        unitId,
        customerId,
        categoryId,
        topCategoryId: categoryId === undefined ? undefined : roots.get(categoryId),
      };
    });
    const payments = (s.payments ?? []).map((p, index) => ({
      position: p.position ?? index + 1,
      method: p.method ?? 'cash',
      amount: p.amount ?? 0,
      installments: p.installments ?? 1,
    }));
    const at = s.at ?? '';
    return {
      id,
      unitId,
      unitName: s.unit?.name || undefined,
      cashId: s.cashRegister?.id ?? undefined,
      sellerId: s.seller?.id ?? undefined,
      sellerName: s.seller?.name || undefined,
      customerId,
      customerName: s.customer?.name || undefined,
      status: s.status ?? 'draft',
      total: s.total ?? 0,
      at,
      minute: minuteOf(at),
      day: at.slice(0, 10),
      itemCount: s.itemCount ?? 0,
      unitSort: sortOf(s.unit?.name),
      sellerSort: sortOf(s.seller?.name),
      customerSort: sortOf(s.customer?.name),
      idSearch: String(id),
      sellerSearch: searchOf(s.seller?.name),
      customerSearch: searchOf(s.customer?.name),
      productIds: [...new Set(items.filter((i) => i.kind === 'product').map((i) => String(i.refId)))],
      methods: [...new Set(payments.map((p) => p.method))],
      items,
      payments,
    };
  }

  /** The records: the row, the items and the payments. */
  async #records(repo: PetshopRepo, ids: readonly number[]): Promise<Sale[]> {
    // prettier-ignore
    return fetchAll(repo.sales, new SaleCriteria()
      .saleId().in(ids)
      .withProjection({
        ...SaleRepository.rowProjection(),
        items:    PV.singletonList({ position: PV.i32, kind: 'product' as const, refId: PV.i64, quantity: PV.i32, price: PV.i32, discount: PV.i32 }),
        payments: PV.singletonList({ position: PV.i32, method: 'cash' as const, amount: PV.i32, installments: PV.i32 }),
      }));
  }
}
