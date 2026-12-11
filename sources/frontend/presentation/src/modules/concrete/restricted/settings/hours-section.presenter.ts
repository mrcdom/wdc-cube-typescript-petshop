/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Settings section: hours and holidays.
 */
import { untracked } from 'wdc-cube';
import { type Unit } from '../../../../domain/index';
import { UnitGet, UnitUpdate } from 'petshop-shared-api';
import { apiSession } from '../../../../infra/index';
import { t } from '../../../../i18n/i18n';
import { DayRowScope, HoursSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';
import { message, SectionPresenter } from './section.presenter';

/** Weekdays (0 = Sunday), in the current language. */
const weekdays = (): string[] => [0, 1, 2, 3, 4, 5, 6].map((day) => t(`settings.hours.weekdays.d${day}` as 'settings.hours.weekdays.d0'));
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Hours and holidays. */
export class HoursSection extends SectionPresenter<HoursSectionScope> {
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
    return (await new UnitGet({ id: this.owner.unitId }).run(apiSession())).unit;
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
      const { unit } = await new UnitUpdate({ id: this.owner.unitId, fields: { hours, holidays: [...this.scope.holidays] } }).run(apiSession());
      this.fill(unit);
      this.say(t('settings.hours.saved'));
    } catch (caught) {
      this.say(message(caught), true);
    } finally {
      this.scope.saving = false;
    }
  }
}
