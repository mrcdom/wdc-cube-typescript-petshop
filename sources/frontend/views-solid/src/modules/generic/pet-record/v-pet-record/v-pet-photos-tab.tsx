/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetPhotosTabScope } from 'petshop-frontend-presentation/pet-record';
import { t } from 'petshop-frontend-presentation/i18n';
import { Badge, Button, Dropzone, Icon } from '../../../../components/ui';

/** Photos: the main one, the upload and the gallery (pick the main one, remove). */
export function PetPhotosTabView(props: ViewProps<PetPhotosTabScope>): Element {
  const s = props.scope;
  const [uploading, setUploading] = createSignal(0);
  const upload = (files: File[]) => {
    for (const file of files) {
      setUploading((n) => n + 1);
      // never rejects: a refused file shows in the scope
      void s.uploadPhoto(file, file.name).finally(() => setUploading((n) => n - 1));
    }
  };
  return (
    <div class="pet-photos">
      <figure class="card pet-portrait">
        <img src={s.mainUrl} alt={t('pets.photos.main')} />
        <figcaption class="muted">{s.mainPhotoId === undefined ? t('pets.photos.generated') : t('pets.photos.main')}</figcaption>
      </figure>
      <div class="stack">
        <div class="row">
          <h2 class="card-title">{t('pets.photos.sent')}</h2>
          <span class="muted">{s.countLabel}</span>
        </div>
        <Show when={s.canUpload}>
          <Dropzone
            text={uploading() ? t('pets.sending') : t('pets.photos.drop')}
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
                    <Show when={photo.id !== s.mainPhotoId} fallback={<Badge tone="brand">{t('pets.photos.principal')}</Badge>}>
                      <Button size="sm" variant="ghost" icon="star" onClick={() => void s.onMain(photo.id)}>
                        {t('pets.photos.principal')}
                      </Button>
                    </Show>
                    <button type="button" class="icon-btn" aria-label={t('pets.photos.remove')} onClick={() => void s.onRemove(photo.id)}>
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
