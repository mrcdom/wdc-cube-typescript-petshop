/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes das seções das Configurações (filhos dedicados).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatDate } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { Clock } from '../../../../infra/index';

/** Base das seções: espera, falha e aviso. */
@Observable
export abstract class SettingsSectionScope extends Scope {
  @observe() loading = false;
  /** Já chegou a primeira carga (as seguintes não refazem o formulário). */
  @observe() ready = false;
  /** Falha da carga. */
  @observe() error = '';
  /** Aviso (gravou, não gravou); mantido numa falha de navegação (regra 18). */
  @observe({ kept: true }) message = '';
  @observe({ kept: true }) messageIsError = false;
  /** Gravando. */
  @observe() saving = false;

  onRetry = Scope.ASYNC_ACTION;
}

/** Dados da unidade. */
@Observable
export class UnitSectionScope extends SettingsSectionScope {
  @observe() unitName = '';
  @observe() city = '';
  @observe() state = '';
  /** Meta mensal, no formato do campo de dinheiro (`180000.00`). */
  @observe() goal = '';
  /** Endereço do logo gerado. */
  @observe() logoUrl = '';
  /** Nome do arquivo de logo escolhido (a demonstração não o grava). */
  @observe() logoFile = '';

  onSave = Scope.ASYNC_ACTION;
  /** Logo escolhido (o nome do arquivo). */
  onLogoChosen = Scope.ASYNC_ACTION_STRING;
  onSyncName: (value: string) => void = () => {};
  onSyncGoal: (value: string) => void = () => {};
}

/** Um dia da semana no horário. */
@Observable
export class DayRowScope extends Scope {
  @observe() label = '';
  @observe() open = true;
  /** `HH:MM`. */
  @observe() start = '08:00';
  /** `HH:MM`. */
  @observe() end = '18:00';

  onSyncOpen: (value: boolean) => void = () => {};
  onSyncStart: (value: string) => void = () => {};
  onSyncEnd: (value: string) => void = () => {};
}

/** Horários e feriados. */
@Observable
export class HoursSectionScope extends SettingsSectionScope {
  @observe() days: DayRowScope[] = [];
  /** Feriados (datas ISO, em ordem). */
  @observe() holidays: string[] = [];

  /** Marca ou desmarca o feriado (data ISO). */
  onToggleHoliday = Scope.ASYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;

  /** Feriados para leitura (`25/12/2026`). */
  get holidayLabels(): string[] {
    return this.holidays.map((iso) => formatDate(iso));
  }

  /** Os próximos feriados (de hoje em diante), para a lista: data ISO e leitura. */
  get upcomingHolidays(): { iso: string; label: string }[] {
    const today = Clock.INSTANCE.today();
    return this.holidays.filter((iso) => iso >= today).map((iso) => ({ iso, label: formatDate(iso) }));
  }
}

/** Linha da lista de usuários. */
export interface UserRow {
  id: number;
  name: string;
  login: string;
  profile: string;
  units: string;
}

/** Usuários e perfis. */
@Observable
export class UsersSectionScope extends SettingsSectionScope {
  @observe() rows: UserRow[] = [];

  /** Abre o usuário (pelo id) no diálogo. */
  onOpenUser = Scope.ASYNC_ACTION_NUMBER;
  onNewUser = Scope.ASYNC_ACTION;

  get countLabel(): string {
    return t('settings.users.count', { count: this.rows.length });
  }
}

/** Aparência (preferência local, fora do endereço). */
@Observable
export class AppearanceSectionScope extends SettingsSectionScope {
  @observe() themeIndex = 0;
  @observe() densityIndex = 0;
  @observe() fontSizeIndex = 0;
  @observe() fontFamilyIndex = 0;
  @observe() localeIndex = 0;
  /** Opções de cada seletor. */
  @observe() themeOptions: readonly string[] = [];
  @observe() densityOptions: readonly string[] = [];
  @observe() fontSizeOptions: readonly string[] = [];
  @observe() fontFamilyOptions: readonly string[] = [];
  @observe() localeOptions: readonly string[] = [];

  /** Guarda e aplica. */
  onApply = Scope.ASYNC_ACTION;
  /** Volta ao padrão e aplica. */
  onReset = Scope.ASYNC_ACTION;
  onSyncTheme: (index: number) => void = () => {};
  onSyncDensity: (index: number) => void = () => {};
  onSyncFontSize: (index: number) => void = () => {};
  onSyncFontFamily: (index: number) => void = () => {};
  onSyncLocale: (index: number) => void = () => {};
}

/** API da demonstração: latência, falhas e restaurar os dados. */
@Observable
export class ApiSectionScope extends SettingsSectionScope {
  /** Latência mínima e máxima, em ms. */
  @observe() latencyMin = 150;
  @observe() latencyMax = 600;
  /** Posição da taxa de falha em `failOptions`. */
  @observe() failIndex = 0;
  @observe() failOptions: readonly string[] = [];
  /** Data-âncora da base. */
  @observe() anchor = '';
  /** Registros por coleção, para leitura. */
  @observe() counts: (readonly [string, string])[] = [];
  /** Alterações guardadas no diário. */
  @observe() journal = 0;
  /** Pedido de restaurar, à espera da confirmação. */
  @observe() confirmingRestore = false;
  /** Restaurando (a view mostra o monitor de progresso). */
  @observe() restoring = false;

  onSaveConfig = Scope.ASYNC_ACTION;
  onAskRestore = Scope.ASYNC_ACTION;
  onCancelRestore = Scope.ASYNC_ACTION;
  onRestore = Scope.ASYNC_ACTION;
  onSyncLatency: (min: number, max: number) => void = () => {};
  onSyncFail: (index: number) => void = () => {};

  /** "Respostas entre 150 e 600 ms". */
  get latencyLabel(): string {
    return t('settings.api.latencyLabel', { min: String(this.latencyMin), max: String(this.latencyMax) });
  }

  get anchorLabel(): string {
    return formatDate(this.anchor);
  }

  get journalLabel(): string {
    return t('settings.api.journalLabel', { count: this.journal, text: I18n.INSTANCE.number(this.journal) });
  }
}
