/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { AppearanceSectionScope } from 'petshop-frontend-presentation/settings';
import { Button, Card, Select } from '../../../../components/ui';
import { indexed } from './helpers';
import { Section } from './section';

/** Appearance. */
export function AppearanceSectionView(props: ViewProps<AppearanceSectionScope>): Element {
  const s = props.scope;
  return (
    <Section section={s}>
      <Card>
        <div class="form-grid">
          <Select
            class="span-6"
            label={t('settings.appearance.theme')}
            options={indexed(s.themeOptions)}
            value={String(s.themeIndex)}
            onChange={(v) => s.onSyncTheme(Number(v))}
          />
          <Select
            class="span-6"
            label={t('settings.appearance.density')}
            options={indexed(s.densityOptions)}
            value={String(s.densityIndex)}
            onChange={(v) => s.onSyncDensity(Number(v))}
          />
          <Select
            class="span-6"
            label={t('settings.appearance.fontSize')}
            options={indexed(s.fontSizeOptions)}
            value={String(s.fontSizeIndex)}
            onChange={(v) => s.onSyncFontSize(Number(v))}
          />
          <Select
            class="span-6"
            label={t('settings.appearance.font')}
            options={indexed(s.fontFamilyOptions)}
            value={String(s.fontFamilyIndex)}
            onChange={(v) => s.onSyncFontFamily(Number(v))}
          />
          <Select
            class="span-6"
            label={t('settings.appearance.locale')}
            options={indexed(s.localeOptions)}
            value={String(s.localeIndex)}
            onChange={(v) => s.onSyncLocale(Number(v))}
          />
        </div>
        <p class="muted">{t('settings.appearance.hint')}</p>
        <div class="form-actions">
          <Button onClick={() => void s.onReset()}>{t('settings.appearance.reset')}</Button>
          <Button variant="primary" onClick={() => void s.onApply()}>
            {t('settings.appearance.apply')}
          </Button>
        </div>
      </Card>
    </Section>
  );
}
