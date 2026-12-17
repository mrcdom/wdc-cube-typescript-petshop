/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session` on the server: checks login and password and opens the session with a new token.
 *
 * The body is read leniently (malformed JSON or a non-object counts as empty → 422), as it always was.
 */
import { SessionCreate } from 'petshop-shared-api';
import { fetchOne, UserCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { checkPassword, newToken } from './credentials';
import { sessionOf } from './session_mapping';
import { userOf, userRecordProjection } from '../shared-data';

export class SessionCreateImpl extends ApiImpl<SessionCreate> {
  constructor() {
    super(SessionCreate);
  }

  async execute(action: SessionCreate, session: ServerSession): Promise<SessionCreate.Outcome> {
    const { repo } = session;
    // the action's own validation: both fields, as text
    const input = action.fields;
    if (typeof input['login'] !== 'string' || typeof input['password'] !== 'string') {
      throw fail(SessionCreate.Errors.CredentialsRequired, 'session.credentialsRequired');
    }
    // what depends on the data: the user exists and the password matches
    const login = input['login'].trim().toLowerCase();
    // prettier-ignore
    const found = await fetchOne(repo.users, new UserCriteria()
      .login().eq(login)
      .withProjection(userRecordProjection()));

    const user = found && userOf(found);
    if (!user || !(await checkPassword(repo, user, input['password']))) {
      throw fail(SessionCreate.Errors.CredentialsInvalid, 'session.credentialsInvalid');
    }
    return action.outcome({ session: await sessionOf(repo, session.server.secret, user, newToken(user)) });
  }
}
