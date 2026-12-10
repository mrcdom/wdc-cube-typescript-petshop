/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Ficha do pet (genérica: aberta em Pets e dentro da ficha do tutor). O cabeçalho e as abas; cada aba é um scope
 * próprio, desenhado abaixo.
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import {
  ALLERGIES_MAX,
  MedicalNoteScope,
  PetDataTabScope,
  PetNotesTabScope,
  PetPedigreeTabScope,
  PetPhotosTabScope,
  PetRecordScope,
  PetSummaryTabScope,
  PetVaccinesTabScope,
  PetWeightTabScope,
  VaccineRowScope,
  type PedigreeItem,
  type WeightPoint,
} from 'petshop-presentation/pet-record';
import { Slot } from '../../../components/slot';
import {
  Badge,
  Button,
  Chart,
  Checkbox,
  cssVar,
  DataGrid,
  DateField,
  Dropzone,
  Fieldset,
  Icon,
  RadioGroup,
  RichEditor,
  Select,
  TabBar,
  TextField,
  type ChartOption,
  type GridColumn,
} from '../../../components/ui';
import './pet-record.css';

const indexOptions = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));

/** A ficha. */
export function PetRecordView(props: ViewProps<PetRecordScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <header class="card pet-head">
        <Show when={s.photoUrl}>
          <img class="pet-head-photo" src={s.photoUrl} alt="" />
        </Show>
        <div class="pet-head-text">
          <button type="button" class="link-btn pet-back" onClick={() => void s.onBack()}>
            ‹ {s.origin || 'Voltar'}
          </button>
          <h1 class="page-title">{s.loading && !s.name ? 'Carregando…' : s.title}</h1>
          <p class="page-subtitle">{[s.kindLabel, s.detailLabel].filter(Boolean).join(' · ')}</p>
        </div>
        <Show when={s.customerName}>
          <div class="pet-head-owner">
            <span class="field-label">Tutor</span>
            <Show when={s.canOpenCustomer} fallback={<strong>{s.customerName}</strong>}>
              <button type="button" class="link-btn" onClick={() => void s.onOpenCustomer()}>
                <strong>{s.customerName}</strong>
              </button>
            </Show>
          </div>
        </Show>
      </header>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <TabBar
        ariaLabel="Seções da ficha do pet"
        tabs={s.tabs.map((tab) => ({ value: tab.code, label: tab.label }))}
        value={s.recordTab}
        onChange={(value) => void s.onSelectTab(value as PetRecordScope['recordTab'])}
      />
      <Slot scope={s.tabBody} />
    </div>
  );
}

/** Resumo. */
export function PetSummaryTabView(props: ViewProps<PetSummaryTabScope>): Element {
  const s = props.scope;
  return (
    <div class="pet-summary">
      <figure class="card pet-portrait">
        <img src={s.photoUrl} alt={`Foto de ${s.name}`} />
        <figcaption>{s.name}</figcaption>
      </figure>
      <div class="stack">
        <dl class="props">
          <For each={s.items}>
            {(item) => (
              <>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </>
            )}
          </For>
        </dl>
        <Show when={s.nextVaccineLabel}>
          <p class={s.vaccineOverdue ? 'tone-danger' : 'muted'}>
            <strong>{s.vaccineOverdue ? 'Vacina vencida: ' : 'Próxima vacina: '}</strong>
            {s.nextVaccineLabel}
          </p>
        </Show>
      </div>
    </div>
  );
}

/** Dados (cadastro e edição). */
export function PetDataTabView(props: ViewProps<PetDataTabScope>): Element {
  const s = props.scope;
  return (
    <form
      class="stack pet-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!s.readOnly) void s.onSave();
      }}
    >
      <Show when={s.isNew}>
        <Fieldset legend="Tutor">
          <Slot scope={s.customerPicker} />
          <Show when={s.customerError}>
            <span class="field-error">{s.customerError}</span>
          </Show>
        </Fieldset>
      </Show>
      <Fieldset legend="Identificação">
        <div class="form-grid">
          <TextField class="span-4" label="Nome" value={s.name} onInput={s.onSyncName} readOnly={s.readOnly} error={s.nameError} />
          <Select
            class="span-4"
            label="Espécie"
            placeholder="Escolha"
            options={indexOptions(s.speciesOptions)}
            value={s.speciesIndex >= 0 ? String(s.speciesIndex) : undefined}
            onChange={(value) => s.onSyncSpecies(Number(value))}
            disabled={s.readOnly}
          />
          <Select
            class="span-4"
            label={s.loadingBreeds ? 'Raça (carregando…)' : 'Raça'}
            options={indexOptions(s.breedOptions)}
            value={String(s.breedIndex)}
            onChange={(value) => s.onSyncBreed(Number(value))}
            disabled={s.readOnly || !s.speciesId}
          />
          <Select
            class="span-4"
            label="Porte"
            options={indexOptions(s.sizeOptions)}
            value={String(s.sizeIndex)}
            onChange={(value) => s.onSyncSize(Number(value))}
            disabled={s.readOnly}
          />
          <RadioGroup
            class="span-4 pet-sex"
            label="Sexo"
            options={[
              { value: 'M', label: 'Macho' },
              { value: 'F', label: 'Fêmea' },
            ]}
            value={s.sex}
            onChange={(value) => s.onSyncSex(value as 'M' | 'F')}
            disabled={s.readOnly}
          />
          <DateField class="span-4" label="Nascimento" value={s.birth} onChange={s.onSyncBirth} error={s.birthError} readOnly={s.readOnly} />
          <TextField class="span-4" label="Pelagem" value={s.coat} onInput={s.onSyncCoat} readOnly={s.readOnly} />
          <Checkbox class="span-8 pet-neutered" label="Castrado(a)" checked={s.neutered} onChange={s.onSyncNeutered} disabled={s.readOnly} />
          <TextField
            class="span-12"
            label={`Alergias e cuidados (${s.allergies.length}/${ALLERGIES_MAX})`}
            multiline
            value={s.allergies}
            onInput={s.onSyncAllergies}
            readOnly={s.readOnly}
          />
        </div>
      </Fieldset>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={!s.readOnly}>
        <div class="form-actions">
          <Button disabled={s.saving} onClick={() => void s.onCancel()}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={s.saving || (!s.dirty && !s.isNew)}>
            {s.saving ? 'Salvando…' : s.isNew ? 'Cadastrar' : 'Salvar'}
          </Button>
        </div>
      </Show>
    </form>
  );
}

const DOSE_TONES: Record<string, string> = { em_dia: 'tone-ok', proxima: 'tone-warn', vencida: 'tone-danger', sem_reforco: 'muted' };

type VaccineEdit = { key: string; name: string; date: string; batch: string; next: string };
const EMPTY_EDIT: VaccineEdit = { key: '', name: '', date: '', batch: '', next: '' };
const toDate = (iso: string) => (iso ? new Date(`${iso}T12:00:00`) : null);
const toIso = (date: Date | null) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';

/** Vacinas: grade com inclusão, edição e exclusão; a carteira só é gravada em "Salvar carteira". */
export function PetVaccinesTabView(props: ViewProps<PetVaccinesTabScope>): Element {
  const s = props.scope;
  // linha em edição: estado da view até confirmar (aí vai ao scope por onCommitRow)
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
    { id: 'name', header: 'Vacina', width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.name}</span> },
    { id: 'date', header: 'Aplicação', width: '120px', cell: (r) => r.dateValue?.toLocaleDateString('pt-BR') ?? '' },
    { id: 'batch', header: 'Lote', width: '120px', cell: (r) => r.batch },
    { id: 'next', header: 'Próxima dose', width: '130px', cell: (r) => r.nextValue?.toLocaleDateString('pt-BR') ?? '—' },
    { id: 'status', header: 'Situação', width: 'minmax(150px, 1fr)', cell: (r) => <strong class={DOSE_TONES[r.status]}>{r.statusLabel}</strong> },
    {
      id: 'actions',
      header: '',
      width: '84px',
      cell: (r) => (
        <Show when={!s.readOnly}>
          <button
            type="button"
            class="icon-btn"
            aria-label={`Alterar ${r.name}`}
            onClick={() => {
              setEditError(undefined);
              setEdit({ key: String(r.identity), name: r.name, date: r.date, batch: r.batch, next: r.next });
            }}
          >
            <Icon name="edit" size={16} />
          </button>
          <button type="button" class="icon-btn" aria-label={`Excluir ${r.name}`} onClick={() => void s.onDeleteRow(String(r.identity))}>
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
            Incluir vacina
          </Button>
          <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
            Descartar
          </Button>
          <Button variant="primary" disabled={!s.dirty || s.saving} onClick={() => void s.onSave()}>
            {s.saving ? 'Salvando…' : 'Salvar carteira'}
          </Button>
        </Show>
      </div>
      <Show when={edit()}>
        {(e) => (
          <div class="card vaccine-edit">
            <div class="form-grid">
              <label class="field span-4">
                <span class="field-label">Vacina</span>
                <input class="input" list="vaccine-suggestions" value={e().name} onInput={(ev) => patch({ name: ev.currentTarget.value })} />
                <datalist id="vaccine-suggestions">
                  <For each={s.suggestions}>{(name) => <option value={name} />}</For>
                </datalist>
              </label>
              <DateField class="span-3" label="Aplicação" value={e().date} onChange={(d) => patch({ date: toIso(d) })} />
              <TextField class="span-2" label="Lote" value={e().batch} onInput={(batch) => patch({ batch })} />
              <DateField class="span-3" label="Próxima dose" value={e().next} onChange={(d) => patch({ next: toIso(d) })} />
            </div>
            <Show when={editError()}>
              <span class="field-error">{editError()}</span>
            </Show>
            <div class="form-actions">
              <Button size="sm" onClick={() => setEdit(undefined)}>
                Cancelar
              </Button>
              <Button size="sm" variant="primary" onClick={commit}>
                {e().key ? 'Aplicar' : 'Incluir'}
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
        ariaLabel="Vacinas"
        class="vaccines-grid"
        columns={columns}
        rows={s.rows}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty="Nenhuma vacina registrada."
      />
      <Show when={!s.readOnly}>
        <p class="field-description">Inclua com "Incluir vacina"; altere com o lápis. A carteira só é gravada em "Salvar carteira".</p>
      </Show>
    </div>
  );
}

/** Prontuário: nova anotação (texto rico + anexos) e a lista das anotações. */
export function PetNotesTabView(props: ViewProps<PetNotesTabScope>): Element {
  const s = props.scope;
  const [uploading, setUploading] = createSignal(0);
  const upload = (files: File[]) => {
    for (const file of files) {
      setUploading((n) => n + 1);
      s.uploadAttachment(file, file.name).finally(() => setUploading((n) => n - 1));
    }
  };
  return (
    <div class="stack">
      <Show when={s.canWrite}>
        <Fieldset legend="Nova anotação">
          <div class="stack">
            <RichEditor value={s.draft} onChange={s.onSyncDraft} placeholder="Queixa, exame clínico, conduta…" ariaLabel="Anotação" />
            <div class="notes-attach">
              <Dropzone
                text={uploading() ? 'Enviando…' : 'Solte aqui exames (PDF ou imagem), ou clique para escolher.'}
                accept="application/pdf,image/*"
                multiple
                maxBytes={10 * 1024 * 1024}
                onFiles={upload}
              />
              <ul class="attachments">
                <For each={s.draftAttachments} fallback={<li class="muted">Anexos desta anotação</li>}>
                  {(item) => (
                    <li>
                      <a href={item.url} target="_blank" rel="noopener">
                        {item.name}
                      </a>
                      <button type="button" class="icon-btn" aria-label={`Remover ${item.name}`} onClick={() => void s.onRemoveAttachment(item.id)}>
                        <Icon name="close" size={14} />
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </div>
            <Show when={s.saveError}>
              <p class="form-error" role="alert">
                {s.saveError}
              </p>
            </Show>
            <div class="form-actions">
              <Button disabled={s.saving || (!s.hasDraft && s.draftAttachments.length === 0)} onClick={() => void s.onDiscard()}>
                Descartar
              </Button>
              <Button variant="primary" disabled={s.saving || !s.hasDraft} onClick={() => void s.onSave()}>
                {s.saving ? 'Gravando…' : 'Gravar anotação'}
              </Button>
            </div>
          </div>
        </Fieldset>
      </Show>
      <div class="row">
        <h2 class="card-title">Anotações</h2>
        <span class="muted">{s.loading ? 'Carregando…' : s.countLabel}</span>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <For each={s.notes}>{(note) => <Slot scope={note} />}</For>
    </div>
  );
}

/** Uma anotação do prontuário (HTML gravado, só leitura). */
export function MedicalNoteView(props: ViewProps<MedicalNoteScope>): Element {
  const s = props.scope;
  return (
    <article class="card note">
      <header class="note-head">
        <strong>{s.whenLabel}</strong> · {s.vetName}
      </header>
      {/* HTML vindo da API do prontuário (o editor só produz marcação simples) */}
      <div class="rich-html" innerHTML={s.html} />
      <Show when={s.attachments.length}>
        <ul class="attachments">
          <For each={s.attachments}>
            {(item) => (
              <li>
                <a href={item.url} target="_blank" rel="noopener">
                  📎 {item.name}
                </a>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </article>
  );
}

/** Peso: gráfico, nova pesagem e a lista. */
export function PetWeightTabView(props: ViewProps<PetWeightTabScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => {
    const brand = cssVar('--brand-700') || '#13706a';
    return {
      grid: { left: 48, right: 24, top: 16, bottom: 32 },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `${String(v).replace('.', ',')} kg` },
      xAxis: { type: 'time', axisLabel: { formatter: '{dd}/{MM}' } },
      yAxis: { type: 'value', scale: true, axisLabel: { formatter: (v: number) => v.toLocaleString('pt-BR') } },
      series: [
        {
          type: 'line',
          name: 'Peso',
          smooth: true,
          symbolSize: 8,
          color: brand,
          areaStyle: { opacity: 0.12 },
          data: s.points.map((p) => [p.date, p.kg]),
        },
      ],
    };
  };
  const columns: GridColumn<WeightPoint>[] = [
    { id: 'date', header: 'Data', width: '120px', cell: (p) => p.dateLabel },
    { id: 'weight', header: 'Peso', align: 'right', width: '100px', cell: (p) => p.weightLabel },
    { id: 'delta', header: 'Variação', align: 'right', width: '100px', cell: (p) => p.deltaLabel },
    {
      id: 'remove',
      header: '',
      width: '48px',
      cell: (p) => (
        <Show when={!s.readOnly}>
          <button type="button" class="icon-btn" aria-label={`Excluir pesagem de ${p.dateLabel}`} onClick={() => void s.onRemove(p.date)}>
            <Icon name="trash" size={16} />
          </button>
        </Show>
      ),
    },
  ];
  return (
    <div class="stack">
      <div>
        Peso atual: <strong>{s.currentLabel}</strong>
      </div>
      <Show when={s.points.length > 0} fallback={<p class="muted">Sem pesagens ainda.</p>}>
        <Chart option={option()} height={240} ariaLabel="Evolução do peso" />
      </Show>
      <div class="weight-bottom">
        <Show when={!s.readOnly}>
          <form
            class="card stack weight-form"
            onSubmit={(event) => {
              event.preventDefault();
              void s.onAdd();
            }}
          >
            <h3 class="card-title">Nova pesagem</h3>
            <DateField label="Data" value={s.newDate} onChange={s.onSyncDate} error={s.dateError} />
            <TextField label="Peso (kg)" placeholder="ex.: 12,5" value={s.newKg} onInput={s.onSyncKg} error={s.kgError} />
            <Show when={s.error}>
              <span class="field-error">{s.error}</span>
            </Show>
            <Button type="submit" variant="primary" disabled={s.saving}>
              {s.saving ? 'Registrando…' : 'Registrar pesagem'}
            </Button>
          </form>
        </Show>
        <DataGrid ariaLabel="Pesagens" class="weight-grid" columns={columns} rows={[...s.points].reverse()} empty="Nenhuma pesagem." />
      </div>
    </div>
  );
}

/** Um nó da árvore genealógica e, à direita, os pais. */
function PedigreeNode(props: { item: PedigreeItem; onOpen: (id: number) => void }): Element {
  const item = () => props.item;
  return (
    <div class="ped-branch">
      <button type="button" class={['ped-node', `ped-${item().sex}`]} disabled={item().petId === undefined} onClick={() => item().petId !== undefined && props.onOpen(item().petId!)}>
        <Show when={item().photoUrl}>
          <img src={item().photoUrl} alt="" />
        </Show>
        <span class="ped-text">
          <span class="ped-role">{item().role}</span>
          <strong>{item().name}</strong>
          <span class="ped-detail">{item().detail}</span>
        </span>
      </button>
      <Show when={item().parents.length}>
        <div class="ped-parents">
          <For each={item().parents}>{(parent) => <PedigreeNode item={parent} onOpen={props.onOpen} />}</For>
        </div>
      </Show>
    </div>
  );
}

/** Genealogia: ascendentes em árvore (o pet à esquerda, os pais à direita) e os filhos. */
export function PetPedigreeTabView(props: ViewProps<PetPedigreeTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="row">
        <h2 class="card-title">Ascendentes</h2>
        <span class="muted">{s.loading ? 'Carregando…' : s.knownCount ? `${s.knownCount} conhecidos` : 'nenhum ascendente registrado'}</span>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <div class="card pedigree">
        <Show when={s.tree}>{(tree) => <PedigreeNode item={tree()} onOpen={(id) => void s.onOpenPet(id)} />}</Show>
      </div>
      <div class="row">
        <h2 class="card-title">Filhos</h2>
        <Show when={!s.offspring.length}>
          <span class="muted">nenhum registrado</span>
        </Show>
      </div>
      <div class="offspring">
        <For each={s.offspring}>
          {(child) => (
            <button type="button" class="ped-node" onClick={() => void s.onOpenPet(child.petId)}>
              <img src={child.photoUrl} alt="" />
              <span class="ped-text">
                <strong>{child.name}</strong>
                <span class="ped-detail">{child.detail}</span>
              </span>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}

/** Fotos: a principal, o envio e a galeria (escolher a principal, remover). */
export function PetPhotosTabView(props: ViewProps<PetPhotosTabScope>): Element {
  const s = props.scope;
  const [uploading, setUploading] = createSignal(0);
  const upload = (files: File[]) => {
    for (const file of files) {
      setUploading((n) => n + 1);
      s.uploadPhoto(file, file.name).finally(() => setUploading((n) => n - 1));
    }
  };
  return (
    <div class="pet-photos">
      <figure class="card pet-portrait">
        <img src={s.mainUrl} alt="Foto principal" />
        <figcaption class="muted">{s.mainPhotoId === undefined ? 'Retrato gerado (sem foto enviada)' : 'Foto principal'}</figcaption>
      </figure>
      <div class="stack">
        <div class="row">
          <h2 class="card-title">Fotos enviadas</h2>
          <span class="muted">{s.countLabel}</span>
        </div>
        <Show when={s.canUpload}>
          <Dropzone
            text={uploading() ? 'Enviando…' : 'Solte as fotos aqui, ou clique para escolher (até 5 MB cada).'}
            accept="image/*"
            multiple
            maxBytes={5 * 1024 * 1024}
            onFiles={upload}
            disabled={s.saving}
          />
        </Show>
        <Show when={s.error}>
          <p class="form-error">{s.error}</p>
        </Show>
        <div class="gallery">
          <For each={s.photos}>
            {(photo) => (
              <figure class={['gallery-item', photo.id === s.mainPhotoId && 'gallery-main']}>
                <img src={photo.url} alt="" loading="lazy" />
                <Show when={s.canUpload}>
                  <figcaption>
                    <Show when={photo.id !== s.mainPhotoId} fallback={<Badge tone="brand">Principal</Badge>}>
                      <Button size="sm" variant="ghost" icon="star" onClick={() => void s.onMain(photo.id)}>
                        Principal
                      </Button>
                    </Show>
                    <button type="button" class="icon-btn" aria-label="Remover foto" onClick={() => void s.onRemove(photo.id)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </figcaption>
                </Show>
              </figure>
            )}
          </For>
        </div>
      </div>
    </div>
  );
}

/** Registra as views da ficha do pet. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(PetRecordScope, PetRecordView);
  rv(PetSummaryTabScope, PetSummaryTabView);
  rv(PetDataTabScope, PetDataTabView);
  rv(PetVaccinesTabScope, PetVaccinesTabView);
  rv(PetNotesTabScope, PetNotesTabView);
  rv(MedicalNoteScope, MedicalNoteView);
  rv(PetWeightTabScope, PetWeightTabView);
  rv(PetPedigreeTabScope, PetPedigreeTabView);
  rv(PetPhotosTabScope, PetPhotosTabView);
}
