/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product } from 'petshop-shared-api';
import type { ProductCriteria } from './product_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type ProductRepository = SequencedRepository<Product, ProductCriteria>;
