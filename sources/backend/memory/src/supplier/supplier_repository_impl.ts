/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The suppliers in memory, with their contacts (child table, in cascade) and the derived product and open order counts.
 */
import { Supplier, SupplierCriteria, SupplierRepository, type SupplierContact, type VersionStamp } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { PurchaseOrderRepositoryImpl } from '../purchase_order/purchase_order_repository_impl';
import type { StoredRow } from '../tables';
import { SupplierContactMapping } from './supplier_contact_mapping';
import { openOrderCountOf, productCountOf } from './supplier_counts_memory';

type SupplierRow = StoredRow<'suppliers'>;
const changed = Repository.changed;

/** The contacts as values (what `update` compares to decide whether to rewrite them). */
const contactsOf = (s: Supplier) => s.contacts?.map((c) => [c.name, c.phone, c.email]);
const contactRow = (contact: SupplierContact) => ({ name: contact.name ?? '', phone: contact.phone ?? '', email: contact.email ?? '' });

export class SupplierRepositoryImpl extends MemoryRepositoryBase<Supplier, SupplierCriteria, number> implements SupplierRepository {
  static readonly QUERY: MemoryQuery<Supplier, SupplierRow> = new MemoryQueryBuilder<Supplier, SupplierRow>()
    .setBeanFactory(() => new Supplier())
    .setTable(MemoryScope.source((db) => db.tables.suppliers))
    .setOrdering((criteria) => SupplierRepositoryImpl.orderingOf(criteria))
    .setProjectionCheck((projection) => SupplierRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r.name,
    )
    .addStr(
      'cnpj',
      (b) => b.cnpj,
      (b, v) => (b.cnpj = v),
      (r) => r.cnpj,
    )
    .addI32(
      'leadDays',
      (b) => b.leadDays,
      (b, v) => (b.leadDays = v),
      (r) => r.leadDays,
    )
    // derived, read-only: the product count and the open (not received) order count
    .addI32(
      'productCount',
      (b) => b.productCount,
      (b, v) => (b.productCount = v),
      (r) => productCountOf(r),
    )
    .addI32(
      'openOrderCount',
      (b) => b.openOrderCount,
      (b, v) => (b.openOrderCount = v),
      (r) => openOrderCountOf(r),
    )
    .lazy((qb) => {
      qb.addBeanListField(
        'contacts',
        (b) => b.contacts,
        (b, v) => (b.contacts = v),
        SupplierContactMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['supplierId'] },
      );
      qb.addBeanListField(
        'products',
        (b) => b.products,
        (b, v) => (b.products = v),
        ProductRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.supplierId },
      );
      qb.addBeanListField(
        'orders',
        (b) => b.orders,
        (b, v) => (b.orders = v),
        PurchaseOrderRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.supplierId },
      );
    })
    .lazy((qb) => SupplierRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the suppliers must not be asked for (see the SQL repository). */
  static checkProjection(projection: Supplier): void {
    for (const order of projection.orders ?? []) {
      if ((order?.supplier?.orders?.length ?? 0) > 0) throw new InvalidRequestException("The orders of a supplier do not bring the supplier's orders again");
    }
    for (const product of projection.products ?? []) {
      if ((product?.supplier?.products?.length ?? 0) > 0)
        throw new InvalidRequestException("The products of a supplier do not bring the supplier's products again");
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<SupplierRow>[] {
    if (criteria instanceof SupplierCriteria && criteria.orderBy) throw new InvalidRequestException(`suppliers: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of suppliers filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Supplier, SupplierRow>): void {
    qb.addCriterion('supplierId', (r) => r.id)
      .addCriterion('name', (r) => r.name)
      .addCriterion('cnpj', (r) => r.cnpj);
  }

  // :: SupplierRepository

  newProjection(): Supplier {
    return SupplierRepository.newProjection();
  }

  fetchById(id: number, projection?: Supplier | null): Promise<Supplier | null> {
    return SupplierRepository.fetchById(this, id, projection);
  }

  /**
   * The version stamp (as the generic repository's): the table and the sum of its own and its contacts' versions. Lets
   * the resources cache what they compute over the suppliers (`memo`) until a supplier changes.
   */
  version(): VersionStamp {
    const table = this.db.tables.suppliers;
    return { owner: table, version: table.version + this.db.child('supplier_contacts').version };
  }

  async count(criteria: SupplierCriteria): Promise<number> {
    return this.inScope(() => SupplierRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: SupplierCriteria, offset = 0, limit = 0): Promise<Supplier[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => SupplierRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(supplier: Supplier): Promise<boolean> {
    const table = this.db.tables.suppliers;
    supplier.id ??= table.nextId();
    table.insert({
      id: supplier.id,
      name: supplier.name ?? '',
      cnpj: supplier.cnpj ?? '',
      leadDays: supplier.leadDays ?? 0,
    });
    this.insertChildren(this.db.child('supplier_contacts'), 'supplierId', supplier.id, supplier.contacts, contactRow);
    return true;
  }

  async update(newBean: Supplier, oldBean?: Supplier | null, projection?: Supplier | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Supplier');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.suppliers.has(id)) return false;
    const changes: Partial<SupplierRow> = {};
    if (changed(newBean, oldBean, projection, (s) => s.name)) changes.name = newBean.name ?? '';
    if (changed(newBean, oldBean, projection, (s) => s.cnpj)) changes.cnpj = newBean.cnpj ?? '';
    if (changed(newBean, oldBean, projection, (s) => s.leadDays)) changes.leadDays = newBean.leadDays ?? 0;
    let updated = Object.keys(changes).length > 0 && this.db.tables.suppliers.patch(id, changes);
    // the contacts: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, contactsOf)) {
      this.replaceChildren(this.db.child('supplier_contacts'), 'supplierId', id, newBean.contacts, contactRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: SupplierCriteria): Promise<number> {
    // suppliers go by any of their fields, but not by none: empty criteria would delete every supplier
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Supplier without any criterion');
    const ids = this.inScope(() => SupplierRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    this.deleteChildren(this.db.child('supplier_contacts'), 'supplierId', ids);
    for (const id of ids) this.db.tables.suppliers.delete(id);
    return ids.length;
  }
}
