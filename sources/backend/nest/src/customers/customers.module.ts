/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customers and CEP (subject `customers`). One controller per prefix; each method fills the action from the
 * request (`filled`), runs it (its listener: the implementation in the core) and returns its Outcome as the response
 * (`replyOf`). Profiles come from the action (`@Action`); rules and validation, from the implementation.
 */
import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CepController } from './cep.controller';

@Module({ controllers: [CustomersController, CepController] })
export class CustomersModule {}
