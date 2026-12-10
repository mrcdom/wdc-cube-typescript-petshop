/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { PurchaseOrder } from 'petshop-shared-api';
import type { PurchaseOrderCriteria } from './purchase_order_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type PurchaseOrderRepository = SequencedRepository<PurchaseOrder, PurchaseOrderCriteria>;
