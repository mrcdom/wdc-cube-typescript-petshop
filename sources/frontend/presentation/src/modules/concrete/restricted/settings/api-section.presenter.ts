/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Settings section: the demo API.
 */
import { untracked } from 'wdc-cube';
import { DemoConfigGet, DemoConfigUpdate, DemoRestore, DemoStateGet } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { I18n, t } from '../../../../i18n/i18n';
import { ApiSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';
import { message, SectionPresenter } from './section.presenter';

/** Failure rates offered. */
const FAIL_RATES = [0, 0.05, 0.1, 0.25, 0.5];

/** Demo API. */
export class ApiSection extends SectionPresenter<ApiSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new ApiSectionScope());
  }

  protected override bind(scope: ApiSectionScope): void {
    scope.failOptions = FAIL_RATES.map((rate) =>
      rate ? t('settings.api.failures', { percent: String(Math.round(rate * 100)) }) : t('settings.api.noFailures'),
    );
    scope.onSyncLatency = (min, max) =>
      untracked(() => {
        scope.latencyMin = Math.round(min);
        scope.latencyMax = Math.round(max);
      });
    scope.onSyncFail = (index) => untracked(() => (scope.failIndex = index));
    scope.onSaveConfig = this.action(async () => this.saveConfig());
    scope.onAskRestore = this.action(async () => {
      this.scope.confirmingRestore = true;
    });
    scope.onCancelRestore = this.action(async () => {
      this.scope.confirmingRestore = false;
    });
    scope.onRestore = this.action(async () => this.restore());
  }

  protected override signature(): string {
    return 'demo';
  }

  protected fetch() {
    return Promise.all([
      new DemoConfigGet().run(apiSession()).then((outcome) => outcome.config),
      new DemoStateGet().run(apiSession()).then((outcome) => outcome.state),
    ]);
  }

  protected fill(data: unknown): void {
    const [config, state] = data as Awaited<ReturnType<ApiSection['fetch']>>;
    this.scope.latencyMin = config.latencyMin;
    this.scope.latencyMax = config.latencyMax;
    const fail = FAIL_RATES.findIndex((rate) => Math.abs(rate - config.failRate) < 0.001);
    this.scope.failIndex = fail < 0 ? 0 : fail;
    this.showState(state);
  }

  private showState(state: { anchor: string; counts: Record<string, number>; journal?: { changes: number } }): void {
    this.scope.anchor = state.anchor;
    this.scope.counts = Object.entries(state.counts)
      .filter(([, count]) => count > 0)
      .sort(([a], [b]) => I18n.INSTANCE.compare(a, b))
      .map(([name, count]) => [name, I18n.INSTANCE.number(count)] as const);
    this.scope.journal = state.journal?.changes ?? 0;
  }

  private async saveConfig(): Promise<void> {
    this.scope.saving = true;
    try {
      const { config } = await new DemoConfigUpdate({
        fields: {
          latencyMin: this.scope.latencyMin,
          latencyMax: Math.max(this.scope.latencyMin, this.scope.latencyMax),
          failRate: FAIL_RATES[this.scope.failIndex] ?? 0,
        },
      }).run(apiSession());
      this.scope.latencyMin = config.latencyMin;
      this.scope.latencyMax = config.latencyMax;
      this.say(t('settings.api.saved'));
    } catch (caught) {
      this.say(message(caught), true);
    } finally {
      this.scope.saving = false;
    }
  }

  private async restore(): Promise<void> {
    this.scope.confirmingRestore = false;
    this.scope.restoring = true;
    try {
      const { restored } = await new DemoRestore().run(apiSession());
      this.showState({ ...restored, journal: { changes: 0 } });
      this.say(t('settings.api.restored', { ms: String(restored.seedMs) }));
    } catch (caught) {
      this.say(message(caught), true);
    } finally {
      this.scope.restoring = false;
    }
  }
}
