/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/reports` (Reports): one tab per report (dedicated children, pattern 9.2), one alive
 * at a time. The active tab and the period are parameters of the owner; each tab's parameters are its own, written
 * only while it is active (a link opens the tab as it was).
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { PeriodPickerPresenter } from '../../../../components/period-picker/period-picker.presenter';
import type { Period } from '../../../../components/period-picker/period';
import { Clock } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { createTab } from './create-tab';
import type { ReportTabPresenter } from './report-tab.presenter';
import { ReportsKeys } from './reports.key';
import { ReportsScope } from './reports.scope';
import { DEFAULT_REPORT_PERIOD, DEFAULT_TAB, REPORT_TAB_LABELS, REPORT_TABS, type ReportTab } from './tabs';

/** The bar's tabs (in the current language: calculated when the screen is created). */
const tabOptions = () => REPORT_TABS.map((id) => ({ id, label: REPORT_TAB_LABELS[id] }));

/** Reports screen. */
export class ReportsPresenter extends CubePresenter<RootPresenter, ReportsScope> {
  private picker!: PeriodPickerPresenter;

  // In the journal (rule 18): a failed flip gives back the live tab, the period and the unit.
  private readonly tab = Scope.property<{ id: ReportTab; presenter: ReportTabPresenter } | undefined>(this.scope, undefined);
  private readonly period = Scope.property<Period>(this.scope, DEFAULT_REPORT_PERIOD);
  private readonly unit = Scope.property(this.scope, 0);
  /** Today: the periods count from it. */
  private readonly day = Scope.property(this.scope, '');
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ReportsScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ReportsKeys(this.app, intent);
    // on every call: the shell comes from the level above (rule 1); the slot is used straight from the keys
    const shell = keys.owner;
    if (!shell || !(await shell.allowEntry('reports', intent))) return false;

    if (initialization) {
      this.picker = new PeriodPickerPresenter(this, (period) => this.onPeriod(period));
      this.scope.periodPicker = this.picker.scope;
      this.scope.tabs = tabOptions();
      this.scope.onSelectTab = this.action(this.onSelectTab);
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }
    this.day(Clock.INSTANCE.today()); // reread on every pass: after midnight, the next trip reloads

    this.period(keys.period);
    this.picker.show(keys.period);
    this.unit(shell.unitId);
    this.scope.unitLabel = this.app.session?.units.find((unit) => unit.id === shell.unitId)?.name ?? '';
    this.activate(keys.tab, keys);
    keys.parentSlot(this.scope);
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ReportsKeys(this.app, intent);
    const tab = this.tab();
    keys.tab = tab?.id ?? DEFAULT_TAB;
    keys.period = this.period();
    tab?.presenter.publishParameters(keys);
  }

  override release(): void {
    this.stopWatchingDay();
    // the tab (ChildPresenter) is released with the owner
    super.release();
  }

  // :: Actions

  protected async onSelectTab(id: string): Promise<void> {
    const tab = REPORT_TABS.find((known) => known === id);
    if (!tab || tab === this.tab()?.id) return;
    // same place: no flip (rule 7); keys from the state, without the parameters of the leaving tab
    this.activate(tab, new ReportsKeys(this.app));
    this.updateHistory();
  }

  /** The day turned over with the reports open: the tab on show reloads (if its period depends on the day). */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== ReportsKeys.place) return;
    this.day(today);
    this.activate(this.tab()?.id ?? DEFAULT_TAB, new ReportsKeys(this.app));
  }

  protected async onPeriod(period: Period): Promise<void> {
    this.period(period);
    this.picker.show(period);
    this.activate(this.tab()?.id ?? DEFAULT_TAB, new ReportsKeys(this.app));
    this.updateHistory();
  }

  // :: Tabs (pattern 9.2: one alive at a time)

  private activate(id: ReportTab, keys: ReportsKeys): void {
    const current = this.tab();
    let presenter = current?.id === id ? current.presenter : undefined;
    if (!presenter) {
      presenter = createTab(id, this);
      // the one leaving is dropped after the commit: a failed flip finds it alive
      if (current) this.afterCommit(() => current.presenter.release());
      this.tab({ id, presenter });
    }
    this.scope.activeTab = id;
    presenter.applyParameters(keys, { unit: this.unit(), period: this.period(), day: this.day() });
    if (this.scope.body !== presenter.scope) this.scope.body = presenter.scope;
  }
}
