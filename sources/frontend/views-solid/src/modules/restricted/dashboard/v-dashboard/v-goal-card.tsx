/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { GoalCardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Frame } from './frame';
import { Ring } from './ring';

/** Monthly goal. */
export function GoalCardView(props: ViewProps<GoalCardScope>): Element {
  const s = props.scope;
  return (
    <Frame card={s}>
      <div class="goal">
        <Ring ratio={s.ratio} label={s.ratioLabel} />
        <div class="stack goal-text">
          <strong>{s.ratioLabel}</strong>
          <span>{t('dashboard.goal.achievedOf', { achieved: s.achievedLabel, monthly: s.monthlyLabel })}</span>
          <span class="muted">{s.remainingLabel}</span>
        </div>
      </div>
    </Frame>
  );
}
