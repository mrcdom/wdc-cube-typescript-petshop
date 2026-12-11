/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Visit } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { VisitCriteria } from './visit_criteria';

export type VisitRepository = SequencedRepository<Visit, VisitCriteria>;
