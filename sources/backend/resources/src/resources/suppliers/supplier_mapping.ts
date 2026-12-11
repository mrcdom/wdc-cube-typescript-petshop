/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e mapeamentos comuns do assunto `suppliers`: a linha do fornecedor (contagens de produtos e de pedidos
 * em aberto), achar o fornecedor (404), ler os campos do fornecedor e os itens do pedido (422/409).
 */
import { SupplierErrors, type PurchaseOrder, type Supplier, type SupplierRow } from 'petshop-shared-api';
import { ProductCriteria, PurchaseOrderCriteria, SupplierCriteria } from 'petshop-backend-domain';
import type { Caller } from '../../rest/params';
import { isValidCnpj, onlyDigits } from 'petshop-backend-domain/util/text';
import { int, objects, str } from '../../validate';
import { fail } from '../../rest/resource';

type Data = Pick<Caller, 'data'>;

/** A linha do fornecedor: com a contagem de produtos e de pedidos em aberto. */
export async function supplierRow(caller: Data, supplier: Supplier): Promise<SupplierRow> {
  return {
    ...supplier,
    productCount: await caller.data.products.count(new ProductCriteria().supplierId().eq(supplier.id)),
    openOrders: await caller.data.purchaseOrders.count(new PurchaseOrderCriteria().supplierId().eq(supplier.id).status().ne('received')),
  };
}

/** O fornecedor; senão, 404. */
export async function findSupplier(caller: Data, id: number): Promise<Supplier> {
  const supplier = await caller.data.suppliers.fetchById(id);
  if (!supplier) throw fail(SupplierErrors.NotFound, 'notFound.supplier');
  return supplier;
}

/** Lê os campos do fornecedor; com `current`, os ausentes ficam como estão. CNPJ válido e único. */
export async function readSupplier(caller: Data, body: Record<string, unknown>, current?: Supplier): Promise<Omit<Supplier, 'id'>> {
  const partial = current !== undefined;
  let cnpj = current?.cnpj ?? '';
  if (body['cnpj'] !== undefined || !partial) {
    cnpj = onlyDigits(str(body, 'cnpj', { label: 'CNPJ' }));
    if (!isValidCnpj(cnpj)) throw fail(SupplierErrors.CnpjInvalid, 'catalog.cnpjInvalid');
    if ((await caller.data.suppliers.list(new SupplierCriteria().cnpj().eq(cnpj))).some((s) => s.id !== current?.id))
      throw fail(SupplierErrors.CnpjTaken, 'catalog.cnpjTaken');
  }
  const contacts =
    body['contacts'] === undefined && partial
      ? current.contacts
      : objects(body, 'contacts', { label: 'Contatos', required: false }).map((c) => ({
          name: str(c, 'name', { label: 'Nome do contato', max: 60 }),
          phone: onlyDigits(str(c, 'phone', { label: 'Telefone', required: false }) ?? ''),
          email: str(c, 'email', { label: 'E-mail', required: false, max: 120 }) ?? '',
        }));
  return {
    name: str(body, 'name', { label: 'Nome', max: 80, required: !partial }) ?? current!.name,
    cnpj,
    contacts,
    leadDays: int(body, 'leadDays', { label: 'Prazo', min: 0, max: 120, required: !partial }) ?? current!.leadDays,
  };
}

/** Os itens do pedido: produtos existentes e do fornecedor; sem custo, o do produto. */
export async function readOrderItems(caller: Data, body: Record<string, unknown>, supplierId: number): Promise<PurchaseOrder['items']> {
  const items: PurchaseOrder['items'] = [];
  for (const o of objects(body, 'items', { label: 'Itens' })) {
    const product = await caller.data.products.fetchById(int(o, 'productId', { label: 'Produto' }));
    if (!product) throw fail(SupplierErrors.ProductMissing, 'catalog.productMissing');
    if (product.supplierId !== supplierId) throw fail(SupplierErrors.ProductNotOfSupplier, 'catalog.productNotOfSupplier', { name: product.name });
    items.push({
      productId: product.id,
      quantity: int(o, 'quantity', { label: 'Quantidade', min: 1, max: 100_000 }),
      cost: int(o, 'cost', { label: 'Custo', min: 0, required: false }) ?? product.cost,
    });
  }
  return items;
}
