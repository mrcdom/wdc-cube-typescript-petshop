/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, type Element } from 'solid-js';
import { ScheduleColumnScope } from 'petshop-frontend-presentation/schedule';
import { useDropColumn } from '../dnd';
import { Card } from './card';
import { PX_PER_MIN } from './helpers';

/** Uma coluna: as linhas das horas, os cartões e o alvo de soltar. */
export function Column(props: { column: ScheduleColumnScope; dayStart: number; dayEnd: number; height: number; hours: number[] }): Element {
  const c = props.column;
  const drop = useDropColumn(
    () => c.droppable,
    PX_PER_MIN,
    (visitId, minutesFromTop) => void c.onDropVisit(visitId, Math.round(props.dayStart + minutesFromTop)),
  );
  return (
    <div
      ref={drop.attach}
      class={['agenda-col', c.today && 'agenda-today', c.closed && 'agenda-closed', drop.over() && 'agenda-over']}
      style={{ height: `${props.height}px` }}
      role="list"
      aria-label={`${c.title}: ${c.caption}`}
    >
      <For each={props.hours}>{(minute) => <div class="agenda-line" style={{ top: `${(minute - props.dayStart) * PX_PER_MIN}px` }} />}</For>
      <For each={c.cards}>{(card) => <Card card={card} dayStart={props.dayStart} />}</For>
    </div>
  );
}
