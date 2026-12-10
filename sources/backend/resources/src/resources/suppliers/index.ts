/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `suppliers` no servidor: os Resources de fornecedores e pedidos de compra (a tabela que o roteador do worker usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { PurchaseOrderCreateResource } from './PurchaseOrderCreateResource';
import { PurchaseOrderQueryResource } from './PurchaseOrderQueryResource';
import { PurchaseOrderUpdateResource } from './PurchaseOrderUpdateResource';
import { SupplierCreateResource } from './SupplierCreateResource';
import { SupplierDeleteResource } from './SupplierDeleteResource';
import { SupplierGetResource } from './SupplierGetResource';
import { SupplierQueryResource } from './SupplierQueryResource';
import { SupplierUpdateResource } from './SupplierUpdateResource';

export {
  PurchaseOrderCreateResource,
  PurchaseOrderQueryResource,
  PurchaseOrderUpdateResource,
  SupplierCreateResource,
  SupplierDeleteResource,
  SupplierGetResource,
  SupplierQueryResource,
  SupplierUpdateResource,
};

/** Os Resources do assunto, na ordem de busca do roteador. */
export const SUPPLIER_RESOURCES: readonly ResourceClass[] = [
  SupplierQueryResource,
  SupplierGetResource,
  SupplierCreateResource,
  SupplierUpdateResource,
  SupplierDeleteResource,
  PurchaseOrderQueryResource,
  PurchaseOrderCreateResource,
  PurchaseOrderUpdateResource,
];
