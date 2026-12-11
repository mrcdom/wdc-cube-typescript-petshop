/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Quem faz o quê na ficha do pet (a API confere de novo; aqui é para não oferecer o que vai falhar).
 */
import type { Profile } from '../../../domain/index';

/** Altera o cadastro, as vacinas e o peso. */
export const canEditPet = (profile: Profile | undefined): boolean => profile === 'manager' || profile === 'receptionist' || profile === 'veterinarian';

/** Escreve no prontuário. */
export const canWriteNotes = (profile: Profile | undefined): boolean => profile === 'manager' || profile === 'veterinarian';

/** Envia fotos e escolhe a principal. */
export const canUploadPhotos = (profile: Profile | undefined): boolean => profile !== undefined && profile !== 'cashier';
