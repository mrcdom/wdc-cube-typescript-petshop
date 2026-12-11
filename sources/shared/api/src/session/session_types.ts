/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `session` (resource `/session`): who logged in, with which profile and in which units, and the errors common to the
 * subject's actions. Loaded on login and when returning to the app (F5), by the application presenter (rule 15).
 *
 * Do not confuse `UserSession` (what the API returns on login: token, address key, user, units) with `Session` from
 * `rest_types` (what an action needs to run: token and language).
 */
import { restError } from '../rest_error';

/** User profiles. */
export const PROFILES = ['manager', 'receptionist', 'veterinarian', 'groomer', 'cashier'] as const;

/** User profile. */
export type Profile = (typeof PROFILES)[number];

/** The chain's unit, as the session knows it. */
export interface UnitSummary {
  /** Id. */
  id: number;
  /** Short name ("São Paulo"). */
  name: string;
  /** City. */
  city: string;
  /** State abbreviation. */
  state: string;
}

/** The session's user. */
export interface SessionUser {
  /** Id. */
  id: number;
  /** Full name. */
  name: string;
  /** Login. */
  login: string;
  /** Profile. */
  profile: Profile;
  /** Initials (avatar). */
  initials: string;
  /** Hue of the avatar color (0–359). */
  hue: number;
  /** Ids of the units where they work (the first is the default). */
  unitIds: number[];
}

/** Open session: what `SessionCreate` and `SessionGet` return. */
export interface UserSession {
  /** Access token (`Authorization: Bearer`). */
  token: string;
  /**
   * The key that seals this session's screen addresses (the history codec): 32 bytes in base64url, issued by the
   * server at sign-in and the same whenever the session is read again. Kept in `sessionStorage`, next to the token.
   */
  addressKey: string;
  /** User. */
  user: SessionUser;
  /** The user's units, in the order of `user.unitIds`. */
  units: UnitSummary[];
}

/** Login request. */
export interface SignInRequest {
  /** Login. */
  login: string;
  /** Password. */
  password: string;
}

/** Password of all demo users (shown on the login screen). */
export const DEMO_PASSWORD = 'petshop';

/** Demo user (the API generates the record from this list). */
export interface DemoUser {
  /** Login. */
  login: string;
  /** Full name. */
  name: string;
  /** Profile. */
  profile: Profile;
  /** Unit ids (the first is the default). */
  unitIds: number[];
}

/** One user of each profile, shown on the login screen. */
export const DEMO_USERS: readonly DemoUser[] = [
  { login: 'ana', name: 'Ana Ribeiro', profile: 'manager', unitIds: [1, 2, 3, 4] },
  { login: 'bruno', name: 'Bruno Carvalho', profile: 'receptionist', unitIds: [1] },
  { login: 'carla', name: 'Carla Menezes', profile: 'veterinarian', unitIds: [1, 2] },
  { login: 'davi', name: 'Davi Nogueira', profile: 'groomer', unitIds: [2] },
  { login: 'elisa', name: 'Elisa Prado', profile: 'cashier', unitIds: [3] },
];

/** Errors common to the subject's actions. */
export const SessionErrors = {
  /** Login and password missing when logging in. Historical API status and code: 422 `bad_request`. */
  CredentialsRequired: restError(422, 'bad_request', 'session.credentials_required', 'login or password missing'),
  /** Login missing when requesting password recovery. */
  LoginRequired: restError(422, 'bad_request', 'session.login_required', 'login missing'),
} as const;
