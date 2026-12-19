/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Photos" tab of the pet record: the uploaded photos, the main one and uploading new ones.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';

/** An uploaded photo. */
export interface PhotoItem {
  id: number;
  /** Absolute address. */
  url: string;
}

/** "Photos" tab. */
@Observable
export class PetPhotosTabScope extends Scope {
  @observe() photos: PhotoItem[] = [];
  @observe() mainPhotoId?: number;
  /** The generated portrait (with no uploaded photo). */
  @observe() portraitUrl = '';
  @observe() canUpload = false;
  @observe() saving = false;
  /** Failure (kept, rule 18). */
  @observe({ kept: true }) error?: string;

  /** Chooses the main photo. */
  onMain = Scope.ASYNC_ACTION_NUMBER;
  /** Removes a photo. */
  onRemove = Scope.ASYNC_ACTION_NUMBER;

  /**
   * Uploads a photo (a service for the file zone): resolves once the answer is applied, never rejects. The accepted
   * photo enters the list (and becomes the main one, if there was none); a refused one shows in `error`.
   */
  uploadPhoto: (file: Blob, name: string) => Promise<void> = async () => undefined;

  /** Address of the main photo (or of the portrait). */
  get mainUrl(): string {
    return this.photos.find((photo) => photo.id === this.mainPhotoId)?.url ?? this.portraitUrl;
  }

  /** "3 fotos". */
  get countLabel(): string {
    return t('pets.photos.count', { count: this.photos.length });
  }
}
