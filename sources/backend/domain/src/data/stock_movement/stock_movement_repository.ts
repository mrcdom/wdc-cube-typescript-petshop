/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockMovement } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { StockMovementCriteria } from './stock_movement_criteria';

export type StockMovementRepository = SequencedRepository<StockMovement, StockMovementCriteria>;
