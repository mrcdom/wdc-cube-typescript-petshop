/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the `/store/customers` concept: empty (the concept does not draw).
 */
import { Observable, Scope } from 'wdc-cube';

/** Scope of the customers concept: not published in any slot. */
@Observable
export class CustomersScope extends Scope {}
