/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockLevel } from 'petshop-shared-api';
import type { PetshopRepository } from '../petshop_repository';
import type { StockLevelCriteria } from './stock_level_criteria';
import type { StockLevelKey } from './stock_level_key';

export type StockLevelRepository = PetshopRepository<StockLevel, StockLevelCriteria, StockLevelKey>;
