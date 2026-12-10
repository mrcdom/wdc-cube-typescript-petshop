/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As seções das Configurações: filhos dedicados (padrão 9.2), todas vivas depois da primeira visita (o deck
 * guarda o que foi digitado ao voltar a uma seção). Nenhuma tem parâmetro próprio: a seção ativa é do dono.
 */
import { ChildPresenter, Scope, untracked } from 'wdc-cube';
import { profileLabel, type Unit, type User } from '../../../../domain/index';
import { DemoConfigGet, DemoConfigUpdate, DemoRestore, DemoStateGet, UnitGet, UnitLogoGet, UnitUpdate, UserQuery } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { I18n, t } from '../../../../i18n/i18n';
import {
  appearanceLabels,
  AppearanceService,
  DEFAULT_APPEARANCE,
  FONT_FAMILIES,
  FONT_SIZES,
  LOCALES,
  DENSITIES,
  readAppearance,
  THEMES,
  writeAppearance,
  type Appearance,
} from './appearance';
import {
  ApiSectionScope,
  AppearanceSectionScope,
  DayRowScope,
  HoursSectionScope,
  UnitSectionScope,
  UsersSectionScope,
  type SettingsSectionScope,
} from './section.scope';
import type { SettingsSection } from './settings.key';
import type { SettingsPresenter } from './settings.presenter';
import { SettingsUserKeys } from './user/settings-user.key';

const message = (caught: unknown) => (caught instanceof Error ? caught.message : String(caught));

/** O contrato da seção com o dono. */
export abstract class SectionPresenter<S extends SettingsSectionScope = SettingsSectionScope> extends ChildPresenter<SettingsPresenter, S> {
  protected pending = 0;
  /** Assinatura do que está em mãos (a unidade, para as seções que dependem dela); no diário (regra 18). */
  private readonly loaded: (value?: string) => string;

  protected constructor(owner: SettingsPresenter, create: () => S) {
    // objeto novo: fora do diário do flip (NEW_SCOPE_NOTE em modules/links.ts)
    super(owner, untracked(create));
    untracked(() => {
      this.scope.onRetry = this.action(async () => this.reload());
      this.bind(this.scope);
    });
    this.loaded = Scope.property(this.scope, '');
  }

  /** A seção passou a ser a ativa (ou o dono passou pelo caminho): carrega o que falta, depois do commit. */
  activate(): void {
    if (this.signature() === this.loaded()) return;
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
    this.afterCommit(() => this.load());
  }

  /** Recarrega (quem mudou os dados chama). */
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

/** Dados da unidade. */
class UnitSection extends SectionPresenter<UnitSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new UnitSectionScope());
  }

  protected override bind(scope: UnitSectionScope): void {
    scope.onSave = this.action(async () => this.save());
    scope.onLogoChosen = this.action(async (name: string) => {
      this.scope.logoFile = name;
      this.say(t('settings.unit.logoChosen', { name }));
    });
    scope.onSyncName = (value) => untracked(() => (scope.unitName = value));
    scope.onSyncGoal = (value) => untracked(() => (scope.goal = value));
  }

  protected async fetch() {
    return (await new UnitGet().id(this.owner.unitId).run(apiSession())).unit;
  }

  protected fill(data: unknown): void {
    const unit = data as Unit;
    this.scope.unitName = unit.name;
    this.scope.city = unit.city;
    this.scope.state = unit.state;
    this.scope.goal = (unit.monthlyGoal / 100).toFixed(2);
    this.scope.logoUrl = new UnitLogoGet().id(unit.id).url(apiSession());
  }

  private async save(): Promise<void> {
    const name = this.scope.unitName.trim();
    const goal = Math.round(Number(this.scope.goal) * 100);
    if (name.length < 2) return this.say(t('settings.unit.nameRequired'), true);
    if (!Number.isFinite(goal) || goal < 0) return this.say(t('settings.unit.goalInvalid'), true);
    this.scope.saving = true;
    let saved = false;
    try {
      const { unit } = await new UnitUpdate().id(this.owner.unitId).name(name).monthlyGoal(goal).run(apiSession());
      this.fill(unit);
      this.say(t('settings.unit.saved'));
      saved = true;
    } catch (caught) {
      this.say(message(caught), true);
    } finally {
      this.scope.saving = false;
    }
    // o nome da unidade está na sessão (seletor da casca): ela a relê; uma falha aqui é da sessão, não da
    // gravação, e vai ao aviso geral (a guarda da ação)
    if (saved) await this.owner.sessionChanged();
  }
}

/** Dias da semana (0 = domingo), no idioma atual. */
const weekdays = (): string[] => [0, 1, 2, 3, 4, 5, 6].map((day) => t(`settings.hours.weekdays.d${day}` as 'settings.hours.weekdays.d0'));
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Horários e feriados. */
class HoursSection extends SectionPresenter<HoursSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new HoursSectionScope());
  }

  protected override bind(scope: HoursSectionScope): void {
    scope.days = weekdays().map((label) => {
      const day = new DayRowScope();
      day.label = label;
      day.update = this.update;
      day.onSyncOpen = (value) => untracked(() => (day.open = value));
      day.onSyncStart = (value) => untracked(() => (day.start = value));
      day.onSyncEnd = (value) => untracked(() => (day.end = value));
      return day;
    });
    scope.onToggleHoliday = this.action(async (iso: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
      const holidays = new Set(this.scope.holidays);
      if (holidays.has(iso)) holidays.delete(iso);
      else holidays.add(iso);
      this.scope.holidays = [...holidays].sort();
    });
    scope.onSave = this.action(async () => this.save());
  }

  protected async fetch() {
    return (await new UnitGet().id(this.owner.unitId).run(apiSession())).unit;
  }

  protected fill(data: unknown): void {
    const unit = data as Unit;
    unit.hours.forEach((hours, index) => {
      const day = this.scope.days[index]!;
      day.open = hours !== null;
      day.start = hours?.[0] ?? '08:00';
      day.end = hours?.[1] ?? '18:00';
    });
    this.scope.holidays = [...unit.holidays].sort();
  }

  private async save(): Promise<void> {
    const hours: Unit['hours'] = [];
    for (const day of this.scope.days) {
      if (!day.open) {
        hours.push(null);
        continue;
      }
      if (!TIME.test(day.start) || !TIME.test(day.end) || day.start >= day.end) {
        this.say(t('settings.hours.invalid', { day: day.label }), true);
        return;
      }
      hours.push([day.start, day.end]);
    }
    this.scope.saving = true;
    try {
      const { unit } = await new UnitUpdate().id(this.owner.unitId).hours(hours).holidays(this.scope.holidays).run(apiSession());
      this.fill(unit);
      this.say(t('settings.hours.saved'));
    } catch (caught) {
      this.say(message(caught), true);
    } finally {
      this.scope.saving = false;
    }
  }
}

/** Usuários e perfis. */
class UsersSection extends SectionPresenter<UsersSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new UsersSectionScope());
  }

  protected override bind(scope: UsersSectionScope): void {
    scope.onOpenUser = this.action(async (id: number) => {
      const keys = new SettingsUserKeys(this.owner.app);
      keys.user = id;
      await keys.flip();
    });
    scope.onNewUser = this.action(async () => {
      await new SettingsUserKeys(this.owner.app).flip();
    });
  }

  /** A lista não depende da unidade. */
  protected override signature(): string {
    return 'todos';
  }

  protected async fetch() {
    return (await new UserQuery().run(apiSession())).users;
  }

  protected fill(data: unknown): void {
    const units = this.owner.app.session?.units ?? [];
    const unitName = (id: number) => units.find((unit) => unit.id === id)?.name ?? t('settings.unit.fallback', { id: String(id) });
    this.scope.rows = (data as User[])
      .map((user) => ({
        id: user.id,
        name: user.name,
        login: user.login,
        profile: profileLabel(user.profile),
        units: user.unitIds.map(unitName).join(', '),
      }))
      .sort((a, b) => I18n.INSTANCE.compare(a.name, b.name));
  }
}

/** Aparência: preferência local, sem servidor. */
class AppearanceSection extends SectionPresenter<AppearanceSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new AppearanceSectionScope());
  }

  protected override bind(scope: AppearanceSectionScope): void {
    const labels = appearanceLabels();
    scope.themeOptions = labels.theme;
    scope.densityOptions = labels.density;
    scope.fontSizeOptions = labels.fontSize;
    scope.fontFamilyOptions = labels.fontFamily;
    scope.localeOptions = labels.locale;
    this.show(readAppearance(), scope);
    scope.onSyncTheme = (index) => untracked(() => (scope.themeIndex = index));
    scope.onSyncDensity = (index) => untracked(() => (scope.densityIndex = index));
    scope.onSyncFontSize = (index) => untracked(() => (scope.fontSizeIndex = index));
    scope.onSyncFontFamily = (index) => untracked(() => (scope.fontFamilyIndex = index));
    scope.onSyncLocale = (index) => untracked(() => (scope.localeIndex = index));
    scope.onApply = this.action(async () => this.apply(this.chosen()));
    scope.onReset = this.action(async () => {
      this.show(DEFAULT_APPEARANCE, this.scope);
      this.apply(DEFAULT_APPEARANCE);
    });
  }

  /** Nada a pedir ao servidor: a preferência é lida na criação. */
  override activate(): void {
    this.scope.ready = true;
  }

  protected fetch(): Promise<unknown> {
    return Promise.resolve(readAppearance());
  }

  protected fill(data: unknown): void {
    this.show(data as Appearance, this.scope);
  }

  private show(appearance: Appearance, scope: AppearanceSectionScope): void {
    scope.themeIndex = THEMES.indexOf(appearance.theme);
    scope.densityIndex = DENSITIES.indexOf(appearance.density);
    scope.fontSizeIndex = FONT_SIZES.indexOf(appearance.fontSize);
    scope.fontFamilyIndex = FONT_FAMILIES.indexOf(appearance.fontFamily);
    scope.localeIndex = LOCALES.indexOf(appearance.locale);
  }

  private chosen(): Appearance {
    const s = this.scope;
    const d = DEFAULT_APPEARANCE;
    return {
      theme: THEMES[s.themeIndex] ?? d.theme,
      density: DENSITIES[s.densityIndex] ?? d.density,
      fontSize: FONT_SIZES[s.fontSizeIndex] ?? d.fontSize,
      fontFamily: FONT_FAMILIES[s.fontFamilyIndex] ?? d.fontFamily,
      locale: LOCALES[s.localeIndex] ?? d.locale,
    };
  }

  private apply(appearance: Appearance): void {
    writeAppearance(appearance);
    this.say(t('settings.appearance.applied'));
    AppearanceService.INSTANCE.apply(appearance);
  }
}

/** Taxas de falha oferecidas. */
const FAIL_RATES = [0, 0.05, 0.1, 0.25, 0.5];

/** API da demonstração. */
class ApiSection extends SectionPresenter<ApiSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new ApiSectionScope());
  }

  protected override bind(scope: ApiSectionScope): void {
    scope.failOptions = FAIL_RATES.map((rate) => (rate ? t('settings.api.failures', { percent: String(Math.round(rate * 100)) }) : t('settings.api.noFailures')));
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
      const { config } = await new DemoConfigUpdate()
        .latency(this.scope.latencyMin, Math.max(this.scope.latencyMin, this.scope.latencyMax))
        .failRate(FAIL_RATES[this.scope.failIndex] ?? 0)
        .run(apiSession());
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

/** Cria a seção. */
export function createSection(section: SettingsSection, owner: SettingsPresenter): SectionPresenter {
  switch (section) {
    case 'unidade':
      return new UnitSection(owner);
    case 'horarios':
      return new HoursSection(owner);
    case 'usuarios':
      return new UsersSection(owner);
    case 'aparencia':
      return new AppearanceSection(owner);
    case 'api':
      return new ApiSection(owner);
  }
}
