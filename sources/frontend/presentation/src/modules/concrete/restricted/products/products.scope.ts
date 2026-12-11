/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the `/store/products` concept: empty (the concept does not draw).
 */
import { Observable, Scope } from 'wdc-cube';

/** Scope of the products concept: not published in any slot. */
@Observable
export class ProductsScope extends Scope {}
