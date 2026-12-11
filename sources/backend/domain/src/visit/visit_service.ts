/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Visit } from './visit';
import type { Service } from '../service/service';

/**
 * A service of a visit (child of `Visit`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class VisitService {
  declare visit?: Visit;
  /** Position in the list, from 1. */
  declare position?: number;
  declare service?: Service;
}
