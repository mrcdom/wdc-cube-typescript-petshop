/*
 * A semente: contagens da escala média, determinismo e coerência dos dados gerados.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { cashOf, dates, expectedCash, generate, openHours, text, totalOf } from 'petshop-backend-domain';

const { absMinutes, dayNumber } = dates;
const { isValidCnpj, isValidCpf, isValidEan } = text;
const TODAY = '2026-12-04';

const data = generate(TODAY);
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('semente', () => {
  it('tem as contagens da escala média', () => {
    expect(data.units).toHaveLength(4);
    expect(data.users).toHaveLength(24);
    expect(data.customers).toHaveLength(2400);
    expect(data.pets).toHaveLength(3600);
    expect(data.species).toHaveLength(6);
    expect(data.breeds.length).toBeGreaterThanOrEqual(115);
    expect(data.breeds.length).toBeLessThanOrEqual(130);
    expect(data.services).toHaveLength(40);
    expect(data.categories).toHaveLength(60);
    expect(data.suppliers).toHaveLength(80);
    expect(data.products).toHaveLength(5000);
    expect(data.stock_levels).toHaveLength(20_000);
    expect(data.campaigns).toHaveLength(12);
    expect(data.visits.length).toBeGreaterThan(22_000);
    expect(data.visits.length).toBeLessThan(28_000);
    expect(data.sales.length).toBeGreaterThan(18_000);
    expect(data.sales.length).toBeLessThan(22_000);
    const items = data.sales.reduce((sum, s) => sum + s.items.length, 0);
    expect(items).toBeGreaterThan(55_000);
    expect(items).toBeLessThan(66_000);
    // 1 caixa por unidade por dia aberto
    const days = new Set(data.cash_registers.map((c) => `${c.unitId}:${c.date}`));
    expect(days.size).toBe(data.cash_registers.length);
  });

  it('categorias em 3 níveis; 6 espécies; usuários de todos os perfis em todas as unidades', () => {
    const depth = (id: number): number => {
      const c = data.categories.find((x) => x.id === id)!;
      return c.parentId === null ? 1 : 1 + depth(c.parentId);
    };
    expect(Math.max(...data.categories.map((c) => depth(c.id)))).toBe(3);
    for (const unit of data.units) {
      const profiles = new Set(data.users.filter((u) => u.unitIds.includes(unit.id)).map((u) => u.profile));
      expect([...profiles].sort()).toEqual(['cashier', 'groomer', 'manager', 'receptionist', 'veterinarian']);
    }
    expect(data.users.slice(0, 5).map((u) => u.login)).toEqual(['ana', 'bruno', 'carla', 'davi', 'elisa']);
    expect(new Set(data.users.map((u) => u.login)).size).toBe(24);
  });

  it('mesma semente e âncora = mesmos dados; outra âncora desloca as datas', () => {
    expect(hash(generate(TODAY))).toBe(hash(data));
    const other = generate('2027-03-10');
    expect(other.customers.map((c) => c.cpf)).toEqual(data.customers.map((c) => c.cpf));
    expect(other.visits.some((v) => v.start.startsWith('2027-03-10'))).toBe(true);
    expect(data.visits.some((v) => v.start.startsWith(TODAY))).toBe(true);
  });

  it('documentos válidos e únicos', () => {
    expect(data.customers.every((c) => isValidCpf(c.cpf))).toBe(true);
    expect(new Set(data.customers.map((c) => c.cpf)).size).toBe(2400);
    expect(data.products.every((p) => isValidEan(p.ean))).toBe(true);
    expect(data.suppliers.every((s) => isValidCnpj(s.cnpj))).toBe(true);
    expect(new Set(data.products.map((p) => p.sku)).size).toBe(5000);
  });

  it('genealogia: pais existem, são da mesma espécie, do sexo certo e mais velhos', () => {
    const byId = new Map(data.pets.map((p) => [p.id, p]));
    const withParents = data.pets.filter((p) => p.fatherId || p.motherId);
    expect(withParents.length).toBeGreaterThan(300);
    for (const pet of withParents) {
      for (const [id, sex] of [
        [pet.fatherId, 'M'],
        [pet.motherId, 'F'],
      ] as const) {
        if (!id) continue;
        const parent = byId.get(id)!;
        expect(parent.sex).toBe(sex);
        expect(parent.speciesId).toBe(pet.speciesId);
        expect(parent.id).toBeLessThan(pet.id);
        expect(dayNumber(pet.birth!) - dayNumber(parent.birth!)).toBeGreaterThanOrEqual(365);
      }
    }
  });

  it('agenda: sem sobreposição por profissional e dentro do horário', () => {
    const hospedagem = new Set(data.services.filter((s) => s.category === 'boarding').map((s) => s.id));
    const byPro = new Map<number, typeof data.visits>();
    for (const v of data.visits) {
      const unit = data.units[v.unitId - 1]!;
      const hours = openHours(unit, v.start.slice(0, 10))!;
      expect(hours).toBeDefined();
      expect(absMinutes(v.start) % 1440).toBeGreaterThanOrEqual(hours[0]);
      expect(absMinutes(v.end) % 1440 || 1440).toBeLessThanOrEqual(hours[1]);
      if (v.status === 'cancelled' || hospedagem.has(v.serviceIds[0]!)) continue;
      byPro.set(v.professionalId, [...(byPro.get(v.professionalId) ?? []), v]);
    }
    for (const list of byPro.values()) {
      list.sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < list.length; i++) expect(list[i]!.start >= list[i - 1]!.end).toBe(true);
    }
  });

  it('vendas fecham com os itens e os pagamentos; caixas com a divergência certa', () => {
    for (const sale of data.sales) {
      expect(sale.total).toBe(totalOf(sale.items));
      expect(sale.payments.reduce((s, p) => s + p.amount, 0)).toBe(sale.total);
    }
    const cashIn = new Map<number, number>();
    for (const sale of data.sales) if (sale.cashId) cashIn.set(sale.cashId, (cashIn.get(sale.cashId) ?? 0) + cashOf(sale));
    for (const register of data.cash_registers) {
      if (register.date === TODAY) {
        expect(register.closing).toBeNull();
        continue;
      }
      expect(register.closing! - expectedCash(register, cashIn.get(register.id) ?? 0)).toBe(register.difference);
    }
  });
});
