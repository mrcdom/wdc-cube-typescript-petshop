/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetVaccinesTabScope, VaccineRowScope } from 'petshop-frontend-presentation/pet-record';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Button, DataGrid, DateField, Icon, TextField, type GridColumn } from '../../../../components/ui';

const DOSE_TONES: Record<string, string> = { up_to_date: 'tone-ok', due_soon: 'tone-warn', overdue: 'tone-danger', no_booster: 'muted' };

type VaccineEdit = { key: string; name: string; date: string; batch: string; next: string };

const EMPTY_EDIT: VaccineEdit = { key: '', name: '', date: '', batch: '', next: '' };

const toDate = (iso: string) => (iso ? new Date(`${iso}T12:00:00`) : null);

const toIso = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/** Vaccines: grid with add, edit and delete; the vaccination card is only saved on "Save card". */
export function PetVaccinesTabView(props: ViewProps<PetVaccinesTabScope>): Element {
  const s = props.scope;
  // row being edited: view state until confirmed (then it goes to the scope through onCommitRow)
  const [edit, setEdit] = createSignal<VaccineEdit | undefined>();
  const [editError, setEditError] = createSignal<string | undefined>();
  const patch = (fields: Partial<VaccineEdit>) => setEdit((current) => current && { ...current, ...fields });
  const commit = () => {
    const e = edit();
    if (!e) return;
    const input = { key: e.key, name: e.name.trim(), date: toDate(e.date), batch: e.batch.trim(), next: toDate(e.next) };
    const error = s.check(input);
    setEditError(error);
    if (error) return;
    void s.onCommitRow(input);
    setEdit(undefined);
  };
  const columns: GridColumn<VaccineRowScope>[] = [
    { id: 'name', header: t('pets.vaccines.columns.name'), width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.name}</span> },
    { id: 'date', header: t('pets.vaccines.columns.date'), width: '120px', cell: (r) => I18n.INSTANCE.date(r.date) },
    { id: 'batch', header: t('pets.vaccines.columns.batch'), width: '120px', cell: (r) => r.batch },
    { id: 'next', header: t('pets.vaccines.columns.next'), width: '130px', cell: (r) => I18n.INSTANCE.date(r.next) || '—' },
    {
      id: 'status',
      header: t('pets.vaccines.columns.status'),
      width: 'minmax(150px, 1fr)',
      cell: (r) => <strong class={DOSE_TONES[r.status]}>{r.statusLabel}</strong>,
    },
    {
      id: 'actions',
      header: '',
      width: '84px',
      cell: (r) => (
        <Show when={!s.readOnly}>
          <button
            type="button"
            class="icon-btn"
            aria-label={t('pets.vaccines.edit', { name: r.name })}
            onClick={() => {
              setEditError(undefined);
              setEdit({ key: String(r.identity), name: r.name, date: r.date, batch: r.batch, next: r.next });
            }}
          >
            <Icon name="edit" size={16} />
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label={t('pets.vaccines.remove', { name: r.name })}
            onClick={() => void s.onDeleteRow(String(r.identity))}
          >
            <Icon name="trash" size={16} />
          </button>
        </Show>
      ),
    },
  ];
  return (
    <div class="stack">
      <div class="row">
        <strong>{s.countLabel}</strong>
        <div class="spacer" />
        <Show when={!s.readOnly}>
          <Button
            disabled={!!edit()}
            onClick={() => {
              setEditError(undefined);
              setEdit({ ...EMPTY_EDIT });
            }}
          >
            {t('pets.vaccines.add')}
          </Button>
          <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
            {t('pets.discard')}
          </Button>
          <Button variant="primary" disabled={!s.dirty || s.saving} onClick={() => void s.onSave()}>
            {s.saving ? t('pets.saving') : t('pets.vaccines.save')}
          </Button>
        </Show>
      </div>
      <Show when={edit()}>
        {(e) => (
          <div class="card vaccine-edit">
            <div class="form-grid">
              <label class="field span-4">
                <span class="field-label">{t('pets.vaccines.columns.name')}</span>
                <input class="input" list="vaccine-suggestions" value={e().name} onInput={(ev) => patch({ name: ev.currentTarget.value })} />
                <datalist id="vaccine-suggestions">
                  <For each={s.suggestions}>{(name) => <option value={name} />}</For>
                </datalist>
              </label>
              <DateField class="span-3" label={t('pets.vaccines.columns.date')} value={e().date} onChange={(d) => patch({ date: toIso(d) })} />
              <TextField class="span-2" label={t('pets.vaccines.columns.batch')} value={e().batch} onInput={(batch) => patch({ batch })} />
              <DateField class="span-3" label={t('pets.vaccines.columns.next')} value={e().next} onChange={(d) => patch({ next: toIso(d) })} />
            </div>
            <Show when={editError()}>
              <span class="field-error">{editError()}</span>
            </Show>
            <div class="form-actions">
              <Button size="sm" onClick={() => setEdit(undefined)}>
                {t('common.cancel')}
              </Button>
              <Button size="sm" variant="primary" onClick={commit}>
                {e().key ? t('pets.vaccines.apply') : t('pets.vaccines.include')}
              </Button>
            </div>
          </div>
        )}
      </Show>
      <Show when={s.saveError}>
        <p class="form-error" role="alert">
          {s.saveError}
        </p>
      </Show>
      <DataGrid
        ariaLabel={t('pets.vaccines.gridAria')}
        class="vaccines-grid"
        columns={columns}
        rows={s.rows}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={t('pets.vaccines.empty')}
      />
      <Show when={!s.readOnly}>
        <p class="field-description">{t('pets.vaccines.hint')}</p>
      </Show>
    </div>
  );
}
