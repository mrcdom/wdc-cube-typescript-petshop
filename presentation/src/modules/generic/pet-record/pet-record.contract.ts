/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Contrato do genérico pet-record (a ficha do pet), montado em mais de um ponto do cubo: em
 * `/loja/pets/ficha` e em `/loja/tutores/ficha/pet`. Exclusivos entre si (nenhum é ancestral do
 * outro), então os dois publicam os mesmos nomes sem criar dois donos (padrão do genérico).
 */
import type { FlipIntent, ScopeSlot } from 'wdc-cube';
import type { PetRow } from '../../concrete/restricted/pets/pets.api';
import type { RootPresenter } from '../../root.presenter';

/** Abas da ficha do pet, na ordem da barra (a primeira é a padrão). */
export const PET_RECORD_TABS = ['resumo', 'dados', 'vacinas', 'prontuario', 'peso', 'genealogia', 'fotos'] as const;

/** Aba da ficha do pet. */
export type PetRecordTab = (typeof PET_RECORD_TABS)[number];

/** Quem hospeda a ficha e quer saber quando um pet é salvo (a ficha do tutor, para recarregar os pets). */
export interface PetRecordHost {
  /** Um pet foi salvo (cadastro ou alteração), de dentro de uma ação da ficha: recarregar direto. */
  petSaved(pet: PetRow): Promise<void>;
}

/** O que cada montagem dá ao genérico: as keys dela provam o contrato com `implements`. */
export interface PetRecordKeys {
  /** O pet; sem ele, a ficha é o cadastro de um pet novo. */
  petId: number | undefined;
  /** A aba da ficha (escolha fechada; a padrão fica fora do endereço). */
  recordTab: PetRecordTab;
  /** A linha do pet já em mãos (atributo: quem abriu a ficha a passa, e a ficha não espera a rede). */
  pet: PetRow | undefined;
  /** Onde a ficha se desenha. */
  readonly parentSlot: ScopeSlot;
}

/** Descritor de uma montagem: devolvido por um GETTER abstrato (existe antes do construtor da base). */
export interface PetRecordMount {
  /** De onde se chegou ("Pets", "Ficha do tutor"), para leitura. */
  readonly origin: string;
  /** As keys da montagem sobre a intenção. */
  keys(app: RootPresenter, intent: FlipIntent): PetRecordKeys;
  /** Volta ao dono da montagem. */
  back(app: RootPresenter): Promise<void>;
  /** O tutor fixo do cadastro de um pet novo (a ficha do tutor), ou `undefined` (escolhe-se no cadastro). */
  customerOf(app: RootPresenter, intent: FlipIntent): number | undefined;
  /** Quem quer saber dos pets salvos, se houver. */
  hostOf(app: RootPresenter, intent: FlipIntent): PetRecordHost | undefined;
  /** Leva à ficha do tutor do pet (ou `undefined`, se a montagem já está nela). */
  readonly openCustomer: ((app: RootPresenter, customerId: number) => Promise<void>) | undefined;
}
