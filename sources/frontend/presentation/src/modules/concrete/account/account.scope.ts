/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the `/account` concept: empty (the concept does not draw).
 */
import { Observable, Scope } from 'wdc-cube';

/** Scope of the account concept: not published in any slot. */
@Observable
export class AccountScope extends Scope {}
