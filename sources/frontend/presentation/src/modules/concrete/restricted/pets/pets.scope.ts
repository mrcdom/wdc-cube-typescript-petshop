/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the `/store/pets` concept: empty (the concept does not draw).
 */
import { Observable, Scope } from 'wdc-cube';

/** Scope of the pets concept: not published in any slot. */
@Observable
export class PetsScope extends Scope {}
