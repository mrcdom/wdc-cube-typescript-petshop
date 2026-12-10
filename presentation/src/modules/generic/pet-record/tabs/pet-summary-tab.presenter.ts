/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aba "Resumo" da ficha do pet: os dados para ler de relance e a próxima vacina.
 */
import { ChildPresenter, untracked } from 'wdc-cube';
import { formatDate, type Vaccine } from '../../../../domain/index';
import { ageLabel, SEX_LABELS, SIZE_LABELS, speciesLabel, todayIso, weightLabel } from '../../../concrete/restricted/pets/pet-vocabulary';
import { PetsApi, type PetRow } from '../../../concrete/restricted/pets/pets.api';
import type { PetRecordKeys } from '../pet-record.contract';
import type { PetRecordPresenter } from '../pet-record.presenter';
import type { PetRecordTabPresenter } from '../pet-record-tab';
import { PetSummaryTabScope } from './pet-summary-tab.scope';

/** A próxima dose: a mais próxima ainda por dar (vencida ou não). */
export function nextDose(vaccines: readonly Vaccine[]): Vaccine | undefined {
  // a dose de cada vacina que vale é a da aplicação mais recente
  const latest = new Map<string, Vaccine>();
  for (const v of vaccines) if (!latest.has(v.name) || latest.get(v.name)!.date < v.date) latest.set(v.name, v);
  return [...latest.values()].filter((v) => v.next).sort((a, b) => a.next!.localeCompare(b.next!))[0];
}

/** Aba "Resumo". */
export class PetSummaryTabPresenter
  extends ChildPresenter<PetRecordPresenter, PetSummaryTabScope>
  implements PetRecordTabPresenter<PetSummaryTabScope>
{
  private pending = 0;
  private loadedFor: number | undefined;

  constructor(owner: PetRecordPresenter) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(owner, untracked(() => new PetSummaryTabScope()));
  }

  async applyParameters(keys: PetRecordKeys, _initialization: boolean): Promise<void> {
    const petId = keys.petId;
    if (petId === undefined || petId === this.loadedFor) return;
    this.afterCommit(() => {
      this.loadedFor = petId;
      const token = ++this.pending;
      return this.deliver(
        PetsApi.INSTANCE.vaccines(petId),
        (list) => this.showVaccines(token, list),
        () => {
          // a falha não é "sem vacinas": diz que não deu para consultar (voltar à aba tenta de novo)
          if (token !== this.pending) return;
          this.loadedFor = undefined;
          this.scope.nextVaccineLabel = 'não foi possível consultar as vacinas';
          this.scope.vaccineOverdue = false;
        },
      );
    });
  }

  publishParameters(_keys: PetRecordKeys): void {
    // sem parâmetro próprio
  }

  showPet(pet: PetRow): void {
    const s = this.scope;
    const birth = pet.birth ? `${formatDate(pet.birth)} (${ageLabel(pet.birth)})` : 'desconhecido';
    const last = pet.weights.at(-1);
    s.name = pet.name;
    s.photoUrl = PetsApi.INSTANCE.fileUrl(pet.photoUrl);
    s.allergies = pet.allergies;
    s.weightLabel = last ? `${weightLabel(last.grams)} em ${formatDate(last.date)}` : 'sem pesagem';
    s.items = [
      { label: 'Espécie', value: pet.speciesName || speciesLabel(pet.speciesId) },
      { label: 'Raça', value: pet.breedName || 'Sem raça definida' },
      { label: 'Porte', value: SIZE_LABELS[pet.size] },
      { label: 'Sexo', value: `${SEX_LABELS[pet.sex]}${pet.neutered ? ' (castrado)' : ''}` },
      { label: 'Nascimento', value: birth },
      { label: 'Pelagem', value: pet.coat || '—' },
      { label: 'Peso', value: s.weightLabel },
      { label: 'Tutor', value: pet.customerName },
      { label: 'Alergias', value: pet.allergies || 'nenhuma informada' },
    ];
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  /** A carteira foi salva na aba "Vacinas" (de dentro da ação dela): a próxima dose segue, sem nova carga. */
  vaccinesChanged(petId: number, list: Vaccine[]): void {
    this.loadedFor = petId;
    this.showVaccines(++this.pending, list);
  }

  private showVaccines(token: number, list: Vaccine[]): void {
    if (token !== this.pending) return;
    const next = nextDose(list);
    this.scope.nextVaccineLabel = next ? `${next.name} em ${formatDate(next.next)}` : list.length ? 'nenhuma dose pendente' : 'sem vacinas registradas';
    this.scope.vaccineOverdue = !!next && next.next! < todayIso();
  }
}
