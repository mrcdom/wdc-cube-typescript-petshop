/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Guard of the restricted area and the store's shell: without a session, sends to sign-in carrying the destination; with
 * a session, draws the shell (menu and header) and offers the body to the screens. Each screen asks for entry by
 * section (`allowEntry`), according to the profile.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type Place, type ScopeSlot } from 'wdc-cube';
import { profileLabel, type Session } from '../../../domain/index';
import { t } from '../../../i18n/i18n';
import { readStored, writeStored } from '../../../infra/index';
import type { RootPresenter } from '../../root.presenter';
import { RestrictedKeys } from './restricted.key';
import { NavItemScope, RestrictedScope } from './restricted.scope';
import { SECTIONS, sectionsFor, type Section, type SectionId } from './sections';
import { TourPresenter } from './tour/tour.presenter';

/**
 * Key in `localStorage` of the collapsed menu. It is the user's preference, not the screen's identity: it stays
 * out of the address (a link sent to a colleague opens with their menu).
 */
const MENU_KEY = 'petshop:menu';

/** Session guard and the store's shell. */
export class RestrictedPresenter extends CubePresenter<RootPresenter, RestrictedScope> {
  private dialogSlot: ScopeSlot = NOOP_VOID;
  /** The open tour (dedicated child, released with the shell); in the journal, so a failed flip gives it back (rule 18). */
  private readonly tour = Scope.property(this.scope, undefined as TourPresenter | undefined);
  private readonly bodySlot: ScopeSlot = (scope) => {
    this.scope.body = scope ?? undefined;
  };

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new RestrictedScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new RestrictedKeys(this.app, intent);
    // the slot of the level above in a local: the same name is passed on, to the body (keys.parentSlot = this.bodySlot)
    const parentSlot = keys.parentSlot;
    // a field, not a local: the tour, opened outside the flip, uses it too
    this.dialogSlot = keys.dialogSlot;

    const session = this.app.session;
    if (!session) {
      // Keys from the state in the middle of the flip, and that is right: what matters of the intent in transit goes
      // explicitly in `next`, and sign-in brings the person back to it later (rule 11).
      await this.app.demandSignIn(intent);
      return false;
    }

    keys.owner = this;
    if (initialization) {
      this.scope.onSelectUnit = this.action(this.onSelectUnit);
      this.scope.onSignOut = this.action(this.onSignOut);
      this.scope.onOpenTour = this.action(this.onOpenTour);
      this.scope.onToggleMenu = this.action(this.onToggleMenu);
      this.scope.menuExpanded = readStored('local', MENU_KEY) !== 'collapsed';
      this.showSession(session);
    }

    this.scope.unitId = this.unitOf(keys.unit, session);
    this.markCurrent(intent.place);
    parentSlot(this.scope);

    if (last) {
      // The area alone is not a screen: goes to the profile's entry screen, with the intent in transit.
      await this.app.flipToIntent(intent.redirect(this.landingPlace(session)));
      return false;
    }
    // The tour is a shell dialog OVER the current screen, which stays on the path (and alive) behind it.
    this.arrangeTour(keys.tour);
    keys.parentSlot = this.bodySlot;
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new RestrictedKeys(this.app, intent);
    const session = this.app.session;
    // the user's default unit stays out of the address
    keys.unit = session && this.scope.unitId !== this.defaultUnit(session) ? this.scope.unitId : undefined;
    keys.tour = this.tour()?.scope.page;
  }

  /** Closes the tour: same face, no flip (rule 7). Called by the tour's own close action. */
  closeTour(): void {
    this.arrangeTour(undefined);
    this.updateHistory();
  }

  /**
   * Called at the start of each section screen's `applyParameters`, BEFORE any network request.
   * Refuses on the screen's behalf, in the middle of the flip: redirects with the intent the screen passed.
   */
  async allowEntry(section: SectionId, intent: FlipIntent): Promise<boolean> {
    const session = this.app.session;
    if (session && this.allows(section, session)) return true;
    await this.app.flipToIntent(intent.redirect(session ? this.landingPlace(session) : RestrictedKeys.place));
    return false;
  }

  /**
   * Whoever saves something the session shows (the unit data, the user themselves) notifies the shell, from inside
   * the save action (which already has the turn): it rereads the session from the server and redraws the header, the
   * unit picker and the menu. If the profile changed or the unit being worked in left the list, it travels to the
   * same address, as in the unit switch (`onSelectUnit`): each screen's guard decides again
   * (`allowEntry` sends to the profile's entry what it no longer sees) and the screens reload by the unit, which
   * goes back to the default. Otherwise only the address follows (the default unit may have changed).
   */
  async refreshSession(): Promise<void> {
    const before = this.app.session;
    const session = await this.app.reloadSession();
    if (!session) return;
    this.showSession(session);
    const lostUnit = !session.units.some((unit) => unit.id === this.scope.unitId);
    if (lostUnit || before?.user.profile !== session.user.profile) {
      const left = before?.units.find((unit) => unit.id === this.scope.unitId)?.name ?? t('shell.previousUnit');
      // the trip is born from the state (rule 8); the lost unit leaves, and the shell picks the default
      const intent = this.app.newFlipIntent(this.app.lastPlace);
      if (lostUnit) new RestrictedKeys(this.app, intent).unit = undefined;
      await this.app.flipToIntent(intent);
      // the notice comes after the trip: a new scope created before would be bound by the view in the middle of it
      if (lostUnit) this.app.alert('info', t('shell.unitChangedTitle'), t('shell.unitChanged', { unit: left }));
    } else {
      this.updateHistory({ replace: true }); // the same screen, its address rewritten in place
    }
  }

  /** The unit being worked in. */
  get unitId(): number {
    return this.scope.unitId;
  }

  /**
   * The unit is the context of everything that is open (the screen and the dialogs over it), and only the shell
   * knows it changed. That is why, and not out of carelessness with rule 7, it switches by a trip to its own
   * address with the new unit: each presenter on the path receives `applyParameters`, compares the unit
   * with that of the load at hand (rule 17) and reloads what depended on it. No screen needs a separate
   * notice, and a failed flip gives back the previous unit.
   */
  protected async onSelectUnit(unitId: number): Promise<void> {
    const session = this.app.session;
    if (!session?.units.some((unit) => unit.id === unitId) || unitId === this.scope.unitId) return;
    // the trip is born from the state (rule 8); only the unit changes
    const intent = this.app.newFlipIntent(this.app.lastPlace);
    new RestrictedKeys(this.app, intent).unit = unitId === this.defaultUnit(session) ? undefined : unitId;
    await this.app.flipToIntent(intent);
  }

  protected async onSignOut(): Promise<void> {
    await this.app.signOut();
  }

  /** Opens or collapses the sections menu and remembers the choice in the browser. */
  protected async onToggleMenu(): Promise<void> {
    this.scope.menuExpanded = !this.scope.menuExpanded;
    writeStored('local', MENU_KEY, this.scope.menuExpanded ? undefined : 'collapsed');
  }

  /** Opens the tour over the current screen: same face, no flip (rule 7). */
  protected async onOpenTour(): Promise<void> {
    this.arrangeTour(1);
    this.updateHistory();
  }

  /**
   * Opens the tour on the page, or closes it (`undefined`). The one leaving is released after the commit: a failed
   * flip still finds it alive (pattern 9.1); outside a flip, right away.
   */
  private arrangeTour(page: number | undefined): void {
    const current = this.tour();
    if (page === undefined) {
      if (current) {
        this.tour(undefined);
        this.afterCommit(() => current.release());
      }
      return;
    }
    const tour = current ?? new TourPresenter(this);
    if (!current) this.tour(tour);
    tour.show(page, this.dialogSlot);
  }

  private allows(section: SectionId, session: Session): boolean {
    return SECTIONS.some((item) => item.id === section && item.profiles.includes(session.user.profile));
  }

  private landingPlace(session: Session): Place {
    return (sectionsFor(session.user.profile)[0] ?? SECTIONS[0]!).place;
  }

  /** The requested unit, if it is the user's (rule 10: the allowed list comes from the session); otherwise the default. */
  private unitOf(requested: number | undefined, session: Session): number {
    return requested !== undefined && session.units.some((unit) => unit.id === requested) ? requested : this.defaultUnit(session);
  }

  /** The user's default unit (the first): stays out of the address. */
  private defaultUnit(session: Session): number {
    return session.units[0]?.id ?? 0;
  }

  /**
   * Header and menu of the session: built when the shell is created (rebuilt on each sign-in) and again when the session
   * changes (`refreshSession`). The menu items that stay are the same objects (rule 16).
   */
  private showSession(session: Session): void {
    const { user } = session;
    this.scope.userName = user.name;
    this.scope.userInitials = user.initials;
    this.scope.userHue = user.hue;
    this.scope.profileLabel = profileLabel(user.profile);
    const units = session.units.map((unit) => ({ id: unit.id, label: `${unit.name} (${unit.state})` }));
    if (JSON.stringify(units) !== JSON.stringify(this.scope.units)) this.scope.units = units;
    const current = this.scope.menu;
    const menu = sectionsFor(user.profile).map((section) => current.find((item) => item.identity === section.id) ?? this.navItem(section));
    if (menu.length !== current.length || menu.some((item, index) => item !== current[index])) this.scope.menu = menu;
  }

  private navItem(section: Section): NavItemScope {
    // new object: outside the journal (NEW_SCOPE_NOTE in modules/links.ts)
    const item = untracked(() => new NavItemScope());
    item.identity = section.id;
    item.label = section.label;
    item.icon = section.icon;
    item.onSelect = this.action(async () => {
      await this.app.flip(section.place);
    });
    item.update = this.update;
    return item;
  }

  private markCurrent(place: Place): void {
    for (const item of this.scope.menu) {
      const section = SECTIONS.find((candidate) => candidate.id === item.identity);
      item.current = !!section && place.contains(section.place);
    }
  }
}
