/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Supplier } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { SupplierCriteria } from './supplier_criteria';

export type SupplierRepository = SequencedRepository<Supplier, SupplierCriteria>;
