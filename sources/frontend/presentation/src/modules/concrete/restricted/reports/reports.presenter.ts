/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/reports` (Relatórios): uma aba por relatório (filhos dedicados, padrão 9.2), uma viva
 * de cada vez. A aba ativa e o período são parâmetros do dono; os parâmetros de cada aba são dela, escritos
 * só enquanto ela está ativa (um link abre a aba como estava).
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

/** As abas da barra (no idioma atual: calculadas na criação da tela). */
const tabOptions = () => REPORT_TABS.map((id) => ({ id, label: REPORT_TAB_LABELS[id] }));

/** Tela relatórios. */
export class ReportsPresenter extends CubePresenter<RootPresenter, ReportsScope> {
  private picker!: PeriodPickerPresenter;

  // No diário (regra 18): um flip que falha devolve a aba viva, o período e a unidade.
  private readonly tab = Scope.property<{ id: ReportTab; presenter: ReportTabPresenter } | undefined>(this.scope, undefined);
  private readonly period = Scope.property<Period>(this.scope, DEFAULT_REPORT_PERIOD);
  private readonly unit = Scope.property(this.scope, 0);
  /** O dia de hoje: os períodos contam a partir dele. */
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
    // a aba (ChildPresenter) é liberada com o dono
    super.release();
  }

  // :: Actions

  protected async onSelectTab(id: string): Promise<void> {
    const tab = REPORT_TABS.find((known) => known === id);
    if (!tab || tab === this.tab()?.id) return;
    // same place: no flip (rule 7); keys do estado, sem os parâmetros da aba que sai
    this.activate(tab, new ReportsKeys(this.app));
    this.updateHistory();
  }

  /** O dia virou com os relatórios abertos: a aba à mostra recarrega (se o seu período depende do dia). */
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

  // :: Abas (padrão 9.2: uma viva de cada vez)

  private activate(id: ReportTab, keys: ReportsKeys): void {
    const current = this.tab();
    let presenter = current?.id === id ? current.presenter : undefined;
    if (!presenter) {
      presenter = createTab(id, this);
      // a que sai é solta depois do commit: um flip que falha a encontra viva
      if (current) this.afterCommit(() => current.presenter.release());
      this.tab({ id, presenter });
    }
    this.scope.activeTab = id;
    presenter.applyParameters(keys, { unit: this.unit(), period: this.period(), day: this.day() });
    if (this.scope.body !== presenter.scope) this.scope.body = presenter.scope;
  }
}
