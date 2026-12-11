/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `pets`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `pets` (sequência, tabela, índices). */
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
    weights jsonb NOT NULL,
    photo_ids jsonb NOT NULL,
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
];
