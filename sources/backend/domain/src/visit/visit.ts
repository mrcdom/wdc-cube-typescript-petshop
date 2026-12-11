/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { VisitStatus } from 'petshop-shared-api';
import type { Unit } from '../unit/unit';
import type { Pet } from '../pet/pet';
import type { User } from '../user/user';
import type { VisitService } from './visit_service';
import type { VisitEvent } from './visit_event';

/**
 * A visit of the schedule.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Visit {
  declare id?: number;
  declare unit?: Unit;
  declare pet?: Pet;
  /** In order (child table `visit_services`). */
  declare services?: VisitService[];
  declare professional?: User;
  /** `YYYY-MM-DDTHH:MM`. */
  declare start?: string;
  /** `YYYY-MM-DDTHH:MM`. */
  declare end?: string;
  declare status?: VisitStatus;
  /** Translatable. */
  declare notes?: string;
  /** The status history, in order (child table `visit_events`). */
  declare events?: VisitEvent[];
}
