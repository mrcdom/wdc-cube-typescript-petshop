/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customers and CEP (subject `customers`). One controller per prefix; each method hands the request (`@Input`)
 * to the action's implementation in the core (`implement`), which returns its Outcome as the response. Profiles
 * come from the action (`@Action`); rules and validation, from the implementation.
 */
import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CepController } from './cep.controller';

@Module({ controllers: [CustomersController, CepController] })
export class CustomersModule {}
