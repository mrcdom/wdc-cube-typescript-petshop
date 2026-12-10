/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import type { User } from 'petshop-shared-api';
import type { SequencedRepository } from '../sequenced_repository';
import type { UserCriteria } from './user_criteria';

export type UserRepository = SequencedRepository<User, UserCriteria>;
