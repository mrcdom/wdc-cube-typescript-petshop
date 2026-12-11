/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Who does what in the pet record (the API checks again; here it is so as not to offer what will fail).
 */
import type { Profile } from '../../../domain/index';

/** Changes the registration, the vaccines and the weight. */
export const canEditPet = (profile: Profile | undefined): boolean => profile === 'manager' || profile === 'receptionist' || profile === 'veterinarian';

/** Writes in the medical notes. */
export const canWriteNotes = (profile: Profile | undefined): boolean => profile === 'manager' || profile === 'veterinarian';

/** Uploads photos and chooses the main one. */
export const canUploadPhotos = (profile: Profile | undefined): boolean => profile !== undefined && profile !== 'cashier';
