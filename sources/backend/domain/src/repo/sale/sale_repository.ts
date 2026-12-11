/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Sale } from 'petshop-shared-api';
import type { SaleCriteria } from './sale_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type SaleRepository = SequencedRepository<Sale, SaleCriteria>;
