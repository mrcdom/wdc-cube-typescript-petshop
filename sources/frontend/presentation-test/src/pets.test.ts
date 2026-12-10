/*
 * Pets e a ficha do pet (lote A): lista em cartões/grade, o genérico pet-record nas duas montagens
 * (`/loja/pets/ficha` e `/loja/tutores/ficha/pet`) e o fluxo "cadastrar pet".
 */
import { CustomerPetQuery, PetGet, PetQuery, VaccineQuery } from 'petshop-shared-api';
import { CustomerDetailScope, CustomerPetsTabScope } from 'petshop-frontend-presentation/customers';
import { apiSession } from 'petshop-frontend-presentation/infra';
import { PetListScope } from 'petshop-frontend-presentation/pets';
import {
  PetDataTabScope,
  PetNotesTabScope,
  PetPedigreeTabScope,
  PetPhotosTabScope,
  PetRecordScope,
  PetSummaryTabScope,
  PetVaccinesTabScope,
  PetWeightTabScope,
} from 'petshop-frontend-presentation/pet-record';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drain, settleUntil, startWithApi, useInProcessApi, type InProcessApi } from './customers-pets.fixture';
import { holdAction, screenOf, type Harness } from './harness';

let server: InProcessApi;

beforeAll(() => {
  server = useInProcessApi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const listOf = (h: Harness) => screenOf(h) as PetListScope;
const recordOf = (h: Harness) => screenOf(h) as PetRecordScope;

describe('lista de pets', () => {
  it('partida a frio com filtros; espécie e porte fora da lista saem do endereço', async () => {
    let h = await startWithApi('/loja/pets/lista?peb=gato&pec=P&pee=grade', server);
    const list = listOf(h);
    expect(h.history.token).toBe('/loja/pets/lista?peb=gato&pec=P&pee=grade');
    expect(list.view).toBe('grade');
    expect(list.error).toBeUndefined();
    expect(list.pets.length).toBeGreaterThan(0);
    expect(list.pets.every((pet) => pet.speciesId === 'gato' && pet.size === 'P')).toBe(true);
    expect(list.pets[0]!.photoUrl).toMatch(/^http:\/\/petshop\.test\/api\/(img\/pet\/\d+\.svg|arquivos\/\d+)$/);
    h.release();

    h = await startWithApi('/loja/pets/lista?peb=dragao&pec=XL&pee=lista', server);
    expect(h.history.token).toBe('/loja/pets/lista');
    expect(listOf(h).pets).toHaveLength(25);
    h.release();
  });

  it('trocar a visão não recarrega; espécie, porte e página vão ao endereço', async () => {
    const h = await startWithApi('/loja/pets/lista', server);
    const list = listOf(h);
    const cards = list.pets;
    const loads = server.count('GET /pets?');
    await list.onView('grade');
    await h.settle();
    expect(h.history.token).toBe('/loja/pets/lista?pee=grade');
    expect(server.count('GET /pets?')).toBe(loads);
    expect(list.pets).toBe(cards);
    await list.onSpecies('cao');
    await drain(h);
    await list.onSize('G');
    await drain(h);
    await list.onPage(3);
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/lista?peb=cao&pec=G&ped=3&pee=grade');
    expect(list.pets.every((pet) => pet.speciesId === 'cao' && pet.size === 'G')).toBe(true);
    // filtro novo volta à página 1
    await list.onSize('M');
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/lista?peb=cao&pec=M&pee=grade');
    h.release();
  });

  it('regra 6: a página pedida por último é a que fica', async () => {
    const h = await startWithApi('/loja/pets/lista', server);
    const list = listOf(h);
    const hold = holdAction(PetQuery);
    const a = list.onPage(2);
    await h.settle();
    hold.calls[0]!.release();
    await a;
    const b = list.onPage(5);
    await h.settle();
    hold.calls[1]!.release();
    await b;
    hold.restore();
    await drain(h);
    expect(list.page).toBe(5);
    expect(h.history.token).toBe('/loja/pets/lista?ped=5');
    h.release();
  });

  it('abrir um cartão leva à ficha (montagem de pets) com o cabeçalho na hora; voltar devolve a lista', async () => {
    const h = await startWithApi('/loja/pets/lista?pea=rex', server);
    const card = listOf(h).pets[0]!;
    await card.onOpen();
    await h.settle();
    const id = card.identity as number;
    expect(h.history.token).toBe(`/loja/pets/ficha?pea=rex&pfa=${id}`);
    const record = recordOf(h);
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.name).toBe(card.name);
    expect(record.origin).toBe('Pets');
    expect(record.canOpenCustomer).toBe(true);
    await drain(h);
    expect(record.tabBody).toBeInstanceOf(PetSummaryTabScope);
    expect((record.tabBody as PetSummaryTabScope).items.find((item) => item.label === 'Tutor')!.value).toBe(card.customerName);
    await record.onBack();
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/lista?pea=rex');
    h.release();
  });
});

describe('ficha do pet (genérico)', () => {
  it.each([
    ['/loja/pets/ficha?pfa=12&pfb=vacinas', 'Pets'],
    ['/loja/tutores/ficha/pet?cfa=CUSTOMER&cpa=12&cpb=vacinas', 'Ficha do tutor'],
  ])('a mesma ficha nas duas montagens: %s', async (address, origin) => {
    const getPet = async () => (await new PetGet().id(12).run(apiSession())).pet;
    const pet = await getPet().catch(async () => {
      await server.signIn();
      return getPet();
    });
    const location = address.replace('CUSTOMER', String(pet.customerId));
    const h = await startWithApi(location, server);
    expect(h.history.token).toBe(location);
    const host = screenOf(h);
    const record = (host instanceof CustomerDetailScope ? host.child : host) as PetRecordScope;
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.origin).toBe(origin);
    expect(record.name).toBe(pet.name);
    expect(record.recordTab).toBe('vacinas');
    const vaccines = record.tabBody as PetVaccinesTabScope;
    expect(vaccines).toBeInstanceOf(PetVaccinesTabScope);
    expect(vaccines.loading).toBe(false);
    await record.onSelectTab('genealogia');
    await drain(h);
    expect(h.history.token).toBe(location.replace('=vacinas', '=genealogia'));
    expect((record.tabBody as PetPedigreeTabScope).tree?.petId).toBe(12);
    h.release();
  });

  it('aba fora da lista vira a padrão; todas as abas abrem', async () => {
    const h = await startWithApi('/loja/pets/ficha?pfa=12&pfb=raiox', server);
    expect(h.history.token).toBe('/loja/pets/ficha?pfa=12');
    const record = recordOf(h);
    const kinds = {
      dados: PetDataTabScope,
      vacinas: PetVaccinesTabScope,
      prontuario: PetNotesTabScope,
      peso: PetWeightTabScope,
      genealogia: PetPedigreeTabScope,
      fotos: PetPhotosTabScope,
      resumo: PetSummaryTabScope,
    } as const;
    for (const [tab, Kind] of Object.entries(kinds)) {
      await record.onSelectTab(tab as keyof typeof kinds);
      await drain(h);
      expect(record.tabBody).toBeInstanceOf(Kind);
    }
    expect(h.history.token).toBe('/loja/pets/ficha?pfa=12');
    h.release();
  });

  it('vacinas: incluir, alterar e excluir é rascunho até salvar; salvar grava a lista', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/pets/ficha?pfa=20&pfb=vacinas', server);
    const tab = recordOf(h).tabBody as PetVaccinesTabScope;
    const before = tab.rows.length;
    expect(tab.check({ name: 'V10', date: new Date(2026, 5, 1), next: new Date(2026, 4, 1) })).toBe('A próxima dose não pode ser antes da aplicação.');
    await tab.onCommitRow({ key: 'nova', name: 'Antirrábica', date: new Date(2026, 10, 20, 12), batch: 'L-77', next: new Date(2027, 10, 20, 12) });
    await h.settle();
    expect(tab.dirty).toBe(true);
    expect(tab.rows).toHaveLength(before + 1);
    expect(tab.rows[0]!.date).toBe('2026-11-20');
    expect(tab.rows[0]!.status).toBe('em_dia');
    if (before > 0) {
      const last = tab.rows.at(-1)!;
      await tab.onDeleteRow(String(last.identity));
      await h.settle();
      expect(tab.rows).toHaveLength(before);
    }
    await tab.onSave();
    await drain(h);
    expect(tab.dirty).toBe(false);
    const stored = (await new VaccineQuery().id(20).run(apiSession())).vaccines;
    expect(stored.some((v) => v.name === 'Antirrábica' && v.batch === 'L-77' && v.next === '2027-11-20')).toBe(true);
    expect(stored).toHaveLength(before === 0 ? 1 : before);
    h.release();
  });

  it('vacinas salvas: o resumo já aberto mostra a próxima dose nova (sem ficar com a de antes)', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/pets/ficha?pfa=21', server);
    const record = recordOf(h);
    const summary = record.tabBody as PetSummaryTabScope;
    expect(summary).toBeInstanceOf(PetSummaryTabScope);
    await record.onSelectTab('vacinas');
    await drain(h);
    const tab = record.tabBody as PetVaccinesTabScope;
    // uma dose recente com reforço daqui a pouco: passa a ser a próxima
    await tab.onCommitRow({ key: 'nova', name: 'Reforço Teste', date: new Date(2026, 11, 1, 12), batch: 'T-1', next: new Date(2026, 11, 10, 12) });
    await tab.onSave();
    await drain(h);
    await record.onSelectTab('resumo');
    await drain(h);
    expect(record.tabBody).toBe(summary);
    expect(summary.nextVaccineLabel).toBe('Reforço Teste em 10/12/2026');
    h.release();
  });

  it('peso: a pesagem nova entra na curva e no cabeçalho do resumo', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/pets/ficha?pfa=30&pfb=peso', server);
    const record = recordOf(h);
    const tab = record.tabBody as PetWeightTabScope;
    const count = tab.points.length;
    tab.onSyncDate(new Date(2026, 11, 3, 12));
    tab.onSyncKg('abc');
    expect(tab.kgError).toBe('Peso em quilos, entre 0 e 200 (ex.: 12,5).');
    tab.onSyncKg('12,5');
    await tab.onAdd();
    await drain(h);
    expect(tab.points.some((p) => p.date === '2026-12-03' && p.grams === 12500)).toBe(true);
    expect(tab.points.filter((p) => p.date === '2026-12-03')).toHaveLength(1); // uma por dia
    expect(tab.points.length).toBeGreaterThanOrEqual(count);
    expect(tab.newKg).toBe('');
    await record.onSelectTab('resumo');
    await drain(h);
    expect((record.tabBody as PetSummaryTabScope).weightLabel).toBe('12,5 kg em 03/12/2026');
    h.release();
  });

  it('genealogia: abrir um parente troca o pet no mesmo place (sem flip), e o endereço segue', async () => {
    // um pet com pai conhecido
    const page = (await new PetQuery().species('cao').page(0).size(100).sort([{ field: 'name', desc: false }]).run(apiSession())).page;
    const child = page.items.find((pet) => pet.fatherId !== null)!;
    expect(child).toBeDefined();
    const h = await startWithApi(`/loja/pets/ficha?pfa=${child.id}&pfb=genealogia`, server);
    const record = recordOf(h);
    const tab = record.tabBody as PetPedigreeTabScope;
    const father = tab.tree!.parents[0]!;
    expect(father.role).toBe('Pai');
    expect(father.petId).toBe(child.fatherId);
    await tab.onOpenPet(father.petId!);
    await drain(h);
    expect(recordOf(h)).toBe(record);
    expect(record.petId).toBe(child.fatherId);
    expect(record.recordTab).toBe('resumo');
    expect(h.history.token).toBe(`/loja/pets/ficha?pfa=${child.fatherId}`);
    h.history.navigate(h.history.tokens.at(-2)!); // voltar
    await drain(h);
    expect(record.petId).toBe(child.id);
    h.release();
  });

  it('resumo: falha ao consultar as vacinas não se passa por "sem vacinas registradas"', async () => {
    vi.spyOn(VaccineQuery.prototype, 'run').mockRejectedValue(new Error('rede fora'));
    const h = await startWithApi('/loja/pets/ficha?pfa=12', server);
    const summary = recordOf(h).tabBody as PetSummaryTabScope;
    expect(summary.nextVaccineLabel).toBe('não foi possível consultar as vacinas');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });

  it('genealogia aberta: o pet renomeado na aba Dados aparece com o nome novo na raiz da árvore', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/pets/ficha?pfa=12&pfb=genealogia', server);
    const record = recordOf(h);
    const pedigree = record.tabBody as PetPedigreeTabScope;
    expect(pedigree.tree!.name).toBe(record.name);
    await record.onSelectTab('dados');
    await drain(h);
    const data = record.tabBody as PetDataTabScope;
    data.onSyncName('Nome Novo');
    await data.onSave();
    await drain(h);
    await record.onSelectTab('genealogia');
    await drain(h);
    expect(record.tabBody).toBe(pedigree);
    expect(pedigree.tree!.name).toBe('Nome Novo');
    h.release();
  });

  it('perfil banho e tosa: dados e vacinas só para ler; prontuário sem escrita', async () => {
    const h = await startWithApi('/loja/pets/ficha?pfa=12&pfb=dados', server, 'davi');
    const record = recordOf(h);
    expect((record.tabBody as PetDataTabScope).readOnly).toBe(true);
    await record.onSelectTab('prontuario');
    await drain(h);
    expect((record.tabBody as PetNotesTabScope).canWrite).toBe(false);
    h.release();
  });
});

describe('cadastrar pet', () => {
  it('da ficha do tutor: novo pet com o tutor da ficha; salvar avisa a ficha (regra 17) e segue para as fotos', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/tutores/ficha?cfa=7&cfb=pets', server);
    const detail = screenOf(h) as CustomerDetailScope;
    const petsTab = detail.tabBody as CustomerPetsTabScope;
    const count = petsTab.pets.length;
    const petCount = detail.petCount;
    const cards = [...petsTab.pets];
    await petsTab.onNew();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/ficha/pet?cfa=7&cfb=pets');
    const record = detail.child as PetRecordScope;
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.isNew).toBe(true);
    expect(record.tabs.map((tab) => tab.code)).toEqual(['dados']);
    const data = record.tabBody as PetDataTabScope;
    expect(data.customerId).toBe(7);
    expect(data.customerPicker).toBeUndefined();
    await settleUntil(h, () => data.customerLabel !== '' && data.breeds.length > 0);
    data.onSyncName('Paçoca');
    data.onSyncSpecies(0); // cão
    data.onSyncBreed(1);
    data.onSyncSize(2); // G
    data.onSyncSex('F');
    data.onSyncBirth(new Date(2024, 2, 10, 12));
    data.onSyncNeutered(true);
    data.onSyncAllergies('frango');
    await data.onSave();
    await drain(h);
    const id = record.petId!;
    expect(id).toBeGreaterThan(0);
    expect(h.history.token).toBe(`/loja/tutores/ficha/pet?cfa=7&cfb=pets&cpa=${id}&cpb=fotos`);
    expect(record.recordTab).toBe('fotos');
    expect(record.tabBody).toBeInstanceOf(PetPhotosTabScope);
    expect(record.name).toBe('Paçoca');
    // a ficha do tutor foi avisada: o cartão novo, a contagem; os cartões que ficaram são os mesmos objetos
    expect(petsTab.pets).toHaveLength(count + 1);
    expect(detail.petCount).toBe(petCount + 1);
    for (const card of cards) expect(petsTab.pets).toContain(card);
    const stored = (await new PetGet().id(id).run(apiSession())).pet;
    expect(stored).toMatchObject({ customerId: 7, name: 'Paçoca', speciesId: 'cao', size: 'G', sex: 'F', birth: '2024-03-10', neutered: true, allergies: 'frango' });

    // fotos: envio pela zona de arquivos; a primeira vira a principal
    const photos = record.tabBody as PetPhotosTabScope;
    const png = new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' });
    await photos.uploadPhoto(png, 'pacoca.png');
    await drain(h);
    expect(photos.photos).toHaveLength(1);
    expect(photos.mainPhotoId).toBe(photos.photos[0]!.id);
    expect(record.photoUrl).toBe(photos.photos[0]!.url);

    // voltar à ficha do tutor: sem recarregar os pets (já avisada)
    const loads = server.count('GET /tutores/7/pets');
    await record.onBack();
    await drain(h);
    expect(h.history.token).toBe('/loja/tutores/ficha?cfa=7&cfb=pets');
    expect(detail.child).toBeUndefined();
    expect(server.count('GET /tutores/7/pets')).toBe(loads);
    h.release();
  });

  it('da lista de pets: o tutor é escolhido no seletor sob demanda', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/loja/pets/lista?peb=gato', server);
    await listOf(h).onNew();
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/ficha?peb=gato');
    const data = recordOf(h).tabBody as PetDataTabScope;
    const picker = data.customerPicker!;
    expect(picker).toBeDefined();
    expect(await picker.find('a')).toEqual([]); // menos de 2 letras: não consulta
    const options = await picker.find('silva');
    expect(options.length).toBeGreaterThan(0);
    await picker.onPick(options[0]!.id);
    await h.settle();
    expect(picker.selectedLabel).toBe(options[0]!.label);
    expect(data.customerId).toBe(options[0]!.id);
    // limpar a combo tira o tutor do estado do dono (o onClear é obrigatório no seletor)
    await picker.onClear();
    await h.settle();
    expect(data.customerId).toBeUndefined();
    expect(picker.selectedLabel).toBe('');
    await picker.onPick(options[0]!.id);
    await h.settle();
    expect(data.customerId).toBe(options[0]!.id);
    data.onSyncName('Mingau');
    data.onSyncSpecies(1); // gato
    await data.onSave();
    await drain(h);
    expect(h.history.token).toMatch(/^\/loja\/pets\/ficha\?peb=gato&pfa=\d+&pfb=fotos$/);
    expect((await new CustomerPetQuery().id(options[0]!.id).run(apiSession())).pets.some((pet) => pet.name === 'Mingau')).toBe(true);
    h.release();
  });

  it('salvar sem tutor nem nome acusa os campos e não grava', async () => {
    const h = await startWithApi('/loja/pets/ficha', server);
    const data = recordOf(h).tabBody as PetDataTabScope;
    const posts = server.count('POST /pets');
    await data.onSave();
    await h.settle();
    expect(data.nameError).toBe('Informe o nome do pet.');
    expect(data.customerError).toBe('Escolha o tutor.');
    expect(server.count('POST /pets')).toBe(posts);
    h.release();
  });
});
