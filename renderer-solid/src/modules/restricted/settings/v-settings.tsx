/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Configurações: a lista de seções à esquerda e a seção ativa à direita. As seções já visitadas ficam montadas
 * (escondidas), como o deck da apresentação: voltar a uma seção encontra o que foi digitado. Seções: dados da
 * unidade, horários e feriados, usuários (com o diálogo de usuário), aparência e API da demonstração.
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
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
} from 'petshop-presentation/settings';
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
        <nav class="settings-nav card" aria-label="Seções">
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
  const t = props.section;
  return (
    <div class="stack">
      <Show when={t.error}>
        <p class="form-error" role="alert">
          {t.error}{' '}
          <Button size="sm" onClick={() => void t.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <Show when={t.message}>
        <p class={t.messageIsError ? 'form-error' : 'notice'} role={t.messageIsError ? 'alert' : 'status'}>
          {t.message}
        </p>
      </Show>
      <Show when={t.ready} fallback={<p class="muted">{t.loading ? 'Carregando…' : ''}</p>}>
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
          <TextField class="span-6" label="Nome da unidade" value={s.unitName} onInput={s.onSyncName} />
          <TextField class="span-4" label="Cidade" value={s.city} readOnly />
          <TextField class="span-2" label="UF" value={s.state} readOnly />
          <TextField class="span-4" label="Meta mensal (R$)" value={s.goal} onInput={s.onSyncGoal} />
        </div>
        <div class="unit-logo">
          <img src={s.logoUrl} alt="Logo da unidade" />
          <div class="stack">
            <Dropzone text="Trocar logo (PNG ou SVG)" accept="image/png,image/svg+xml" maxBytes={1_000_000} onFiles={(files) => void s.onLogoChosen(files[0]!.name)} />
            <Show when={s.logoFile}>
              <span class="muted">Escolhido: {s.logoFile} (a demonstração não grava o arquivo).</span>
            </Show>
          </div>
        </div>
        <div class="form-actions">
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? 'Gravando…' : 'Gravar'}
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
        <Card title="Horário de funcionamento">
          <table class="hours">
            <tbody>
              <For each={s.days}>
                {(day) => (
                  <tr>
                    <th>{day.label}</th>
                    <td>
                      <Checkbox label="Aberto" checked={day.open} onChange={day.onSyncOpen} />
                    </td>
                    <td>
                      <input class="input" type="time" aria-label={`${day.label}: abre`} value={day.start} disabled={!day.open} onInput={(e) => day.onSyncStart(e.currentTarget.value)} />
                    </td>
                    <td class="muted">às</td>
                    <td>
                      <input class="input" type="time" aria-label={`${day.label}: fecha`} value={day.end} disabled={!day.open} onInput={(e) => day.onSyncEnd(e.currentTarget.value)} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Card>
        <Card title="Feriados">
          <p class="muted">Clique num dia para marcar ou desmarcar. Abaixo, os próximos.</p>
          <MiniCalendar value="" today={todayIso} highlight={(iso) => s.holidays.includes(iso)} onPick={(iso) => void s.onToggleHoliday(iso)} />
          <div class="chips holiday-chips">
            <For each={s.upcomingHolidays}>
              {(holiday) => (
                <span class="chip">
                  {holiday.label}
                  <button type="button" class="chip-x" aria-label={`Tirar o feriado ${holiday.label}`} onClick={() => void s.onToggleHoliday(holiday.iso)}>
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
          {s.saving ? 'Gravando…' : 'Gravar'}
        </Button>
      </div>
    </Section>
  );
}

const USER_COLUMNS: GridColumn<UserRow>[] = [
  { id: 'name', header: 'Nome', width: 'minmax(180px, 2fr)', cell: (u) => <span>{u.name}</span> },
  { id: 'login', header: 'Usuário', width: '120px', cell: (u) => u.login },
  { id: 'profile', header: 'Perfil', width: '140px', cell: (u) => u.profile },
  { id: 'units', header: 'Unidades', width: 'minmax(160px, 2fr)', cell: (u) => <span>{u.units}</span> },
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
          Novo usuário
        </Button>
      </div>
      <DataGrid ariaLabel="Usuários" rowKey={(u) => u.id} columns={USER_COLUMNS} rows={s.rows} onRowClick={(u) => void s.onOpenUser(u.id)} loading={s.loading} />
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
          <Select class="span-6" label="Tema" options={indexed(s.themeOptions)} value={String(s.themeIndex)} onChange={(v) => s.onSyncTheme(Number(v))} />
          <Select class="span-6" label="Densidade" options={indexed(s.densityOptions)} value={String(s.densityIndex)} onChange={(v) => s.onSyncDensity(Number(v))} />
          <Select class="span-6" label="Tamanho da fonte" options={indexed(s.fontSizeOptions)} value={String(s.fontSizeIndex)} onChange={(v) => s.onSyncFontSize(Number(v))} />
          <Select class="span-6" label="Fonte" options={indexed(s.fontFamilyOptions)} value={String(s.fontFamilyIndex)} onChange={(v) => s.onSyncFontFamily(Number(v))} />
          <Select class="span-6" label="Idioma dos componentes" options={indexed(s.localeOptions)} value={String(s.localeIndex)} onChange={(v) => s.onSyncLocale(Number(v))} />
        </div>
        <p class="muted">A aparência é sua: fica guardada neste navegador e não vai no endereço.</p>
        <div class="form-actions">
          <Button onClick={() => void s.onReset()}>Voltar ao padrão</Button>
          <Button variant="primary" onClick={() => void s.onApply()}>
            Aplicar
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
      <Card title="Comportamento da API">
        <div class="form-grid">
          <RangeSlider
            class="span-6"
            label="Latência (ms)"
            min={0}
            max={3000}
            step={50}
            value={{ min: s.latencyMin, max: s.latencyMax }}
            valueLabel={s.latencyLabel}
            onCommit={(range) => s.onSyncLatency(range.min, range.max)}
          />
          <Select class="span-6" label="Taxa de falha" options={indexed(s.failOptions)} value={String(s.failIndex)} onChange={(v) => s.onSyncFail(Number(v))} />
        </div>
        <div class="form-actions">
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSaveConfig()}>
            Gravar
          </Button>
        </div>
      </Card>
      <Card title="Dados da demonstração">
        <dl class="value-list api-counts">
          <dt>Data-âncora</dt>
          <dd>{s.anchorLabel}</dd>
          <For each={s.counts}>
            {([label, value]) => (
              <>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </>
            )}
          </For>
          <dt>Diário</dt>
          <dd>{s.journalLabel}</dd>
        </dl>
        <Show
          when={!s.restoring}
          fallback={
            <div class="stack" role="status">
              <strong>Restaurando os dados…</strong>
              <progress class="progress" />
            </div>
          }
        >
          <Show
            when={s.confirmingRestore}
            fallback={
              <div class="form-actions">
                <Button variant="danger" onClick={() => void s.onAskRestore()}>
                  Restaurar os dados
                </Button>
              </div>
            }
          >
            <div class="confirm-box" role="alertdialog" aria-label="Confirmar restauração">
              <span>Todas as alterações feitas na demonstração serão desfeitas. Continuar?</span>
              <div class="spacer" />
              <Button onClick={() => void s.onCancelRestore()}>Cancelar</Button>
              <Button variant="danger" onClick={() => void s.onRestore()}>
                Restaurar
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
      <Show when={!s.loading} fallback={<p class="muted">Carregando…</p>}>
        <div class="form-grid">
          <TextField class="span-8" label="Nome" value={s.name} onInput={s.onSyncName} />
          <TextField class="span-4" label="Usuário" value={s.login} onInput={s.onSyncLogin} autocomplete="off" />
          <Select
            class="span-6"
            label="Perfil"
            options={indexed(s.profileOptions)}
            value={String(s.profileIndex)}
            onChange={(v) => s.onSyncProfile(Number(v))}
            disabled={s.isSelf}
          />
          <TextField class="span-6" type="password" label="Senha" value={s.password} onInput={s.onSyncPassword} description={s.passwordHint} autocomplete="new-password" />
        </div>
        <fieldset class="fieldset">
          <legend class="fieldset-legend">Unidades</legend>
          <div class="user-units">
            <For each={s.units}>{(unit) => <Checkbox label={unit.label} checked={unit.checked} onChange={(checked) => s.onSyncUnit(unit.id, checked)} />}</For>
          </div>
        </fieldset>
        <Show when={s.confirmingDelete}>
          <div class="confirm-box" role="alertdialog" aria-label="Confirmar exclusão">
            <span>Excluir {s.name || 'este usuário'}? Ele não poderá mais entrar.</span>
            <div class="spacer" />
            <Button onClick={() => void s.onCancelDelete()}>Manter</Button>
            <Button variant="danger" onClick={() => void s.onDelete()}>
              Excluir
            </Button>
          </div>
        </Show>
        <div class="form-actions">
          <Show when={!s.isNew && !s.isSelf && !s.confirmingDelete}>
            <Button variant="danger" onClick={() => void s.onAskDelete()}>
              Excluir
            </Button>
          </Show>
          <div class="spacer" />
          <Button onClick={() => void s.onClose()}>Cancelar</Button>
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? 'Gravando…' : 'Gravar'}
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
