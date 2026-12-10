/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aba "Fotos" da ficha do pet: enviar fotos (`POST /pets/:id/fotos`) e escolher a principal, que é a
 * do cabeçalho, dos cartões e da agenda.
 */
import { t } from '../../../../i18n/i18n';
import { ChildPresenter, untracked } from 'wdc-cube';
import { ApiError } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import { PetImageGet } from 'petshop-api';
import { PetsApi, type PetRow } from '../../../concrete/restricted/pets/pets.api';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import { canUploadPhotos } from '../pet-record-access';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { PetPhotosTabScope } from './pet-photos-tab.scope';

/** Aba "Fotos". */
export class PetPhotosTabPresenter
  extends ChildPresenter<PetRecordPresenter, PetPhotosTabScope>
  implements PetRecordTabPresenter<PetPhotosTabScope>
{
  private pet: PetRow | undefined;
  private readonly uploaded: (row: PetRow) => Promise<void>;

  constructor(owner: PetRecordPresenter) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(owner, untracked(() => new PetPhotosTabScope()));
    const s = this.scope;
    s.onMain = this.action((id: number) => this.save({ mainPhotoId: id }));
    s.onRemove = this.action((id: number) => this.remove(id));
    // a foto aceita entra por uma ação: a resposta da rede não escreve solta (regra 19)
    this.uploaded = this.action((row: PetRow) => this.owner.petChanged(row));
    s.uploadPhoto = async (file, name) => {
      const pet = this.pet;
      if (!pet) throw new Error(t('pets.photos.notLoaded'));
      const result = await PetsApi.INSTANCE.uploadPhoto(pet.id, file, name);
      void this.uploaded(result.pet);
      return result;
    };
  }

  async applyParameters(_keys: PetRecordKeys, initialization: boolean): Promise<void> {
    if (initialization) this.scope.canUpload = canUploadPhotos(this.owner.app.session?.user.profile);
  }

  publishParameters(_keys: PetRecordKeys): void {
    // sem parâmetro próprio
  }

  showPet(pet: PetRow): void {
    this.pet = pet;
    const api = PetsApi.INSTANCE;
    this.scope.photos = pet.photoIds.map((id) => ({ id, url: api.fileUrl(`arquivos/${id}`) }));
    this.scope.mainPhotoId = pet.mainPhotoId ?? undefined;
    this.scope.portraitUrl = new PetImageGet().id(pet.id).url(apiSession());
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
      await this.owner.petChanged(await PetsApi.INSTANCE.update(pet.id, fields));
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 422 || caught.status === 400 || caught.status === 403)) s.error = caught.message;
      else throw caught;
    } finally {
      s.saving = false;
    }
  }
}
