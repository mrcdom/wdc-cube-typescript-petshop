/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { UnitSectionScope } from 'petshop-frontend-presentation/settings';
import { Button, Card, Dropzone, TextField } from '../../../../components/ui';
import { Section } from './section';

/** Dados da unidade. */
export function UnitSectionView(props: ViewProps<UnitSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <Card>
        <div class="form-grid">
          <TextField class="span-6" label={t('settings.unit.name')} value={s.unitName} onInput={s.onSyncName} />
          <TextField class="span-4" label={t('settings.unit.city')} value={s.city} readOnly />
          <TextField class="span-2" label={t('settings.unit.state')} value={s.state} readOnly />
          <TextField class="span-4" label={t('settings.unit.goal')} value={s.goal} onInput={s.onSyncGoal} />
        </div>
        <div class="unit-logo">
          <img src={s.logoUrl} alt={t('settings.unit.logoAlt')} />
          <div class="stack">
            <Dropzone
              text={t('settings.unit.logoDrop')}
              accept="image/png,image/svg+xml"
              maxBytes={1_000_000}
              onFiles={(files) => void s.onLogoChosen(files[0]!.name)}
            />
            <Show when={s.logoFile}>
              <span class="muted">{t('settings.unit.logoFile', { name: s.logoFile })}</span>
            </Show>
          </div>
        </div>
        <div class="form-actions">
          <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? t('settings.saving') : t('settings.save')}
          </Button>
        </div>
      </Card>
    </Section>
  );
}
