/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the `/store/suppliers` concept: empty (the concept does not draw).
 */
import { Observable, Scope } from 'wdc-cube';

/** Scope of the suppliers concept: not published in any slot. */
@Observable
export class SuppliersScope extends Scope {}
