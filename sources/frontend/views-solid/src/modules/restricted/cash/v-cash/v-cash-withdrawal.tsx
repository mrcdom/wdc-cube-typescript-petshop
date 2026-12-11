/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CashWithdrawalScope } from 'petshop-frontend-presentation/cash';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, RadioGroup, TextField } from '../../../../components/ui';

/** Sangria ou suprimento (diálogo). */
export function CashWithdrawalView(props: ViewProps<CashWithdrawalScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <RadioGroup
        label={t('cash.withdrawal.kind')}
        options={s.kindOptions.map((label, index) => ({ value: String(index), label }))}
        value={String(s.kindIndex)}
        onChange={(value) => void s.onSelectKind(Number(value))}
      />
      <p class="muted">{s.drawerLabel}</p>
      <TextField
        label={t('cash.withdrawal.amount')}
        value={s.amountText}
        onInput={s.onSyncAmount}
        placeholder={t('cash.withdrawal.amountPlaceholder')}
        error={s.amountError || undefined}
        description={s.afterLabel}
        autofocus
      />
      <TextField label={t('cash.withdrawal.note')} multiline value={s.note} onInput={s.onSyncNote} description={s.noteCountLabel} />
      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
          {s.saving ? t('cash.withdrawal.saving') : t('cash.withdrawal.save')}
        </Button>
      </div>
    </div>
  );
}
