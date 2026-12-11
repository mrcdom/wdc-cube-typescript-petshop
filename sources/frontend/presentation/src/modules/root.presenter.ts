/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The application presenter: lists the places, keeps the session, offers the body and
 * dialog slots and shows the notices.
 *
 * Split: the place list is declared in `app-places.ts`, reading and ending the session on the API in
 * `session-api.ts` and the day turnover in `day-watch.ts`. The root keeps the session and changes the scope.
 */
import { ApplicationPresenter, Logger, type AlertSeverity, type FlipIntent, type HistoryManager, type ScopeSlot } from 'wdc-cube';
import type { Session } from '../domain/index';
import { t } from '../i18n/i18n';
import { Clock, HttpClient } from '../infra/index';
import { appPlaces } from './app-places';
import { SignInKeys } from './concrete/account/sign-in/sign-in.key';
import { RestrictedKeys } from './concrete/restricted/restricted.key';
import { DayWatch } from './day-watch';
import { RootKeys } from './root.key';
import { AlertScope, RootScope, type IDialogScope } from './root.scope';
import { closeSession, fetchSession } from './session-api';

const LOG = Logger.get('Petshop.RootPresenter');

/** The application presenter. */
export class RootPresenter extends ApplicationPresenter<RootScope> {
  private readonly bodySlot: ScopeSlot = (scope) => {
    this.scope.body = scope ?? undefined;
  };

  private readonly dialogSlot: ScopeSlot = (scope) => {
    if (this.scope.dialog === scope) return;
    this.scope.dialog = (scope ?? undefined) as IDialogScope | undefined;
    if (this.scope.dialog && typeof this.scope.dialog.onClose !== 'function') {
      LOG.error(`Dialog without onClose: ${this.scope.dialog.constructor.name}`);
    }
  };

  /** The open session (loaded at sign-in and when coming back to the application, rule 15). */
  private currentSession: Session | undefined;
  private expired: () => Promise<void> = async () => {};
  /** The day turnover: the last day `checkDay` saw and who subscribed. */
  private readonly days = new DayWatch(Clock.INSTANCE.today());

  constructor(historyManager: HistoryManager) {
    super(historyManager, new RootScope());
    // The places an address can name (read here, in the constructor: see app-places.ts).
    this.setPlaces(appPlaces());
  }

  /** Starts the application at the current address; returns the cleanup (for the view's owner). */
  initialize(): () => void {
    let initialized = false;
    const bootstrap = async () => {
      try {
        await this.kickStart(RootKeys.place);
        initialized = true;
      } catch (error) {
        LOG.error('Partida', error);
        this.release();
      }
    };
    bootstrap().catch(LOG.caught);
    return () => {
      if (initialized) this.release();
    };
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new RootKeys(this, intent);

    if (initialization) {
      this.expired = this.action(this.onSessionExpired);
      HttpClient.INSTANCE.onUnauthorized = () => void this.expired();
      // The session is the data the navigation needs to decide (the guard): loaded at startup.
      await this.restoreSession();
      // kickStart calls the root with `last` even when the address is deep, and travels afterwards. The root only
      // rereads the address (the recorded exception to rule 8): if the destination is not the root, it lets it travel.
      const target = this.newIntentFromString(this.historyManager.location);
      if (target.place !== this.rootPlace) return false;
    }

    if (last) {
      // The root alone is not a screen: the store decides (sign-in or the profile's entry).
      this.bodySlot(undefined);
      await this.flipToIntent(intent.redirect(RestrictedKeys.place));
      return false;
    }

    keys.parentSlot = this.bodySlot;
    keys.dialogSlot = this.dialogSlot;
    return true;
  }

  // :: Session

  /** The open session, or `undefined`. */
  get session(): Session | undefined {
    return this.currentSession;
  }

  /**
   * Rereads the session from the server, after saving something it shows (the unit, the user themselves). Without a
   * session (401), returns `undefined`: the expired session notice already comes in on its turn (`onUnauthorized`).
   */
  async reloadSession(): Promise<Session | undefined> {
    const session = await fetchSession();
    if (session) this.applySession(session);
    return session;
  }

  /** Keeps the session (sign-in) or forgets it (sign-out). */
  applySession(session: Session | undefined): void {
    this.currentSession = session;
  }

  /**
   * Sends to sign-in carrying the refused destination. Keys from the state, even in the middle of a flip: what
   * matters of the refused intent goes explicitly in `next`.
   */
  async demandSignIn(refused?: FlipIntent): Promise<void> {
    // the store with nothing more is sign-in's default destination: it does not need to go in `next`
    const useful = refused && (refused.place !== RestrictedKeys.place || refused.getQueryString() !== '');
    await new SignInKeys(this).withNext(useful ? refused : undefined).flip();
  }

  /** After sign-in: the stored destination, or the store's entry. */
  async enter(next: string | undefined): Promise<void> {
    if (next) {
      try {
        await this.flipToIntentString(next);
        return;
      } catch (caught) {
        LOG.warn(`Invalid stored destination: ${next}`, caught);
      }
    }
    await new RestrictedKeys(this).flip();
  }

  /**
   * Signs out: closes the session and goes back to sign-in. The local token is discarded even if the server fails
   * (`SessionDelete`); that is why going to sign-in does not depend on the response either — without it, the person
   * would stay in the shell already without a session, and each screen would fail instead of leading to sign-in.
   */
  async signOut(): Promise<void> {
    try {
      await closeSession();
    } catch (caught) {
      LOG.warn('Sign-out: the server did not confirm the end of the session', caught);
    } finally {
      HttpClient.INSTANCE.token = undefined;
      this.applySession(undefined);
    }
    await new SignInKeys(this).flip();
  }

  private async restoreSession(): Promise<void> {
    try {
      this.applySession(await fetchSession());
    } catch (caught) {
      // without the session, the guard sends to sign-in; the failure stays notified
      this.unexpected(t('root.sessionLost'), caught);
    }
  }

  /** The API answered 401 with an open session: the session expired. */
  protected async onSessionExpired(): Promise<void> {
    if (!this.currentSession) return;
    this.applySession(undefined);
    this.alert('info', t('root.sessionEndedTitle'), t('root.sessionEnded'));
    await this.demandSignIn(this.newFlipIntent(this.lastPlace));
  }

  // :: Day turnover

  /**
   * Subscribes to the day turnover. The presenter passes an ACTION (`this.action(...)`): the notice comes from outside and
   * takes its turn (rule 19); one from an already released presenter is discarded. Returns the cancellation, which the
   * subscriber calls on `release`.
   */
  watchDay(listener: (today: string) => void): () => void {
    return this.days.watch(listener);
  }

  /**
   * Checks whether the day turned over since the last time and, if it did, notifies the subscribers. The clock does not watch
   * itself: the renderer calls this when the person comes back (focus, visibility) or acts (tap, key), and
   * minute by minute. Cheap: compares two dates.
   */
  checkDay(): void {
    this.days.check(Clock.INSTANCE.today());
  }

  // :: Notices

  override unexpected(message: string, error: unknown): void {
    super.unexpected(message, error);
    this.alert('error', t('root.unexpectedTitle'), message);
  }

  override alert(severity: AlertSeverity, title: string, message: string, onClose?: () => Promise<void>): void {
    const alert = new AlertScope();
    alert.severity = severity;
    alert.title = title;
    alert.message = message;
    alert.onClose = this.action(async () => {
      this.scope.alert = undefined;
      if (onClose) await onClose();
    });
    alert.update = this.update;
    this.scope.alert = alert;
  }
}
