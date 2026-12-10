/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { HoursSectionScope } from 'petshop-frontend-presentation/settings';
import { Button, Card, Checkbox, MiniCalendar } from '../../../../components/ui';
import { Section } from './section';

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
                      <input
                        class="input"
                        type="time"
                        aria-label={t('settings.hours.opens', { day: day.label })}
                        value={day.start}
                        disabled={!day.open}
                        onInput={(e) => day.onSyncStart(e.currentTarget.value)}
                      />
                    </td>
                    <td class="muted">{t('settings.hours.to')}</td>
                    <td>
                      <input
                        class="input"
                        type="time"
                        aria-label={t('settings.hours.closes', { day: day.label })}
                        value={day.end}
                        disabled={!day.open}
                        onInput={(e) => day.onSyncEnd(e.currentTarget.value)}
                      />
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
                  <button
                    type="button"
                    class="chip-x"
                    aria-label={t('settings.hours.removeHoliday', { date: holiday.label })}
                    onClick={() => void s.onToggleHoliday(holiday.iso)}
                  >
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
