/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes of the Settings sections (dedicated children).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatDate } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { Clock } from '../../../../infra/index';

/** Base of the sections: waiting, failure and notice. */
@Observable
export abstract class SettingsSectionScope extends Scope {
  @observe() loading = false;
  /** The first load already arrived (the following ones do not redo the form). */
  @observe() ready = false;
  /** Load failure. */
  @observe() error = '';
  /** Notice (saved, did not save); kept on a navigation failure (rule 18). */
  @observe({ kept: true }) message = '';
  @observe({ kept: true }) messageIsError = false;
  /** Gravando. */
  @observe() saving = false;

  onRetry = Scope.ASYNC_ACTION;
}

/** Unit data. */
@Observable
export class UnitSectionScope extends SettingsSectionScope {
  @observe() unitName = '';
  @observe() city = '';
  @observe() state = '';
  /** Monthly goal, in the money field format (`180000.00`). */
  @observe() goal = '';
  /** Address of the generated logo. */
  @observe() logoUrl = '';
  /** Name of the chosen logo file (the demo does not save it). */
  @observe() logoFile = '';

  onSave = Scope.ASYNC_ACTION;
  /** Logo chosen (the file name). */
  onLogoChosen = Scope.ASYNC_ACTION_STRING;
  onSyncName: (value: string) => void = () => {};
  onSyncGoal: (value: string) => void = () => {};
}

/** A weekday in the hours. */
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

/** Hours and holidays. */
@Observable
export class HoursSectionScope extends SettingsSectionScope {
  @observe() days: DayRowScope[] = [];
  /** Holidays (ISO dates, in order). */
  @observe() holidays: string[] = [];

  /** Marks or unmarks the holiday (ISO date). */
  onToggleHoliday = Scope.ASYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;

  /** Holidays for display (`25/12/2026`). */
  get holidayLabels(): string[] {
    return this.holidays.map((iso) => formatDate(iso));
  }

  /** The upcoming holidays (from today on), for the list: ISO date and display. */
  get upcomingHolidays(): { iso: string; label: string }[] {
    const today = Clock.INSTANCE.today();
    return this.holidays.filter((iso) => iso >= today).map((iso) => ({ iso, label: formatDate(iso) }));
  }
}

/** Row of the user list. */
export interface UserRow {
  id: number;
  name: string;
  login: string;
  profile: string;
  units: string;
}

/** Users and profiles. */
@Observable
export class UsersSectionScope extends SettingsSectionScope {
  @observe() rows: UserRow[] = [];

  /** Opens the user (by id) in the dialog. */
  onOpenUser = Scope.ASYNC_ACTION_NUMBER;
  onNewUser = Scope.ASYNC_ACTION;

  get countLabel(): string {
    return t('settings.users.count', { count: this.rows.length });
  }
}

/** Appearance (local preference, out of the address). */
@Observable
export class AppearanceSectionScope extends SettingsSectionScope {
  @observe() themeIndex = 0;
  @observe() densityIndex = 0;
  @observe() fontSizeIndex = 0;
  @observe() fontFamilyIndex = 0;
  @observe() localeIndex = 0;
  /** Options of each picker. */
  @observe() themeOptions: readonly string[] = [];
  @observe() densityOptions: readonly string[] = [];
  @observe() fontSizeOptions: readonly string[] = [];
  @observe() fontFamilyOptions: readonly string[] = [];
  @observe() localeOptions: readonly string[] = [];

  /** Stores and applies. */
  onApply = Scope.ASYNC_ACTION;
  /** Back to the default and applies. */
  onReset = Scope.ASYNC_ACTION;
  onSyncTheme: (index: number) => void = () => {};
  onSyncDensity: (index: number) => void = () => {};
  onSyncFontSize: (index: number) => void = () => {};
  onSyncFontFamily: (index: number) => void = () => {};
  onSyncLocale: (index: number) => void = () => {};
}

/** Demo API: latency, failures and restoring the data. */
@Observable
export class ApiSectionScope extends SettingsSectionScope {
  /** Minimum and maximum latency, in ms. */
  @observe() latencyMin = 150;
  @observe() latencyMax = 600;
  /** Position of the failure rate in `failOptions`. */
  @observe() failIndex = 0;
  @observe() failOptions: readonly string[] = [];
  /** Anchor date of the database. */
  @observe() anchor = '';
  /** Records per collection, for display. */
  @observe() counts: (readonly [string, string])[] = [];
  /** Changes kept in the journal. */
  @observe() journal = 0;
  /** Request to restore, awaiting confirmation. */
  @observe() confirmingRestore = false;
  /** Restoring (the view shows the progress monitor). */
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
