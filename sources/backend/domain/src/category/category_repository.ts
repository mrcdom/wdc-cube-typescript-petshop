/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Category } from 'petshop-shared-api';
import type { CategoryCriteria } from './category_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type CategoryRepository = SequencedRepository<Category, CategoryCriteria>;
