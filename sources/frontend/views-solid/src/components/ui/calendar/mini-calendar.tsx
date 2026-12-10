/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Minicalendário do mês sobre o `Calendar` do Kobalte: navegação entre meses, teclado, nomes no idioma da interface e
 * acessibilidade vêm dele. A data escolhida vem de fora (do endereço) e a escolha volta por `onPick`, em ISO.
 */
import { Calendar } from '@kobalte/core/calendar';
import { createSignal, Show, type Element } from 'solid-js';
import { Icon } from '../icon/icon';
import { I18n, t } from 'petshop-frontend-presentation/i18n';

const pad = (n: number) => String(n).padStart(2, '0');
/** `aaaa-mm-dd` da data local. */
const isoOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** `Date` local (meio-dia, longe das viradas de horário de verão) de um `aaaa-mm-dd`. */
const dateOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};

export type CalendarProps = {
  /** Data escolhida (`aaaa-mm-dd`); vazia, nenhuma. */
  value: string;
  /** Hoje (`aaaa-mm-dd`); o Kobalte já realça o dia de hoje do relógio, este só abre o mês certo sem escolha. */
  today?: string;
  /** Datas realçadas além da escolhida (a semana, na visão semanal; os feriados). */
  highlight?: (iso: string) => boolean;
  onPick: (iso: string) => void;
  class?: string;
};

/** O minicalendário. */
export function MiniCalendar(props: CalendarProps): Element {
  // o mês em foco: o que as setas escolheram, valendo só enquanto a data de fora for a mesma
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
