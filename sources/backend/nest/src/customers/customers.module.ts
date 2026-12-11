/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customers and CEP (subject `customers`). One controller per prefix; each method instantiates the core Resource
 * with the dependencies, passes path, query and body through the action's fluent form and returns the Outcome as the
 * response (`execute`). Profiles come from the action (`@Action`); rules and validation, from the Resource.
 */
import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CepController } from './cep.controller';

@Module({ controllers: [CustomersController, CepController] })
export class CustomersModule {}
