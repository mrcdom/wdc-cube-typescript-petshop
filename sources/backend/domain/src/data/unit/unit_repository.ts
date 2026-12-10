/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { Unit } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { UnitCriteria } from './unit_criteria';

export type UnitRepository = SequencedRepository<Unit, UnitCriteria>;
