/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The application presenter: lists the places, keeps the session, offers the body and
 * dialog slots and shows the notices.
 *
 * Split: the place list is declared in `app-places.ts`, reading and ending the session on the API in
 * `session-api.ts` and the day turnover in `day-watch.ts`. The root keeps the session and changes the scope.
 *
 * The address is sealed per session: the server issues a key at sign-in (`UserSession.addressKey`), kept in
 * `sessionStorage` next to the token, and the root installs the history codec (`createHistoryCodec`, AES-SIV over the
 * query; the path stays plain) with it — in the constructor, before `kickStart` reads the address, so an F5 reopens
 * the sealed screen. Sign-in replaces the key, sign-out removes it; an expired session keeps it until the next
 * sign-in, so the way back (`next`) stays sealed. An address sealed with another key (tampered with, another
 * session's, a key that changed) opens the place in its default state; an address without an envelope (an old
 * bookmark) opens as before. Before sign-in there is no key: a deep link sealed by another session goes through the
 * guard as it is, and after sign-in it opens the place in its default state. Installing or removing the codec while
 * running republishes the address on screen: only its form changes (sealed or plain), and the history writes it over
 * the entry, so Back does not stop at the same screen twice.
 */
import { ApplicationPresenter, Logger, type AlertSeverity, type FlipIntent, type HistoryManager, type Place, type ScopeSlot } from 'wdc-cube';
import { createHistoryCodec } from 'wdc-cube/codec';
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
  /** The key the installed history codec seals with (`undefined`: the addresses travel plain). */
  private addressKey: string | undefined;
  /** `kickStart` is over: changing the codec republishes the address. */
  private started = false;

  constructor(historyManager: HistoryManager) {
    super(historyManager, new RootScope());
    // The places an address can name (read here, in the constructor: see app-places.ts).
    this.setPlaces(appPlaces());
    // Before kickStart, which reads the address first: the stored key opens what it sealed (F5).
    this.sealAddresses(HttpClient.INSTANCE.addressKey);
  }

  override async kickStart(safePlace: Place): Promise<void> {
    await super.kickStart(safePlace);
    this.started = true;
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

  /** Sign-in: keeps the token and the address key and seals the addresses from here on. */
  openSession(session: Session): void {
    HttpClient.INSTANCE.token = session.token;
    this.adoptAddressKey(session.addressKey);
    this.applySession(session);
  }

  /** The session's key: stored next to the token and installed (republishing the address when running: written over the entry). */
  private adoptAddressKey(key: string): void {
    HttpClient.INSTANCE.addressKey = key;
    if (this.sealAddresses(key) && this.started) this.updateHistory();
  }

  /**
   * Installs the history codec of `key`, or removes it (`undefined`). Returns whether it changed. A key the codec
   * does not accept (a damaged storage) is forgotten: the addresses travel plain.
   */
  private sealAddresses(key: string | undefined): boolean {
    let codec: HistoryManager['codec'];
    let accepted = key;
    if (key) {
      try {
        codec = createHistoryCodec(key);
      } catch (caught) {
        LOG.warn('Address key not accepted: the addresses travel plain', caught);
        HttpClient.INSTANCE.addressKey = accepted = undefined;
      }
    }
    if (accepted === this.addressKey) return false;
    this.addressKey = accepted;
    this.historyManager.codec = codec;
    return true;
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
    // after the flip, so the screen being left is never published plain; then the sign-in address, republished plain
    // over its own entry (the same state in another form)
    HttpClient.INSTANCE.addressKey = undefined;
    if (this.sealAddresses(undefined)) this.updateHistory();
  }

  private async restoreSession(): Promise<void> {
    try {
      const session = await fetchSession();
      // the server's key for this session (the same one, unless the storage lost it)
      if (session) this.adoptAddressKey(session.addressKey);
      this.applySession(session);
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
