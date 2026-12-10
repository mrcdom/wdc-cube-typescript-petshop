/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Configurações: a lista de seções à esquerda e a seção ativa à direita. As seções já visitadas ficam montadas
 * (escondidas), como o deck da apresentação: voltar a uma seção encontra o que foi digitado. Seções: dados da
 * unidade, horários e feriados, usuários (com o diálogo de usuário), aparência e API da demonstração.
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import {
  ApiSectionScope,
  AppearanceSectionScope,
  HoursSectionScope,
  SettingsScope,
  SettingsUserScope,
  UnitSectionScope,
  UsersSectionScope,
  type SettingsSectionScope,
  type UserRow,
} from 'petshop-frontend-presentation/settings';
import { Slot } from '../../../components/slot';
import { Button, Card, Checkbox, DataGrid, Dropzone, MiniCalendar, PageHeader, RangeSlider, Select, TextField, type GridColumn } from '../../../components/ui';
import './settings.css';

const SECTION_IDS = ['unidade', 'horarios', 'usuarios', 'aparencia', 'api'] as const;

/** A tela de configurações. */
export function SettingsView(props: ViewProps<SettingsScope>): Element {
  const s = props.scope;
  const scopeOf = (id: (typeof SECTION_IDS)[number]) => s[id];
  return (
    <div class="settings">
      <PageHeader title={s.title} subtitle={s.unitLabel} />
      <div class="settings-layout">
        <nav class="settings-nav card" aria-label={t('settings.sectionsAria')}>
          <For each={s.sections}>
            {(section) => (
              <button
                type="button"
                class={['settings-nav-item', section.id === s.section && 'settings-nav-on']}
                aria-current={section.id === s.section ? 'page' : undefined}
                onClick={() => section.id !== s.section && void s.onSelectSection(section.id)}
              >
                {section.label}
              </button>
            )}
          </For>
        </nav>
        <div class="settings-body">
          <Show when={s.current}>
            {(current) => (
              <header class="settings-head">
                <h2 class="card-title">{current().label}</h2>
                <p class="muted">{current().note}</p>
              </header>
            )}
          </Show>
          <For each={SECTION_IDS}>
            {(id) => (
              <Show when={scopeOf(id)}>
                {(section) => (
                  <div class="settings-section" hidden={id !== s.section}>
                    <Slot scope={section()} />
                  </div>
                )}
              </Show>
            )}
          </For>
        </div>
      </div>
    </div>
  );
}

/** Espera, falha e aviso comuns às seções; o corpo aparece depois da primeira carga. */
function Section(props: { section: SettingsSectionScope; children?: Element }): Element {
  const s = props.section;
  return (
    <div class="stack">
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('components.ui.retry')}
          </Button>
        </p>
      </Show>
      <Show when={s.message}>
        <p class={s.messageIsError ? 'form-error' : 'notice'} role={s.messageIsError ? 'alert' : 'status'}>
          {s.message}
        </p>
      </Show>
      <Show when={s.ready} fallback={<p class="muted">{s.loading ? t('components.ui.loading') : ''}</p>}>
        {props.children}
      </Show>
    </div>
  );
}

const indexed = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));

/** Dados da unidade. */
export function UnitSectionView(props: ViewProps<UnitSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <Card>
        <div class="form-grid">
          <TextField class="span-6" label={t('settings.unit.name')} value={s.unitName} onInput={s.onSyncName} />
          <TextField class="span-4" label={t('settings.unit.city')} value={s.city} readOnly />
          <TextField class="span-2" label={t('settings.unit.state')} value={s.state} readOnly />
          <TextField class="span-4" label={t('settings.unit.goal')} value={s.goal} onInput={s.onSyncGoal} />
        </div>
        <div class="unit-logo">
          <img src={s.logoUrl} alt={t('settings.unit.logoAlt')} />
          <div class="stack">
            <Dropzone text={t('settings.unit.logoDrop')} accept="image/png,image/svg+xml" maxBytes={1_000_000} onFiles={(files) => void s.onLogoChosen(files[0]!.name)} />
            <Show when={s.logoFile}>
              <span class="muted">{t('settings.unit.logoFile', { name: s.logoFile })}</span>
            </Show>
          </div>
        </div>
        <div class="form-actions">
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? t('settings.saving') : t('settings.save')}
          </Button>
        </div>
      </Card>
    </Section>
  );
}

/** Horários e feriados. */
export function HoursSectionView(props: ViewProps<HoursSectionScope>): Element {
  const s = props.scope;
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return (
    <Section section={s}>
      <div class="hours-layout">
        <Card title={t('settings.hours.title')}>
          <table class="hours">
            <tbody>
              <For each={s.days}>
                {(day) => (
                  <tr>
                    <th>{day.label}</th>
                    <td>
                      <Checkbox label={t('settings.hours.open')} checked={day.open} onChange={day.onSyncOpen} />
                    </td>
                    <td>
                      <input class="input" type="time" aria-label={t('settings.hours.opens', { day: day.label })} value={day.start} disabled={!day.open} onInput={(e) => day.onSyncStart(e.currentTarget.value)} />
                    </td>
                    <td class="muted">{t('settings.hours.to')}</td>
                    <td>
                      <input class="input" type="time" aria-label={t('settings.hours.closes', { day: day.label })} value={day.end} disabled={!day.open} onInput={(e) => day.onSyncEnd(e.currentTarget.value)} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Card>
        <Card title={t('settings.hours.holidays')}>
          <p class="muted">{t('settings.hours.holidaysHint')}</p>
          <MiniCalendar value="" today={todayIso} highlight={(iso) => s.holidays.includes(iso)} onPick={(iso) => void s.onToggleHoliday(iso)} />
          <div class="chips holiday-chips">
            <For each={s.upcomingHolidays}>
              {(holiday) => (
                <span class="chip">
                  {holiday.label}
                  <button type="button" class="chip-x" aria-label={t('settings.hours.removeHoliday', { date: holiday.label })} onClick={() => void s.onToggleHoliday(holiday.iso)}>
                    ×
                  </button>
                </span>
              )}
            </For>
          </div>
        </Card>
      </div>
      <div class="form-actions">
        <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
          {s.saving ? t('settings.saving') : t('settings.save')}
        </Button>
      </div>
    </Section>
  );
}

const userColumns = (): GridColumn<UserRow>[] => [
  { id: 'name', header: t('settings.users.name'), width: 'minmax(180px, 2fr)', cell: (u) => <span>{u.name}</span> },
  { id: 'login', header: t('settings.users.login'), width: '120px', cell: (u) => u.login },
  { id: 'profile', header: t('settings.users.profile'), width: '140px', cell: (u) => u.profile },
  { id: 'units', header: t('settings.users.units'), width: 'minmax(160px, 2fr)', cell: (u) => <span>{u.units}</span> },
];

/** Usuários e perfis. */
export function UsersSectionView(props: ViewProps<UsersSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <div class="row">
        <span class="muted">{s.countLabel}</span>
        <div class="spacer" />
        <Button variant="primary" onClick={() => void s.onNewUser()}>
          {t('settings.users.add')}
        </Button>
      </div>
      <DataGrid ariaLabel={t('settings.users.aria')} rowKey={(u) => u.id} columns={userColumns()} rows={s.rows} onRowClick={(u) => void s.onOpenUser(u.id)} loading={s.loading} />
    </Section>
  );
}

/** Aparência. */
export function AppearanceSectionView(props: ViewProps<AppearanceSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <Card>
        <div class="form-grid">
          <Select class="span-6" label={t('settings.appearance.theme')} options={indexed(s.themeOptions)} value={String(s.themeIndex)} onChange={(v) => s.onSyncTheme(Number(v))} />
          <Select class="span-6" label={t('settings.appearance.density')} options={indexed(s.densityOptions)} value={String(s.densityIndex)} onChange={(v) => s.onSyncDensity(Number(v))} />
          <Select class="span-6" label={t('settings.appearance.fontSize')} options={indexed(s.fontSizeOptions)} value={String(s.fontSizeIndex)} onChange={(v) => s.onSyncFontSize(Number(v))} />
          <Select class="span-6" label={t('settings.appearance.font')} options={indexed(s.fontFamilyOptions)} value={String(s.fontFamilyIndex)} onChange={(v) => s.onSyncFontFamily(Number(v))} />
          <Select class="span-6" label={t('settings.appearance.locale')} options={indexed(s.localeOptions)} value={String(s.localeIndex)} onChange={(v) => s.onSyncLocale(Number(v))} />
        </div>
        <p class="muted">{t('settings.appearance.hint')}</p>
        <div class="form-actions">
          <Button onClick={() => void s.onReset()}>{t('settings.appearance.reset')}</Button>
          <Button variant="primary" onClick={() => void s.onApply()}>
            {t('settings.appearance.apply')}
          </Button>
        </div>
      </Card>
    </Section>
  );
}

/** API da demonstração. */
export function ApiSectionView(props: ViewProps<ApiSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <Card title={t('settings.api.behavior')}>
        <div class="form-grid">
          <RangeSlider
            class="span-6"
            label={t('settings.api.latency')}
            min={0}
            max={3000}
            step={50}
            value={{ min: s.latencyMin, max: s.latencyMax }}
            valueLabel={s.latencyLabel}
            onCommit={(range) => s.onSyncLatency(range.min, range.max)}
          />
          <Select class="span-6" label={t('settings.api.failRate')} options={indexed(s.failOptions)} value={String(s.failIndex)} onChange={(v) => s.onSyncFail(Number(v))} />
        </div>
        <div class="form-actions">
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSaveConfig()}>
            {t('settings.save')}
          </Button>
        </div>
      </Card>
      <Card title={t('settings.api.data')}>
        <dl class="value-list api-counts">
          <dt>{t('settings.api.anchor')}</dt>
          <dd>{s.anchorLabel}</dd>
          <For each={s.counts}>
            {([label, value]) => (
              <>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </>
            )}
          </For>
          <dt>{t('settings.api.journal')}</dt>
          <dd>{s.journalLabel}</dd>
        </dl>
        <Show
          when={!s.restoring}
          fallback={
            <div class="stack" role="status">
              <strong>{t('settings.api.restoring')}</strong>
              <progress class="progress" />
            </div>
          }
        >
          <Show
            when={s.confirmingRestore}
            fallback={
              <div class="form-actions">
                <Button variant="danger" onClick={() => void s.onAskRestore()}>
                  {t('settings.api.restoreAsk')}
                </Button>
              </div>
            }
          >
            <div class="confirm-box" role="alertdialog" aria-label={t('settings.api.confirmAria')}>
              <span>{t('settings.api.confirm')}</span>
              <div class="spacer" />
              <Button onClick={() => void s.onCancelRestore()}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => void s.onRestore()}>
                {t('settings.api.restore')}
              </Button>
            </div>
          </Show>
        </Show>
      </Card>
    </Section>
  );
}

/** Usuário (diálogo). */
export function SettingsUserView(props: ViewProps<SettingsUserScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.message}>
        <p class="form-error" role="alert">
          {s.message}
        </p>
      </Show>
      <Show when={!s.loading} fallback={<p class="muted">{t('components.ui.loading')}</p>}>
        <div class="form-grid">
          <TextField class="span-8" label={t('settings.user.name')} value={s.name} onInput={s.onSyncName} />
          <TextField class="span-4" label={t('settings.user.login')} value={s.login} onInput={s.onSyncLogin} autocomplete="off" />
          <Select
            class="span-6"
            label={t('settings.user.profile')}
            options={indexed(s.profileOptions)}
            value={String(s.profileIndex)}
            onChange={(v) => s.onSyncProfile(Number(v))}
            disabled={s.isSelf}
          />
          <TextField class="span-6" type="password" label={t('settings.user.password')} value={s.password} onInput={s.onSyncPassword} description={s.passwordHint} autocomplete="new-password" />
        </div>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">{t('settings.user.units')}</legend>
          <div class="user-units">
            <For each={s.units}>{(unit) => <Checkbox label={unit.label} checked={unit.checked} onChange={(checked) => s.onSyncUnit(unit.id, checked)} />}</For>
          </div>
        </fieldset>
        <Show when={s.confirmingDelete}>
          <div class="confirm-box" role="alertdialog" aria-label={t('settings.user.confirmAria')}>
            <span>{t('settings.user.confirm', { name: s.name || t('settings.user.thisUser') })}</span>
            <div class="spacer" />
            <Button onClick={() => void s.onCancelDelete()}>{t('settings.user.keep')}</Button>
            <Button variant="danger" onClick={() => void s.onDelete()}>
              {t('settings.user.remove')}
            </Button>
          </div>
        </Show>
        <div class="form-actions">
          <Show when={!s.isNew && !s.isSelf && !s.confirmingDelete}>
            <Button variant="danger" onClick={() => void s.onAskDelete()}>
              {t('settings.user.remove')}
            </Button>
          </Show>
          <div class="spacer" />
          <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? t('settings.saving') : t('settings.save')}
          </Button>
        </div>
      </Show>
    </div>
  );
}

/** Registra as views das configurações. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SettingsScope, SettingsView);
  rv(UnitSectionScope, UnitSectionView);
  rv(HoursSectionScope, HoursSectionView);
  rv(UsersSectionScope, UsersSectionView);
  rv(AppearanceSectionScope, AppearanceSectionView);
  rv(ApiSectionScope, ApiSectionView);
  rv(SettingsUserScope, SettingsUserView);
}
