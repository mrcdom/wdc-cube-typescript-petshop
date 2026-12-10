/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Fotos" da ficha do pet: as fotos enviadas, a principal e o envio de novas.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Uma foto enviada. */
export interface PhotoItem {
  id: number;
  /** Endereço absoluto. */
  url: string;
}

/** Aba "Fotos". */
@Observable
export class PetPhotosTabScope extends Scope {
  @observe() photos: PhotoItem[] = [];
  @observe() mainPhotoId?: number;
  /** O retrato gerado (sem foto enviada). */
  @observe() portraitUrl = '';
  @observe() canUpload = false;
  @observe() saving = false;
  /** Falha (mantida, regra 18). */
  @observe({ kept: true }) error?: string;

  /** Escolhe a foto principal. */
  onMain = Scope.ASYNC_ACTION_NUMBER;
  /** Tira uma foto. */
  onRemove = Scope.ASYNC_ACTION_NUMBER;

  /**
   * Envia uma foto (serviço para a zona de arquivos): devolve o que o servidor respondeu, ou falha; a
   * foto aceita entra na lista (e vira a principal, se não havia).
   */
  uploadPhoto: (file: Blob, name: string) => Promise<unknown> = async () => undefined;

  /** Endereço da foto principal (ou do retrato). */
  get mainUrl(): string {
    return this.photos.find((photo) => photo.id === this.mainPhotoId)?.url ?? this.portraitUrl;
  }

  /** "3 fotos". */
  get countLabel(): string {
    return this.photos.length === 0 ? 'Nenhuma foto enviada' : this.photos.length === 1 ? '1 foto' : `${this.photos.length} fotos`;
  }
}
