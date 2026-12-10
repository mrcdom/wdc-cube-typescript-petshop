/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e mapeamentos comuns do assunto `catalog`, usados por mais de um Resource (e pela importação): achar o
 * produto (404), ler e validar os campos do produto (422/409 com as mensagens de sempre) e incluir um produto com
 * SKU novo e estoque zerado. O que é de uma ação só fica no Resource dela.
 */
import { CatalogErrors, type Product } from 'petshop-shared-api';
import { CategoryCriteria, ProductCriteria, UnitCriteria } from 'petshop-backend-domain';
import type { Caller } from '../../rest/params';
import { isValidEan } from 'petshop-backend-domain/util/text';
import { bool, int, str, strs } from '../../validate';
import { fail } from '../../rest/resource';

/** Os campos gravados de um produto (sem id e SKU). */
export type ProductFields = Omit<Product, 'id' | 'sku'>;

/** O produto; senão, 404. */
export async function findProduct(caller: Pick<Caller, 'data'>, id: number): Promise<Product> {
  const product = await caller.data.products.fetchById(id);
  if (!product) throw fail(CatalogErrors.ProductNotFound, 'notFound.product');
  return product;
}

/** Lê e valida os campos do produto do corpo; com `current`, os ausentes ficam como estão. */
export async function readProduct(caller: Pick<Caller, 'data'>, body: Record<string, unknown>, current?: Product): Promise<ProductFields> {
  const { data } = caller;
  const partial = current !== undefined;
  const categoryId = int(body, 'categoryId', { label: 'Categoria', required: !partial }) ?? current!.categoryId;
  const category = await data.categories.fetchById(categoryId);
  if (!category) throw fail(CatalogErrors.CategoryMissing, 'catalog.categoryMissing');
  if ((await data.categories.count(new CategoryCriteria().parentId().eq(categoryId))) > 0) throw fail(CatalogErrors.CategoryNotLeaf, 'catalog.categoryLeaf');
  const ean = str(body, 'ean', { label: 'EAN', required: false }) ?? current?.ean ?? '';
  if (ean && !isValidEan(ean)) throw fail(CatalogErrors.EanInvalid, 'catalog.eanInvalid');
  if (ean && (await data.products.list(new ProductCriteria().ean().eq(ean))).some((p) => p.id !== current?.id))
    throw fail(CatalogErrors.EanTaken, 'catalog.eanTaken');
  const supplierId = int(body, 'supplierId', { label: 'Fornecedor', required: !partial }) ?? current!.supplierId;
  if (!(await data.suppliers.fetchById(supplierId))) throw fail(CatalogErrors.SupplierMissing, 'catalog.supplierMissing');
  const tags = strs(body, 'tags', { label: 'Tags', required: false }) ?? current?.tags ?? [];
  for (const tag of tags) if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(tag)) throw fail(CatalogErrors.TagInvalid, 'catalog.tagInvalid', { tag });
  const price = int(body, 'price', { label: 'Preço', min: 0, required: !partial }) ?? current!.price;
  const cost = int(body, 'cost', { label: 'Custo', min: 0, required: !partial }) ?? current!.cost;
  return {
    ean,
    name: str(body, 'name', { label: 'Nome', max: 120, required: !partial }) ?? current!.name,
    categoryId,
    tags: [...new Set(tags)],
    price,
    cost,
    supplierId,
    active: bool(body, 'active', { label: 'Ativo', required: false }) ?? current?.active ?? true,
  };
}

/** Inclui o produto com SKU novo e estoque zerado em todas as unidades. */
export async function insertProduct(caller: Pick<Caller, 'data'>, fields: ProductFields): Promise<Product> {
  const { data } = caller;
  const draft = await data.products.create({ ...fields, sku: '' });
  const product = await data.products.save({ ...draft, sku: `PC-${String(draft.id).padStart(5, '0')}` });
  for (const unit of await data.units.list(new UnitCriteria())) {
    await data.stock.save({ productId: product.id, unitId: unit.id, quantity: 0, minimum: 2, batch: '', expires: null });
  }
  return product;
}
