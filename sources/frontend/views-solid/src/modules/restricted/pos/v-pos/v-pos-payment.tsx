/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PosPaymentScope } from 'petshop-frontend-presentation/pos';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, RadioGroup, Select, TextField } from '../../../../components/ui';

/** Pagamento (diálogo). Durante a autorização, a janela de progresso toma o lugar do formulário. */
export function PosPaymentView(props: ViewProps<PosPaymentScope>): Element {
  const s = props.scope;
  const methodOptions = () => s.methodOptions.map((label, index) => ({ value: String(index), label }));
  return (
    <Show
      when={!s.authorizing}
      fallback={
        <div class="stack pos-auth" role="status" aria-live="polite">
          <strong>{s.authMessage}</strong>
          <progress class="progress" max={1} value={s.progress} />
          <span class="muted">{s.authStatus}</span>
        </div>
      }
    >
      <div class="stack">
        <Show when={s.error}>
          <p class="form-error" role="alert">
            {s.error}
          </p>
        </Show>
        <div class="row">
          <span class="muted">{s.loading ? t('pos.payment.loading') : s.summary}</span>
          <div class="spacer" />
          <strong class="pos-pay-total">{s.totalLabel}</strong>
        </div>
        <RadioGroup
          class="pos-methods"
          label={t('pos.payment.method')}
          options={methodOptions()}
          value={String(s.methodIndex)}
          onChange={(value) => void s.onSelectMethod(Number(value))}
          disabled={s.loading}
        />
        <Show when={s.method === 'credito'}>
          <Select
            label={t('pos.payment.installments')}
            options={s.installmentOptions.map((label, index) => ({ value: String(index + 1), label }))}
            value={String(s.installments)}
            onChange={(value) => void s.onSelectInstallments(Number(value))}
          />
        </Show>
        <Show when={s.method === 'dinheiro'}>
          <TextField
            label={t('pos.payment.received')}
            value={s.receivedText}
            onInput={s.onSyncReceived}
            placeholder={t('pos.payment.receivedPlaceholder')}
            description={s.changeLabel}
            autofocus
            onEnter={() => s.canConfirm && void s.onConfirm()}
          />
        </Show>
        <Show when={s.blocker}>
          <p class="muted">{s.blocker}</p>
        </Show>
        <div class="form-actions">
          <Button onClick={() => void s.onClose()}>{t('pos.payment.back')}</Button>
          <Button variant="primary" disabled={!s.canConfirm} onClick={() => void s.onConfirm()}>
            {t('pos.payment.confirm')}
          </Button>
        </div>
      </div>
    </Show>
  );
}
