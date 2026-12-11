/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { VisitStatus } from 'petshop-shared-api';
import type { Visit } from './visit';
import type { User } from '../user/user';

/**
 * A status change of a visit (child of `Visit`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class VisitEvent {
  declare visit?: Visit;
  /** Position in the list, from 1. */
  declare position?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  declare at?: string;
  declare status?: VisitStatus;
  declare user?: User;
  /** Translatable. */
  declare note?: string;
}
