/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the actions' implementations on the server (`XxxVerbImpl extends ApiImpl<XxxVerb>`): each one is the
 * listener its action's class runs through (`RestAction.run` → `listener.run`), installed at the server's boot
 * (`installServerApi`). What every implementation shares lives here:
 *
 * - **The listener** (`run`): a `ServerSession` runs the implementation in the process (`execute`), in the caller's
 *   context (its repo, its transaction). A client session, which may share the server's JavaScript context (the
 *   page's API in the disk build, the tests), goes on through the network, as on the client.
 * - **A request** (`respond`): a new action filled from what came (each field's codec: the conversion and the
 *   validation of the request), executed, its Outcome encoded as the response — the worker's route (`route`) and
 *   Nest's controllers.
 *
 * The implementation reads the action's fields (`action.id`) and its context from the session (`session.repo`).
 * The code of the server runs the actions as the client does (`new CampaignGet({ id }).run(session)`): code of the
 * server, trusted, so neither the profiles nor the request's codecs are checked again.
 */
import type { ActionListener, RestAction, RestActionClass, RestOutcome, RestResponse, Session } from 'petshop-shared-api';
import type { Profile } from 'petshop-shared-api';
import type { Route } from '../route';
import { bodyOfRequest, fillFromRequest, readsTextBody, responseOf, serverSessionOf, type ActionInput } from './resource';
import { ServerSession } from './server-session';

/** The Outcome of an action. */
export type OutcomeOf<A> = A extends RestAction<infer O> ? O : never;

/** The class of an action an implementation serves: its definition and a constructor of empty actions. */
export type ImplementedAction<A extends RestAction> = RestActionClass<A> & (new () => A);

/** The base of the implementations (see the file's comment). */
export abstract class ApiImpl<A extends RestAction = RestAction> implements ActionListener {
  constructor(
    /** The action's class: its route, profiles and response shape; the listener is installed in it. */
    readonly action: ImplementedAction<A>,
  ) {}

  /** The work: the action's fields in, its Outcome out (`action.outcome(...)`), in the session's context. */
  abstract execute(action: A, session: ServerSession): Promise<OutcomeOf<A>>;

  /** The listener: in the process for a server session; over the network for a client one. */
  run(action: RestAction, session: Session): Promise<RestOutcome> {
    return session instanceof ServerSession ? this.execute(action as A, session) : action.remote(session);
  }

  /** Becomes the listener of its action's class. */
  install(): void {
    this.action.listener = this;
  }

  /**
   * The response of an Outcome: the action's `encode`. An implementation that delivers what the Outcome does not carry
   * (a document it built) overrides it, keeping that per action (the implementation is one for every request).
   */
  encode(action: A, outcome: OutcomeOf<A>): RestResponse {
    return action.encode(outcome);
  }

  /** A request: a new action filled from what came, executed, its Outcome as the response. */
  async respond(input: ActionInput, session: ServerSession): Promise<Response> {
    const action = new this.action();
    fillFromRequest(action, input);
    return responseOf(this.encode(action, await this.execute(action, session)));
  }

  /** The action as a route of the neutral router (the worker): the route and the profiles are the action's. */
  route(): Route {
    const { route, profiles, simulated } = this.action;
    const textBody = readsTextBody(this.action);
    return {
      method: route.method,
      path: route.path,
      auth: profiles !== 'public',
      simulate: simulated,
      ...(Array.isArray(profiles) && { profiles: profiles as readonly Profile[] }),
      run: async (ctx) => {
        const body = await bodyOfRequest(ctx.request, textBody);
        return this.respond({ path: (name) => ctx.params[name], query: (name) => ctx.query.getAll(name), body }, serverSessionOf(ctx));
      },
    };
  }
}
