/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The contract of the Reports tabs: dedicated children (pattern 9.2), one per report. The owner (ReportsPresenter) creates
 * the active one, drops the one leaving, and delegates to each its part of `applyParameters`/`publishParameters`. Each tab
 * loads what is its own (with token and `deliver`), and does not reload if the unit, the period and its parameters
 * did not change (rule 17). Each tab lives in its own file (`*-tab.presenter.ts`); `createTab` creates them.
 */
import { ChildPresenter, Scope, untracked } from 'wdc-cube';
import type { Period } from '../../../../components/period-picker/period';
import { type ReportTabScope } from './report-tab.scope';
import type { ReportsKeys } from './reports.key';
import type { ReportsPresenter } from './reports.presenter';

/** Unit, period and today (from which the periods count): the context the owner passes to every tab. */
export interface TabContext {
  unit: number;
  period: Period;
  day: string;
}

/** The tab's contract with the owner (pattern 9.1). */
export abstract class ReportTabPresenter<S extends ReportTabScope = ReportTabScope> extends ChildPresenter<ReportsPresenter, S> {
  /** Load token (rule 6). */
  private pending = 0;
  /** Signature of what is loaded (in the journal: a failed flip gives it back). */
  private readonly loaded: (value?: string) => string;
  /** Current context (in the journal). */
  protected readonly context: (value?: TabContext) => TabContext;

  protected constructor(owner: ReportsPresenter, create: () => S) {
    // new object: outside the flip journal (NEW_SCOPE_NOTE in modules/links.ts)
    super(owner, untracked(create));
    untracked(() => {
      this.scope.onRetry = this.action(async () => this.reload());
      this.bind(this.scope);
    });
    this.loaded = Scope.property(this.scope, '');
    this.context = Scope.property<TabContext>(this.scope, { unit: 0, period: '30d', day: '' });
  }

  /** Establishes (or reestablishes) the tab's state from the address; the load goes after the commit. */
  applyParameters(keys: ReportsKeys, context: TabContext): void {
    this.context(context);
    this.readParameters(keys);
    if (this.signature() === this.loaded()) return;
    this.markLoading();
    this.afterCommit(() => this.load());
  }

  /** Writes the tab's minimal identity. */
  publishParameters(_keys: ReportsKeys): void {}

  /** Nothing to drop besides the token: a response for a dropped tab is discarded by `deliver`. */
  override release(): void {
    this.pending++;
    super.release();
  }

  /** Binds its own actions (once, on creation). */
  protected bind(_scope: S): void {}

  /** Reads the tab's parameters. */
  protected readParameters(_keys: ReportsKeys): void {}

  /** What identifies the data at hand (the default: unit, period and day). */
  protected signature(): string {
    const { unit, period, day } = this.context();
    return `${unit}|${period}|${day}`;
  }

  /** Requests the data. */
  protected abstract fetch(context: TabContext): Promise<unknown>;

  /** Draws the data that arrived. */
  protected abstract fill(data: unknown): void;

  /** Inside an action: marks and requests again. */
  protected reload(): void {
    this.markLoading();
    void this.load();
  }

  private markLoading(): void {
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      this.fetch(this.context()),
      (data) => {
        if (token !== this.pending) return;
        this.fill(data);
        this.scope.loading = false;
        this.scope.ready = true;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = caught instanceof Error ? caught.message : String(caught);
        this.loaded('');
      },
    );
  }
}
