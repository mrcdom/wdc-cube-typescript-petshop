/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * API errors: the error body, the structured definition (`RestErrorDef`), the thrown failure (`RestError`) and the common
 * errors (`RestErrors`). `RestErrorDef` and `RestError` refer to each other and stay together.
 */

/** Error body returned by the API: `{ code, message, reason? }` with the HTTP status. */
export interface RestErrorBody {
  /** Stable, generic code (`credentials`, `conflict`...). */
  code: string;
  /** Message for the person, in the request's language. */
  message: string;
  /**
   * Specific identifier of the declared error (`users.login_taken`), when the server threw an error with a
   * `reason`. Optional: whoever only reads `code` does not change.
   */
  reason?: string | undefined;
}

/**
 * Structured definition of an error: the HTTP status, the generic code and, in errors declared by a subject or an
 * action, the `reason` (specific identifier, `users.login_taken`). Declared as a constant in the subject
 * (`UnitErrors.UserNotFound`) or in the action (`UserCreate.Errors.LoginTaken`), and used on both sides: the server
 * throws with it (`fail(def, key)`: the response carries the `reason`), the client asks `error.is(def)`.
 *
 * `is` compares by `reason` when the definition has one; otherwise, by status and code (the generic errors of
 * `RestErrors`, which apply to any error of that kind).
 */
export class RestErrorDef {
  constructor(
    readonly status: number,
    readonly code: string,
    /** Specific identifier (`subject.case`, lowercase with `_`); absent in the generic errors. */
    readonly reason?: string | undefined,
    /** For whoever reads the code: when it happens. */
    readonly description = '',
  ) {}

  /** Is the error of this definition? (accepts any value: works directly in a `catch`) */
  is(error: unknown): error is RestError {
    if (!(error instanceof RestError) || error.status !== this.status || error.code !== this.code) return false;
    return this.reason === undefined || error.reason === this.reason;
  }

  /** A `RestError` of this definition, with the message already built (in the session's language). */
  error(message: string): RestError {
    return new RestError(this.status, { code: this.code, message, reason: this.reason }, this);
  }
}

/** Declares a structured error (`reason` in subject and action errors). */
export function restError(status: number, code: string, reason?: string, description?: string): RestErrorDef {
  return new RestErrorDef(status, code, reason, description);
}

/**
 * Failure of an action, thrown by `run`: a business failure (the server answered 4xx/5xx with `{ code, message }`) or a
 * network one (status 0, code `network`). The message is already in the session's language and is fit to show the person.
 */
export class RestError extends Error {
  /** HTTP status (0: no response). */
  readonly status: number;
  /** Code of the error body. */
  readonly code: string;
  /** Specific identifier, if the server sent one. */
  readonly reason: string | undefined;
  /** The definition it was created with, when known (on the server; on the client, see `is`). */
  readonly definition: RestErrorDef | undefined;

  constructor(status: number, body: RestErrorBody, definition?: RestErrorDef) {
    super(body.message);
    this.name = 'RestError';
    this.status = status;
    this.code = body.code;
    this.reason = body.reason;
    this.definition = definition;
  }

  /** Is it of the given definition (same status and code)? */
  is(definition: RestErrorDef): boolean {
    return definition.is(this);
  }

  /** The error response body. */
  toBody(): RestErrorBody {
    return { code: this.code, message: this.message, ...(this.reason !== undefined && { reason: this.reason }) };
  }
}

/** The errors common to the whole API (those any action can receive). */
export const RestErrors = {
  /** Malformed request: invalid JSON, parameter out of format. */
  BadRequest: restError(400, 'bad_request', undefined, 'malformed request (JSON, parameter)'),
  /** No session, or expired session. */
  Session: restError(401, 'session', undefined, 'no session or expired session'),
  /** The profile has no access, or the unit is not the user's. */
  Forbidden: restError(403, 'forbidden', undefined, 'profile without access or unit of another user'),
  /** The resource (or the route) does not exist. */
  NotFound: restError(404, 'not_found', undefined, 'resource or route does not exist'),
  /** The route exists with another method. */
  Method: restError(405, 'method_not_allowed', undefined, 'route exists with another method'),
  /** Conflict with the state of the data (duplicate, a status that does not allow it). */
  Conflict: restError(409, 'conflict', undefined, 'conflict with the state of the data'),
  /** Invalid field. */
  Validation: restError(422, 'validation', undefined, 'invalid field'),
  /** Unexpected server failure. */
  Internal: restError(500, 'internal', undefined, 'unexpected server failure'),
  /** Simulated demo failure (`/_demo/config`). */
  Simulated: restError(500, 'simulated_failure', undefined, 'simulated demo failure'),
  /** The requested unit does not exist. */
  UnitMissing: restError(400, 'bad_request', 'request.unit_missing', 'unit does not exist'),
  /** The requested unit is not the user's. */
  NotYourUnit: restError(403, 'forbidden', 'request.not_your_unit', 'unit of another user'),
  /** No response from the server (network). Only the client produces it. */
  Network: restError(0, 'network', undefined, 'no response from the server'),
} as const;
