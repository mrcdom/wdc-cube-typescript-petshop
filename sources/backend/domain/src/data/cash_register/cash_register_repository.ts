/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CashRegister } from 'petshop-shared-api';
import type { CashRegisterCriteria } from './cash_register_criteria';
import type { SequencedRepository } from '../sequenced_repository';

export type CashRegisterRepository = SequencedRepository<CashRegister, CashRegisterCriteria>;
