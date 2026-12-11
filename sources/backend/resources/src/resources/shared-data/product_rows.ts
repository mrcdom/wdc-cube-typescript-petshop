/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linhas de produto: caminho de categorias, estoque e situação do estoque.
 */
import type { Product, ProductRow, StockLevel, StockStatus } from 'petshop-shared-api';
import { CategoryCriteria, StockLevelCriteria, SupplierCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';

/** Caminho de categorias até a raiz ("Alimentação › Ração para cães › ..."). */
export async function categoryPath(data: PetshopData, categoryId: number): Promise<string[]> {
  const names: string[] = [];
  let current = await data.categories.fetchById(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? null : await data.categories.fetchById(current.parentId);
  }
  return names;
}

/** Ids da categoria e de todas as descendentes. */
export async function categoryAndDescendants(data: PetshopData, categoryId: number): Promise<Set<number>> {
  const ids = new Set([categoryId]);
  const all = await data.categories.list(new CategoryCriteria());
  for (let grew = true; grew;) {
    grew = false;
    for (const c of all) if (c.parentId !== null && ids.has(c.parentId) && !ids.has(c.id)) (ids.add(c.id), (grew = true));
  }
  return ids;
}

/** Situação de um nível de estoque (puro; o mesmo de `shared.ts`). */
export function stockStatus(level: Pick<StockLevel, 'quantity' | 'minimum'>): StockStatus {
  return level.quantity <= 0 ? 'out_of_stock' : level.quantity < level.minimum ? 'low' : 'ok';
}

/** Estoque de um produto numa unidade, ou somado nas unidades. */
export async function stockOf(data: PetshopData, product: Product, unitId?: number): Promise<{ quantity: number; minimum: number }> {
  const criteria = new StockLevelCriteria().productId().eq(product.id);
  if (unitId !== undefined) criteria.unitId().eq(unitId);
  const levels = await data.stock.list(criteria);
  return { quantity: levels.reduce((s, l) => s + l.quantity, 0), minimum: levels.reduce((s, l) => s + l.minimum, 0) };
}

/** Linha de produto (estoque da unidade, ou de todas). */
export async function productRow(data: PetshopData, product: Product, unitId?: number): Promise<ProductRow> {
  const path = await categoryPath(data, product.categoryId);
  const stock = await stockOf(data, product, unitId);
  return {
    ...product,
    categoryName: path.at(-1) ?? '',
    categoryPath: path,
    supplierName: (await data.suppliers.fetchById(product.supplierId))?.name ?? '',
    stock: stock.quantity,
    minimum: stock.minimum,
    stockStatus: stockStatus(stock),
    imageUrl: `img/product/${product.id}.svg`,
  };
}

/**
 * Linhas de vários produtos (estoque da unidade, ou de todas): as mesmas de `productRow`, lendo categorias,
 * fornecedores e estoque uma vez só (em vez de algumas leituras por produto).
 */
export async function productRowsOf(data: PetshopData, products: readonly Product[], unitId?: number): Promise<ProductRow[]> {
  const categories = new Map((await data.categories.list(new CategoryCriteria())).map((c) => [c.id, c]));
  const suppliers = new Map((await data.suppliers.list(new SupplierCriteria())).map((s) => [s.id, s.name]));
  const levels = await data.stock.list(unitId === undefined ? new StockLevelCriteria() : new StockLevelCriteria().unitId().eq(unitId));
  const stock = new Map<number, { quantity: number; minimum: number }>();
  for (const level of levels) {
    const sum = stock.get(level.productId) ?? { quantity: 0, minimum: 0 };
    sum.quantity += level.quantity;
    sum.minimum += level.minimum;
    stock.set(level.productId, sum);
  }
  const pathOf = (categoryId: number): string[] => {
    const names: string[] = [];
    let current = categories.get(categoryId);
    for (let guard = 0; current && guard < 10; guard++) {
      names.unshift(current.name);
      current = current.parentId === null ? undefined : categories.get(current.parentId);
    }
    return names;
  };
  return products.map((product) => {
    const path = pathOf(product.categoryId);
    const level = stock.get(product.id) ?? { quantity: 0, minimum: 0 };
    return {
      ...product,
      categoryName: path.at(-1) ?? '',
      categoryPath: path,
      supplierName: suppliers.get(product.supplierId) ?? '',
      stock: level.quantity,
      minimum: level.minimum,
      stockStatus: stockStatus(level),
      imageUrl: `img/product/${product.id}.svg`,
    };
  });
}
