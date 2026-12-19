/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetNotesTabScope } from 'petshop-frontend-presentation/pet-record';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../../components/slot';
import { Button, Dropzone, Fieldset, Icon, RichEditor } from '../../../../components/ui';

/** Medical notes: new note (rich text + attachments) and the list of notes. */
export function PetNotesTabView(props: ViewProps<PetNotesTabScope>): Element {
  const s = props.scope;
  const [uploading, setUploading] = createSignal(0);
  const upload = (files: File[]) => {
    for (const file of files) {
      setUploading((n) => n + 1);
      // never rejects: a refused file shows in the scope
      void s.uploadAttachment(file, file.name).finally(() => setUploading((n) => n - 1));
    }
  };
  return (
    <div class="stack">
      <Show when={s.canWrite}>
        <Fieldset legend={t('pets.notes.newNote')}>
          <div class="stack">
            <RichEditor value={s.draft} onChange={s.onSyncDraft} placeholder={t('pets.notes.placeholder')} ariaLabel={t('pets.notes.aria')} />
            <div class="notes-attach">
              <Dropzone
                text={uploading() ? t('pets.sending') : t('pets.notes.drop')}
                accept="application/pdf,image/*"
                multiple
                maxBytes={10 * 1024 * 1024}
                onFiles={upload}
              />
              <ul class="attachments">
                <For each={s.draftAttachments} fallback={<li class="muted">{t('pets.notes.attachmentsEmpty')}</li>}>
                  {(item) => (
                    <li>
                      <a href={item.url} target="_blank" rel="noopener">
                        {item.name}
                      </a>
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label={t('pets.notes.removeAttachment', { name: item.name })}
                        onClick={() => void s.onRemoveAttachment(item.id)}
                      >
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
                {t('pets.discard')}
              </Button>
              <Button variant="primary" disabled={s.saving || !s.hasDraft} onClick={() => void s.onSave()}>
                {s.saving ? t('pets.notes.saving') : t('pets.notes.save')}
              </Button>
            </div>
          </div>
        </Fieldset>
      </Show>
      <div class="row">
        <h2 class="card-title">{t('pets.notes.title')}</h2>
        <span class="muted">{s.loading ? t('pets.loading') : s.countLabel}</span>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('pets.retry')}
          </Button>
        </p>
      </Show>
      <For each={s.notes}>{(note) => <Slot scope={note} />}</For>
    </div>
  );
}
