/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Service } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { ServiceCriteria } from './service_criteria';

export type ServiceRepository = SequencedRepository<Service, ServiceCriteria>;
