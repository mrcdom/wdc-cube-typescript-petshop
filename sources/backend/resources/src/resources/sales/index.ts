/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `sales` subject on the server: os Resources de vendas, PDV, pagamento e recibo (a tabela que o roteador do worker
 * usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { PaymentAuthorizeResource } from './PaymentAuthorizeResource';
import { SaleCreateResource } from './SaleCreateResource';
import { SaleExportResource } from './SaleExportResource';
import { SaleGetResource } from './SaleGetResource';
import { SaleQueryResource } from './SaleQueryResource';
import { SaleReceiptGetResource } from './SaleReceiptGetResource';
import { SaleUpdateResource } from './SaleUpdateResource';

export { PaymentAuthorizeResource, SaleCreateResource, SaleExportResource, SaleGetResource, SaleQueryResource, SaleReceiptGetResource, SaleUpdateResource };

/** Os Resources do assunto, na ordem de busca do roteador (a mesma das rotas de antes). */
export const SALE_RESOURCES: readonly ResourceClass[] = [
  SaleQueryResource,
  SaleExportResource,
  SaleCreateResource,
  SaleGetResource,
  SaleUpdateResource,
  PaymentAuthorizeResource,
  SaleReceiptGetResource,
];
