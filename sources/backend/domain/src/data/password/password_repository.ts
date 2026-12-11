/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { PasswordCriteria } from './password_criteria';
import type { PasswordRecord } from './password_record';
import type { PetshopRepository } from '../petshop_repository';

/** Changed passwords (key = user id; with no record the demo password applies). */
export type PasswordRepository = PetshopRepository<PasswordRecord, PasswordCriteria, number>;
