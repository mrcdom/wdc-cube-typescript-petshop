/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Unit } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { UnitCriteria } from './unit_criteria';

export type UnitRepository = SequencedRepository<Unit, UnitCriteria>;
