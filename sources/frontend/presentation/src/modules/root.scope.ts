/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Root scopes: the body, the dialog layer and the notice; and the link, a common piece of the skeletons.
 */
import { Observable, observe, Scope, type AlertSeverity } from 'wdc-cube';

/** Scope published in the dialog slot: it has a title and knows how to close. */
export type IDialogScope = Scope & {
  /** Window title. */
  title: string;
  /** Request to close (the window's "X"). */
  onClose: () => Promise<void>;
};

/** Notice to the user (information or error), on top of everything. */
@Observable
export class AlertScope extends Scope {
  @observe() severity: AlertSeverity = 'info';
  @observe() title = '';
  @observe() message = '';

  onClose = Scope.ASYNC_ACTION;
}

/** A navigation link: label and destination (the action). */
@Observable
export class LinkScope extends Scope {
  @observe() label = '';

  onSelect = Scope.ASYNC_ACTION;
}

/** Root scope. */
@Observable
export class RootScope extends Scope {
  /** What fills the page: the door (sign-in) or the store's shell. */
  @observe() body?: Scope;
  /** The open dialog place, in the modal layer. */
  @observe() dialog?: IDialogScope;
  /** Kept: a notice explains a failure, and the flip that failed cannot take it along (rule 18). */
  @observe({ kept: true }) alert?: AlertScope;
}
