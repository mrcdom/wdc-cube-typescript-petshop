/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import { VisitCardScope } from 'petshop-frontend-presentation/schedule';
import { t } from 'petshop-frontend-presentation/i18n';
import { MenuButton } from '../../../../components/ui';
import { useDraggableVisit } from '../dnd';
import { PX_PER_MIN } from './helpers';

/** A visit card in the grid. */
export function Card(props: { card: VisitCardScope; dayStart: number }): Element {
  const v = props.card;
  const top = () => (v.startMinute - props.dayStart) * PX_PER_MIN;
  const height = () => Math.max(20, (v.endMinute - v.startMinute) * PX_PER_MIN - 2);
  const drag = useDraggableVisit(
    () => v.id,
    () => v.movable,
  );
  return (
    <div
      ref={drag.attach}
      role="listitem"
      class={[
        'visit',
        `status-${v.status}`,
        v.pending && 'visit-pending',
        v.movable && 'visit-movable',
        drag.dragging() && 'visit-dragging',
        height() < 44 && 'visit-short',
        height() >= 44 && height() < 76 && 'visit-compact',
        v.lanes >= 3 && 'visit-narrow',
      ]}
      style={{
        '--card': v.color,
        top: `${top()}px`,
        height: `${height()}px`,
        left: `calc(${(v.lane / v.lanes) * 100}% + 2px)`,
        width: `calc(${100 / v.lanes}% - 4px)`,
      }}
      title={`${v.timeLabel} · ${v.petName} (${v.customerName})\n${v.servicesLabel} · ${v.professionalName}\n${v.statusLabel} · ${v.priceLabel}${v.notes ? `\n${v.notes}` : ''}`}
    >
      {/* named by what it shows (the time, the pet, the services, the status): a name of its own would leave the visible
          text out of it (WCAG 2.5.3) */}
      <button type="button" class="visit-open" onClick={() => void v.onOpen()}>
        <span class="visit-time">{v.startLabel}</span>
        <strong class="visit-pet">{v.petName}</strong>
        <span class="visit-services">{v.servicesLabel}</span>
        <span class={['pill', `pill-${v.status}`]}>{v.statusLabel}</span>
      </button>
      <Show when={v.steps.length}>
        <MenuButton
          class="visit-menu"
          label="⋯"
          ariaLabel={t('schedule.card.status', { pet: v.petName })}
          actions={v.steps.map((step) => ({ label: step.label, danger: step.status === 'cancelled', onSelect: () => void v.onAdvance(step.status) }))}
        />
      </Show>
    </div>
  );
}

// :: New booking
