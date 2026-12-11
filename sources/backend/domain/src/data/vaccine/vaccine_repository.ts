/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Vaccine } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { VaccineCriteria } from './vaccine_criteria';

export type VaccineRepository = SequencedRepository<Vaccine, VaccineCriteria>;
