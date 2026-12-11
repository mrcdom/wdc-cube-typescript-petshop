/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `pets` table and its child tables `pet_weights` and `pet_photos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `pets` table (sequence, table, indexes). */
export const pets: readonly string[] = [
  ...seq('pets'),
  `CREATE TABLE pets (
    ${idColumn('pets')},
    customer_id bigint NOT NULL REFERENCES customers (id),
    name text ${C} NOT NULL,
    species_id text ${C} NOT NULL REFERENCES species (id),
    breed_id bigint REFERENCES breeds (id),
    size text ${C} NOT NULL,
    sex text ${C} NOT NULL,
    coat text ${C} NOT NULL,
    coat_pt text ${C},
    coat_it text ${C},
    birth date,
    neutered boolean NOT NULL,
    main_photo_id bigint,
    father_id bigint REFERENCES pets (id),
    mother_id bigint REFERENCES pets (id),
    allergies text ${C} NOT NULL,
    allergies_pt text ${C},
    allergies_it text ${C}
  )`,
  `CREATE INDEX pets_customer ON pets (customer_id)`,
  `CREATE INDEX pets_species ON pets (species_id)`,
  `CREATE INDEX pets_breed ON pets (breed_id)`,
  `CREATE INDEX pets_father ON pets (father_id)`,
  `CREATE INDEX pets_mother ON pets (mother_id)`,
  `CREATE TABLE pet_weights (
    pet_id bigint NOT NULL REFERENCES pets (id),
    pos integer NOT NULL,
    date date NOT NULL,
    grams integer NOT NULL,
    PRIMARY KEY (pet_id, pos)
  )`,
  `CREATE TABLE pet_photos (
    pet_id bigint NOT NULL REFERENCES pets (id),
    pos integer NOT NULL,
    file_id bigint NOT NULL,
    PRIMARY KEY (pet_id, pos)
  )`,
];
