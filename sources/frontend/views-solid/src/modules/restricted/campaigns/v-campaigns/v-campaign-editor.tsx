/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CampaignEditorScope, type RecipientRow } from 'petshop-frontend-presentation/campaigns';
import { t } from 'petshop-frontend-presentation/i18n';
import { Badge, Button, Checkbox, DataGrid, RichEditor, Select, TabBar, TextField, type GridColumn } from '../../../../components/ui';
import { STATUS_TONES } from './helpers';

const tabs = () => [
  { value: 'content', label: t('campaigns.editor.tabContent') },
  { value: 'audience', label: t('campaigns.editor.tabAudience') },
  { value: 'preview', label: t('campaigns.editor.tabPreview') },
];

/** O editor de campanha (diálogo). */
export function CampaignEditorView(props: ViewProps<CampaignEditorScope>): Element {
  const s = props.scope;
  const indexed = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));
  const toggleTest = (id: number, on: boolean) => s.onSyncTestIds(on ? [...s.testIds, id] : s.testIds.filter((other) => other !== id));
  const columns = (): GridColumn<RecipientRow>[] => [
    {
      id: 'test',
      header: t('campaigns.editor.colTest'),
      width: '64px',
      align: 'center',
      cell: (r) => (
        <input
          type="checkbox"
          class="test-check"
          aria-label={t('campaigns.editor.testFor', { name: r.name })}
          checked={s.testIds.includes(r.id)}
          onChange={(e) => toggleTest(r.id, e.currentTarget.checked)}
        />
      ),
    },
    { id: 'name', header: t('campaigns.editor.colOwner'), width: 'minmax(160px, 2fr)', cell: (r) => <span>{r.name}</span> },
    { id: 'email', header: t('campaigns.editor.colEmail'), width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.email}</span> },
    { id: 'unit', header: t('campaigns.editor.colUnit'), width: '120px', cell: (r) => r.unitName },
    { id: 'situation', header: t('campaigns.editor.colSituation'), width: '100px', cell: (r) => r.situation },
    { id: 'pets', header: t('campaigns.editor.colPets'), width: '64px', align: 'right', cell: (r) => r.petCount },
  ];
  return (
    <div class="stack campaign-editor">
      <div class="row">
        <Badge tone={STATUS_TONES[s.status] ?? 'neutral'}>{s.statusLabel}</Badge>
        <Show when={s.readOnly}>
          <span class="muted">{t('campaigns.editor.readOnly')}</span>
        </Show>
      </div>
      <TabBar ariaLabel={t('campaigns.editor.tabs')} tabs={tabs()} value={s.tab} onChange={(value) => void s.onSelectTab(value)} />
      <Show when={s.message}>
        <p class={s.messageIsError ? 'form-error' : 'notice'} role={s.messageIsError ? 'alert' : 'status'}>
          {s.message}
        </p>
      </Show>

      <Show when={!s.loading} fallback={<p class="muted">{t('campaigns.editor.loading')}</p>}>
        <Show when={s.tab === 'content'}>
          <TextField label={t('campaigns.editor.subject')} value={s.subject} onInput={s.onSyncSubject} readOnly={s.readOnly} />
          <div class="field">
            <span class="field-label">{t('campaigns.editor.email')}</span>
            <RichEditor
              value={s.html}
              onChange={s.onSyncHtml}
              readOnly={s.readOnly}
              ariaLabel={t('campaigns.editor.body')}
              placeholder={t('campaigns.editor.bodyPlaceholder')}
            />
          </div>
        </Show>

        <Show when={s.tab === 'audience'}>
          <div class="form-grid">
            <Select
              class="span-4"
              label={t('campaigns.editor.species')}
              options={indexed(s.speciesOptions)}
              value={String(s.speciesIndex)}
              onChange={(v) => s.onSyncSpecies(Number(v))}
              disabled={s.readOnly}
            />
            <Select
              class="span-4"
              label={t('campaigns.editor.unit')}
              options={indexed(s.unitOptions)}
              value={String(s.unitIndex)}
              onChange={(v) => s.onSyncUnit(Number(v))}
              disabled={s.readOnly}
            />
            <Select
              class="span-4"
              label={t('campaigns.editor.ownerSituation')}
              options={indexed(s.situationOptions)}
              value={String(s.situationIndex)}
              onChange={(v) => s.onSyncSituation(Number(v))}
              disabled={s.readOnly}
            />
          </div>
          <div class="row">
            <Checkbox label={t('campaigns.editor.marketing')} checked={s.marketing} onChange={s.onSyncMarketing} disabled={s.readOnly} />
            <div class="spacer" />
            <Button disabled={s.audienceLoading || s.campaignId === undefined} onClick={() => void s.onCalculate()}>
              {s.audienceLoading ? t('campaigns.editor.calculating') : t('campaigns.editor.calculate')}
            </Button>
          </div>
          <strong>{s.audienceLabel}</strong>
          <Show when={s.recipients.length}>
            <span class="muted">{t('campaigns.editor.sampleHint')}</span>
            <DataGrid
              class="recipients"
              ariaLabel={t('campaigns.editor.sample')}
              rowKey={(r) => r.id}
              columns={columns()}
              rows={s.recipients}
              loading={s.audienceLoading}
            />
          </Show>
        </Show>

        <Show when={s.tab === 'preview'}>
          {/* sem scripts: só ler o e-mail (a mesma origem, para as imagens servidas pelo service worker) */}
          <iframe class="campaign-preview" title={t('campaigns.editor.preview')} sandbox="allow-same-origin" srcdoc={s.previewHtml} />
        </Show>
      </Show>

      <Show when={s.confirmingDelete}>
        <div class="confirm-box" role="alertdialog" aria-label={t('campaigns.editor.confirmDelete')}>
          <span>{t('campaigns.editor.deleteQuestion', { subject: s.subject })}</span>
          <div class="spacer" />
          <Button onClick={() => void s.onCancelDelete()}>{t('campaigns.editor.keep')}</Button>
          <Button variant="danger" onClick={() => void s.onDelete()}>
            {t('campaigns.editor.delete')}
          </Button>
        </div>
      </Show>

      <div class="form-actions">
        <Show when={s.campaignId !== undefined && !s.readOnly && !s.confirmingDelete}>
          <Button variant="danger" disabled={s.saving} onClick={() => void s.onAskDelete()}>
            {t('campaigns.editor.delete')}
          </Button>
        </Show>
        <div class="spacer" />
        <Show when={s.campaignId !== undefined}>
          <Button
            disabled={s.saving || !s.testIds.length}
            title={s.testIds.length ? '' : t('campaigns.editor.sendTestHint')}
            onClick={() => void s.onSendTest()}
          >
            {t('campaigns.editor.sendTest')}
            {s.testIds.length ? ` (${s.testIds.length})` : ''}
          </Button>
        </Show>
        <Button onClick={() => void s.onClose()}>{t('campaigns.editor.close')}</Button>
        <Show when={!s.readOnly}>
          <Button disabled={s.saving} onClick={() => void s.onSave()}>
            {s.saving ? t('campaigns.editor.saving') : t('campaigns.editor.saveDraft')}
          </Button>
          <Button variant="primary" disabled={s.saving || s.campaignId === undefined} onClick={() => void s.onSchedule()}>
            {t('campaigns.editor.schedule')}
          </Button>
        </Show>
      </div>
    </div>
  );
}
