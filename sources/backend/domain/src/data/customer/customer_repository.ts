/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Customer } from 'petshop-shared-api';
import type { CustomerCriteria } from './customer_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type CustomerRepository = SequencedRepository<Customer, CustomerCriteria>;
