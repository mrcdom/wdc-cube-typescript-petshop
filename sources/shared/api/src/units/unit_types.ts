/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `units` (resources `/units` and `/users`, the Settings section): the chain's unit, the user, what
 * gets saved of each and the errors common to the subject's actions.
 */
import { restError, RestErrors } from '../rest_error';
import type { Profile } from '../session/session_types';

/** The chain's unit. */
export interface Unit {
  id: number;
  name: string;
  city: string;
  state: string;
  lat: number;
  long: number;
  /** Opening hours per weekday (0 = Sunday): `['08:00', '18:00']` or `null` closed. */
  hours: ([string, string] | null)[];
  /** Holidays (ISO dates). */
  holidays: string[];
  /** Monthly sales goal, in cents. */
  monthlyGoal: number;
}

/** User (record). */
export interface User {
  id: number;
  name: string;
  login: string;
  profile: Profile;
  unitIds: number[];
  initials: string;
  hue: number;
}

/** What can be changed in a unit (absent fields stay as they are). */
export type UnitChanges = Partial<Pick<Unit, 'name' | 'monthlyGoal' | 'hours' | 'holidays'>>;

/** What gets saved of a user. */
export interface UserDraft {
  name: string;
  /** Only on creation (does not change afterwards). */
  login?: string;
  profile: Profile;
  unitIds: number[];
  /** Absent: on creation, the demo password; on update, the previous one. */
  password?: string;
}

/**
 * The subject's errors. The specific ones have a `reason` (distinguishable on the client); field validation errors are the generic
 * `RestErrors.Validation` (the message says which field).
 */
export const UnitErrors = {
  /** The unit does not exist. */
  UnitNotFound: restError(404, 'not_found', 'units.unit_not_found', 'unit does not exist'),
  /** The unit is not the user's. */
  NotYourUnit: restError(403, 'forbidden', 'units.not_your_unit', 'unit of another user'),
  /** The user does not exist. */
  UserNotFound: restError(404, 'not_found', 'users.user_not_found', 'user does not exist'),
  /** A non-manager tried to change another user. */
  NotYourself: restError(403, 'forbidden', 'users.not_yourself', 'changing another user without being a manager'),
  /** Nobody changes their own profile. */
  OwnProfile: restError(422, 'validation', 'users.own_profile', 'changing one\'s own profile'),
  /** The login already belongs to another user. */
  LoginTaken: restError(409, 'conflict', 'users.login_taken', 'login already used'),
  /** Deleting oneself. */
  DeleteSelf: restError(409, 'conflict', 'users.delete_self', 'deleting oneself'),
  /** The user has future visits. */
  HasVisits: restError(409, 'conflict', 'users.has_visits', 'user with future visits'),
  /** Invalid field (name, opening hours, holiday, goal, profile, units, password): generic. */
  Invalid: RestErrors.Validation,
} as const;
