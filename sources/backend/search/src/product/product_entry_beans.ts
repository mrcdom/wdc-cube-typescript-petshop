/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A `Product` projection as the documents' (`ProductEntry`) and a document read as the `Product` bean, as the SQL
 * repository reads it: the category and the supplier as nested beans (`{ id }`, the supplier's name), the derived
 * `stock` and `minimum` of the criteria's unit (its element of `levels`) or of every unit (the totals).
 */
import { Product, ProductRepository } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues } from 'wdc-persistence-domain';
import type { ProductEntry } from './product_entry';

const PV = ProjectionValues.INSTANCE;

/** What the list's projection may ask for: the document holds the row, not the relations' other fields. */
const ASKABLE = new Set(['id', 'sku', 'ean', 'name', 'line', 'category', 'tags', 'price', 'cost', 'supplier', 'active', 'stock', 'minimum']);

/** Whether the projection asks for a field (`null`: `ProductRepository.newProjection()`). */
function asks(projection: Product, name: keyof Product): boolean {
  return projection[name] !== undefined;
}

/** The documents' projection of a `Product` projection (the key always); a field the documents do not hold is refused. */
export function productEntryProjection(projection: Product | null | undefined, unitId: number | undefined): ProductEntry {
  const p = projection ?? ProductRepository.newProjection();
  for (const name of Object.keys(p)) {
    if (!ASKABLE.has(name) && p[name as keyof Product] !== undefined) throw new InvalidRequestException(`the product list does not read ${name}`);
  }
  for (const name of Object.keys(p.category ?? {})) if (name !== 'id') throw new InvalidRequestException(`the product list does not read category.${name}`);
  for (const name of Object.keys(p.supplier ?? {})) {
    if (name !== 'id' && name !== 'name') throw new InvalidRequestException(`the product list does not read supplier.${name}`);
  }
  const out: ProductEntry = { id: PV.i64 };
  if (asks(p, 'sku')) out.sku = PV.str;
  if (asks(p, 'ean')) out.ean = PV.str;
  if (asks(p, 'name')) out.name = PV.str;
  if (asks(p, 'line')) out.line = PV.str;
  if (asks(p, 'category')) out.categoryId = PV.i64;
  if (asks(p, 'tags')) out.tags = [];
  if (asks(p, 'price')) out.price = PV.i32;
  if (asks(p, 'cost')) out.cost = PV.i32;
  if (asks(p, 'supplier')) out.supplierId = PV.i64;
  if (p.supplier?.name !== undefined) out.supplierName = PV.str;
  if (asks(p, 'active')) out.active = PV.bool;
  if (asks(p, 'stock') || asks(p, 'minimum')) {
    if (unitId === undefined) {
      out.stockTotal = PV.i32;
      out.minimumTotal = PV.i32;
    } else {
      out.levels = [{ unitId: PV.i64, quantity: PV.i32, minimum: PV.i32 }];
    }
  }
  return out;
}

/** The bean of a document read with `productEntryProjection(projection, unitId)`. */
export function productOfEntry(entry: ProductEntry, projection: Product | null | undefined, unitId: number | undefined): Product {
  const p = projection ?? ProductRepository.newProjection();
  const product = new Product();
  product.id = entry.id!;
  if (entry.sku !== undefined) product.sku = entry.sku;
  if (entry.ean !== undefined) product.ean = entry.ean;
  if (entry.name !== undefined) product.name = entry.name;
  if (entry.line !== undefined) product.line = entry.line;
  if (asks(p, 'category') && entry.categoryId !== undefined) product.category = { id: entry.categoryId };
  if (asks(p, 'tags')) product.tags = entry.tags ?? [];
  if (entry.price !== undefined) product.price = entry.price;
  if (entry.cost !== undefined) product.cost = entry.cost;
  if (asks(p, 'supplier') && entry.supplierId !== undefined) {
    product.supplier = { id: entry.supplierId, ...(p.supplier?.name !== undefined && entry.supplierName !== undefined && { name: entry.supplierName }) };
  }
  if (entry.active !== undefined) product.active = entry.active;
  if (asks(p, 'stock') || asks(p, 'minimum')) {
    const level = unitId === undefined ? undefined : entry.levels?.find((l) => l.unitId === unitId);
    const quantity = unitId === undefined ? (entry.stockTotal ?? 0) : (level?.quantity ?? 0);
    const minimum = unitId === undefined ? (entry.minimumTotal ?? 0) : (level?.minimum ?? 0);
    if (asks(p, 'stock')) product.stock = quantity;
    if (asks(p, 'minimum')) product.minimum = minimum;
  }
  return product;
}
