/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The contract of the Settings sections: dedicated children (pattern 9.2), all alive after the first visit (the
 * deck keeps what was typed when going back to a section). None has a parameter of its own: the active section belongs to the owner.
 * Each section lives in its own file (`*-section.presenter.ts`); `createSection` creates them.
 */
import { ChildPresenter, Scope, untracked } from 'wdc-cube';
import { type SettingsSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';

export const message = (caught: unknown) => (caught instanceof Error ? caught.message : String(caught));

/** The section's contract with the owner. */
export abstract class SectionPresenter<S extends SettingsSectionScope = SettingsSectionScope> extends ChildPresenter<SettingsPresenter, S> {
  protected pending = 0;
  /** Signature of what is at hand (the unit, for the sections that depend on it); in the journal (rule 18). */
  private readonly loaded: (value?: string) => string;

  protected constructor(owner: SettingsPresenter, create: () => S) {
    // new object: outside the flip journal (NEW_SCOPE_NOTE in modules/links.ts)
    super(owner, untracked(create));
    untracked(() => {
      this.scope.onRetry = this.action(async () => this.reload());
      this.bind(this.scope);
    });
    this.loaded = Scope.property(this.scope, '');
  }

  /** The section became the active one (or the owner passed through the path): loads what is missing, after the commit. */
  activate(): void {
    if (this.signature() === this.loaded()) return;
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
    this.afterCommit(() => this.load());
  }

  /** Reloads (whoever changed the data calls it). */
  reload(): void {
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
    void this.load();
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  protected bind(_scope: S): void {}

  protected signature(): string {
    return String(this.owner.unitId);
  }

  protected abstract fetch(): Promise<unknown>;

  protected abstract fill(data: unknown): void;

  protected say(text: string, error = false): void {
    this.scope.message = text;
    this.scope.messageIsError = error;
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      this.fetch(),
      (data) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.ready = true;
        this.fill(data);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = message(caught);
        this.loaded('');
      },
    );
  }
}
