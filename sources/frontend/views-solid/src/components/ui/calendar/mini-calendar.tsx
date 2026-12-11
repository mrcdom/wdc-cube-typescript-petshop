/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Month mini calendar on top of Kobalte's `Calendar`: month navigation, keyboard, names in the interface language and
 * accessibility come from it. The picked date comes from outside (from the address) and the pick goes back through `onPick`, in ISO.
 */
import { Calendar } from '@kobalte/core/calendar';
import { createSignal, Show, type Element } from 'solid-js';
import { Icon } from '../icon/icon';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

const pad = (n: number) => String(n).padStart(2, '0');
/** `yyyy-mm-dd` of the local date. */
const isoOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** Local `Date` (noon, far from daylight-saving switches) of a `yyyy-mm-dd`. */
const dateOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};

export type CalendarProps = {
  /** Picked date (`yyyy-mm-dd`); empty, none. */
  value: string;
  /** Today (`yyyy-mm-dd`); Kobalte already highlights the clock's today, this one only opens the right month with no pick. */
  today?: string;
  /** Dates highlighted besides the picked one (the week, in the week view; the holidays). */
  highlight?: (iso: string) => boolean;
  onPick: (iso: string) => void;
  class?: string;
};

/** The mini calendar. */
export function MiniCalendar(props: CalendarProps): Element {
  // the month in focus: the one the arrows picked, valid only while the outside date stays the same
  const [nav, setNav] = createSignal<{ for: string; date: Date } | undefined>();
  const focused = () => (nav()?.for === props.value ? nav()!.date : dateOf(props.value || props.today || isoOf(new Date())));
  return (
    <Calendar
      class={['calendar', props.class]}
      selectionMode="single"
      locale={I18n.INSTANCE.locale}
      value={props.value ? dateOf(props.value) : null}
      focusedValue={focused()}
      onFocusChange={(date: Date) => setNav({ for: props.value, date })}
      onChange={(date) => date && props.onPick(isoOf(date))}
    >
      <Calendar.Header class="calendar-head">
        <Calendar.PrevTrigger class="icon-btn" aria-label={t('components.ui.previousMonth')}>
          <Icon name="chevron-left" size={16} />
        </Calendar.PrevTrigger>
        <Calendar.Heading class="calendar-title" />
        <Calendar.NextTrigger class="icon-btn" aria-label={t('components.ui.nextMonth')}>
          <Icon name="chevron-right" size={16} />
        </Calendar.NextTrigger>
      </Calendar.Header>
      <Calendar.Body>
        <Calendar.Grid class="calendar-grid" weekDayFormat="narrow">
          <Calendar.GridHeader>
            <Calendar.GridHeaderRow>{(weekDay) => <Calendar.GridHeaderCell class="calendar-wd">{weekDay()}</Calendar.GridHeaderCell>}</Calendar.GridHeaderRow>
          </Calendar.GridHeader>
          <Calendar.GridBody>
            {(weekIndex) => (
              <Calendar.GridBodyRow weekIndex={weekIndex()}>
                {(date) => (
                  <Calendar.GridBodyCell date={date()!}>
                    <Show when={date()}>
                      {(day) => <Calendar.GridBodyCellTrigger class={['calendar-day', props.highlight?.(isoOf(day())) && 'calendar-hl']} />}
                    </Show>
                  </Calendar.GridBodyCell>
                )}
              </Calendar.GridBodyRow>
            )}
          </Calendar.GridBody>
        </Calendar.Grid>
      </Calendar.Body>
    </Calendar>
  );
}
