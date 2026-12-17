/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the actions' implementations on the server (`XxxVerbImpl extends ApiImpl<XxxVerb>`): each one is the
 * listener its action's class runs through (`RestAction.run` → `listener.run`), installed at the server's boot
 * (`installServerApi`). The implementation reads the action's fields (`action.id`) and its context from the session
 * (`session.repo`), and answers with `action.outcome(...)`; it keeps no state (one for every request).
 *
 * Whoever runs an action does it as the client does: the worker's routes and Nest's controllers fill a new action
 * from the request (`fillFromRequest`), run it with the request's `ServerSession` and encode its Outcome
 * (`replyOf`); the server's own code runs another action in the process (`new CampaignGet({ id }).run(session)`):
 * code of the server, trusted, so neither the profiles nor the request's codecs are checked again.
 */
import type { ActionListener, RestAction, RestActionClass, RestOutcome, Session } from 'petshop-shared-api';
import { ServerSession } from './server-session';

/** The Outcome of an action. */
export type OutcomeOf<A> = A extends RestAction<infer O> ? O : never;

/** The class of an action an implementation serves: its definition and a constructor of empty actions. */
export type ImplementedAction<A extends RestAction> = RestActionClass<A> & (new () => A);

/** The base of the implementations (see the file's comment). */
export abstract class ApiImpl<A extends RestAction = RestAction> implements ActionListener {
  constructor(
    /** The action's class: the listener is installed in it. */
    readonly action: ImplementedAction<A>,
  ) {}

  /** The work: the action's fields in, its Outcome out (`action.outcome(...)`), in the session's context. */
  abstract execute(action: A, session: ServerSession): Promise<OutcomeOf<A>>;

  /**
   * The listener. The listener is the action class's, so it holds for the whole JavaScript context the server booted
   * in — and three of them also run the client: the disk build (the presentation and the page's API in one page, one
   * copy of the action classes), the backend tests (the actions called as a client, the server in the same process)
   * and the presentation tests (the fixture's API beside the presenters). A server session executes here, in the
   * process; a client session goes on over the network (the page's router, the tests' `fetch`), as on the client,
   * with its token, authentication and profiles. In the service worker and in Nest only server sessions arrive.
   */
  run(action: RestAction, session: Session): Promise<RestOutcome> {
    return session instanceof ServerSession ? this.execute(action as A, session) : action.remote(session);
  }

  /** Becomes the listener of its action's class. */
  install(): void {
    this.action.listener = this;
  }
}
