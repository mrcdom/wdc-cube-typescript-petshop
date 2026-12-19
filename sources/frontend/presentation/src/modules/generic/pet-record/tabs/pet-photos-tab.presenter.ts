/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * "Photos" tab of the pet record: uploading photos (`POST /pets/:id/photos`) and choosing the main one, which is the
 * one of the header, the cards and the schedule.
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { ApiError } from '../../../../domain/index';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import { canUploadPhotos } from '../pet-record-access';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { PetPhotosTabScope } from './pet-photos-tab.scope';
import { apiSession, apiUrl } from '../../../../infra/index';
import { PetImageGet, PetPhotoCreate, type PetRow, PetUpdate } from 'petshop-shared-api';

/** "Photos" tab. */
export class PetPhotosTabPresenter extends ChildPresenter<PetRecordPresenter, PetPhotosTabScope> implements PetRecordTabPresenter<PetPhotosTabScope> {
  private pet: PetRow | undefined;

  constructor(owner: PetRecordPresenter) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PetPhotosTabScope()),
    );
    const s = this.scope;
    s.onMain = this.action((id: number) => this.save({ mainPhotoId: id }));
    s.onRemove = this.action((id: number) => this.remove(id));
    // the answer comes in as a turn (`deliver`): the network response does not write loose (rule 19), and a refused
    // file shows in `error` instead of escaping as a rejection nobody handles
    s.uploadPhoto = (file, name) => {
      const pet = this.pet;
      if (!pet) return this.deliver(Promise.resolve(), () => (s.error = t('pets.photos.notLoaded')));
      return this.deliver(
        new PetPhotoCreate({ id: pet.id, files: [{ content: file, name }] }).run(apiSession()),
        async (result) => {
          s.error = undefined;
          await this.owner.petChanged(result.pet);
        },
        (caught) => this.refused(caught),
      );
    };
  }

  async applyParameters(_keys: PetRecordKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.canUpload = canUploadPhotos(this.owner.app.session?.user.profile);
  }

  publishParameters(_keys: PetRecordKeys): void {
    // no parameter of its own
  }

  showPet(pet: PetRow): void {
    this.pet = pet;
    // the addresses the server signed (the client never builds a file's)
    this.scope.photos = pet.photos.map((photo) => ({ id: photo.id, url: apiUrl(photo.url) }));
    this.scope.mainPhotoId = pet.mainPhotoId ?? undefined;
    this.scope.portraitUrl = new PetImageGet({ id: pet.id }).url(apiSession());
  }

  /** A refused upload (the request's fault) shows in the tab; anything else is reported as any action's failure. */
  private refused(caught: unknown): void {
    if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) this.scope.error = caught.message;
    else throw caught;
  }

  private async remove(id: number): Promise<void> {
    const pet = this.pet;
    if (!pet) return;
    const photoIds = pet.photoIds.filter((photo) => photo !== id);
    await this.save({ photoIds, mainPhotoId: pet.mainPhotoId === id ? (photoIds[0] ?? null) : pet.mainPhotoId });
  }

  private async save(fields: { photoIds?: number[]; mainPhotoId?: number | null }): Promise<void> {
    const s = this.scope;
    const pet = this.pet;
    if (!pet || !s.canUpload || s.saving) return;
    if (fields.mainPhotoId !== undefined && fields.photoIds === undefined && fields.mainPhotoId === pet.mainPhotoId) return;
    s.saving = true;
    s.error = undefined;
    try {
      await this.owner.petChanged((await new PetUpdate({ id: pet.id, fields }).run(apiSession())).pet);
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 422 || caught.status === 400 || caught.status === 403)) s.error = caught.message;
      else throw caught;
    } finally {
      s.saving = false;
    }
  }
}
