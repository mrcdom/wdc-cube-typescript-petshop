/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ReportsScope } from 'petshop-frontend-presentation/reports';
import { Slot } from '../../../../components/slot';
import { PageHeader, TabBar } from '../../../../components/ui';

/** A tela de relatórios. */
export function ReportsView(props: ViewProps<ReportsScope>): Element {
  const s = props.scope;
  return (
    <div class="reports">
      <PageHeader title={s.title} subtitle={s.unitLabel}>
        <div class="reports-period">
          <Slot scope={s.periodPicker} />
        </div>
      </PageHeader>
      <TabBar
        ariaLabel={s.title}
        tabs={s.tabs.map((tab) => ({ value: tab.id, label: tab.label }))}
        value={s.activeTab}
        onChange={(id) => void s.onSelectTab(id)}
      />
      <div class="reports-body">
        <Slot scope={s.body} />
      </div>
    </div>
  );
}
