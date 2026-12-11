/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/settings` (Settings): sections as dedicated children (pattern 9.2), created on the
 * first visit and kept alive (the deck keeps each one); the active section is a parameter of the owner. The user
 * dialog (child place) notifies the list after saving (`refreshUsers`).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { createSection } from './create-section';
import type { SectionPresenter } from './section.presenter';
import { t } from '../../../../i18n/i18n';
import { SETTINGS_SECTIONS, SettingsKeys, type SettingsSection } from './settings.key';
import { SettingsScope } from './settings.scope';

/** The sections, with name and note in the current language. */
const sectionOptions = (): { id: SettingsSection; label: string; note: string }[] =>
  SETTINGS_SECTIONS.map((id) => ({ id, label: t(`settings.section.${id}.label`), note: t(`settings.section.${id}.note`) }));

/** Settings screen. */
export class SettingsPresenter extends CubePresenter<RootPresenter, SettingsScope> {
  private shell: RestrictedPresenter | undefined;
  /** The live sections (in the journal: replaced, never changed in place; rule 18); released with the owner. */
  private readonly alive = Scope.property(this.scope, new Map<SettingsSection, SectionPresenter>());
  /** The shell's unit (in the journal). */
  private readonly unit = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SettingsScope()),
    );
  }

  /** The unit being worked in. */
  get unitId(): number {
    return this.unit();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SettingsKeys(this.app, intent);
    // on every call: the shell comes from the level above (rule 1); the slot is used straight from the keys
    const shell = keys.owner;
    this.shell = shell;
    if (!shell || !(await shell.allowEntry('settings', intent))) return false;
    keys.screen = this; // the user dialog notifies the list after saving
    if (initialization) {
      this.scope.sections = sectionOptions();
      this.scope.onSelectSection = this.action(this.onSelectSection);
    }
    this.unit(shell.unitId);
    this.showUnitLabel();
    this.activate(keys.section);
    keys.parentSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SettingsKeys(this.app, intent);
    keys.section = (SETTINGS_SECTIONS as readonly string[]).includes(this.scope.section) ? (this.scope.section as SettingsSection) : 'unit';
  }

  /** Called by the user dialog after saving or deleting. */
  refreshUsers(): void {
    this.alive().get('users')?.reload();
  }

  /**
   * Called by whoever saved something the session shows (the unit data, the user themselves), from inside
   * the save action: the shell rereads the session (and may travel, if the unit or the profile changed); here, the
   * unit name and the user list (which shows the unit names) follow.
   */
  async sessionChanged(): Promise<void> {
    await this.shell?.refreshSession();
    // the new profile may no longer see Settings: the shell has already taken the person to another screen
    if (!this.app.lastPlace.contains(SettingsKeys.place)) return;
    this.showUnitLabel();
    this.refreshUsers();
  }

  private showUnitLabel(): void {
    const unitId = this.unit();
    this.scope.unitLabel = this.app.session?.units.find((unit) => unit.id === unitId)?.name ?? '';
  }

  protected async onSelectSection(id: string): Promise<void> {
    const section = SETTINGS_SECTIONS.find((known) => known === id);
    if (!section || section === this.scope.section) return;
    this.activate(section);
    this.updateHistory(); // same place: no flip (rule 7)
  }

  /** Creates the section on the first visit (all of them stay alive) and activates it. */
  private activate(id: SettingsSection): void {
    let section = this.alive().get(id);
    if (!section) {
      section = createSection(id, this);
      const alive = new Map(this.alive());
      alive.set(id, section);
      this.alive(alive);
      this.scope[id] = section.scope;
    }
    this.scope.section = id;
    section.activate();
  }
}
