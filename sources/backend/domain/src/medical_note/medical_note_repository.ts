/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { MedicalNote } from './medical_note';
import { MedicalNoteCriteria } from './medical_note_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The MedicalNote repository: the framework's `Repository` over the `MedicalNote` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - `delete` requires a criterion.
 */
export interface MedicalNoteRepository extends Repository<MedicalNote, MedicalNoteCriteria, number> {}

/** The defaults of `MedicalNoteRepository` (the Java interface's default methods): the implementations delegate to them. */
export const MedicalNoteRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): MedicalNote {
    return { id: PV.i64, pet: { id: PV.i64 }, date: PV.str, vet: { id: PV.i64 }, html: PV.str, attachmentIds: [] };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: MedicalNoteRepository, id: number | null | undefined, projection?: MedicalNote | null): Promise<MedicalNote | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new MedicalNoteCriteria().noteId().eq(id), projection);
  },
} as const;
