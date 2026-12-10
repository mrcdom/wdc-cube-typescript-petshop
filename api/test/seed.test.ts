/*
 * A semente: contagens da escala média, determinismo e coerência dos dados gerados.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generate } from '../src/index';
import { totalOf, expectedCash, cashOf } from '../src/seed/sales';
import { openHours } from '../src/seed/schedule';
import { absMinutes, dayNumber } from '../src/util/dates';
import { isValidCnpj, isValidCpf, isValidEan } from '../src/util/text';
import { TODAY } from './helpers';

const data = generate(TODAY);
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('semente', () => {
  it('tem as contagens da escala média', () => {
    expect(data.unidades).toHaveLength(4);
    expect(data.usuarios).toHaveLength(24);
    expect(data.tutores).toHaveLength(2400);
    expect(data.pets).toHaveLength(3600);
    expect(data.especies).toHaveLength(6);
    expect(data.racas.length).toBeGreaterThanOrEqual(115);
    expect(data.racas.length).toBeLessThanOrEqual(130);
    expect(data.servicos).toHaveLength(40);
    expect(data.categorias).toHaveLength(60);
    expect(data.fornecedores).toHaveLength(80);
    expect(data.produtos).toHaveLength(5000);
    expect(data.estoque).toHaveLength(20_000);
    expect(data.campanhas).toHaveLength(12);
    expect(data.atendimentos.length).toBeGreaterThan(22_000);
    expect(data.atendimentos.length).toBeLessThan(28_000);
    expect(data.vendas.length).toBeGreaterThan(18_000);
    expect(data.vendas.length).toBeLessThan(22_000);
    const items = data.vendas.reduce((sum, s) => sum + s.items.length, 0);
    expect(items).toBeGreaterThan(55_000);
    expect(items).toBeLessThan(66_000);
    // 1 caixa por unidade por dia aberto
    const days = new Set(data.caixas.map((c) => `${c.unitId}:${c.date}`));
    expect(days.size).toBe(data.caixas.length);
  });

  it('categorias em 3 níveis; 6 espécies; usuários de todos os perfis em todas as unidades', () => {
    const depth = (id: number): number => {
      const c = data.categorias.find((x) => x.id === id)!;
      return c.parentId === null ? 1 : 1 + depth(c.parentId);
    };
    expect(Math.max(...data.categorias.map((c) => depth(c.id)))).toBe(3);
    for (const unit of data.unidades) {
      const profiles = new Set(data.usuarios.filter((u) => u.unitIds.includes(unit.id)).map((u) => u.profile));
      expect([...profiles].sort()).toEqual(['banho_tosa', 'caixa', 'gerente', 'recepcao', 'veterinario']);
    }
    expect(data.usuarios.slice(0, 5).map((u) => u.login)).toEqual(['ana', 'bruno', 'carla', 'davi', 'elisa']);
    expect(new Set(data.usuarios.map((u) => u.login)).size).toBe(24);
  });

  it('mesma semente e âncora = mesmos dados; outra âncora desloca as datas', () => {
    expect(hash(generate(TODAY))).toBe(hash(data));
    const other = generate('2027-03-10');
    expect(other.tutores.map((c) => c.cpf)).toEqual(data.tutores.map((c) => c.cpf));
    expect(other.atendimentos.some((v) => v.start.startsWith('2027-03-10'))).toBe(true);
    expect(data.atendimentos.some((v) => v.start.startsWith(TODAY))).toBe(true);
  });

  it('documentos válidos e únicos', () => {
    expect(data.tutores.every((c) => isValidCpf(c.cpf))).toBe(true);
    expect(new Set(data.tutores.map((c) => c.cpf)).size).toBe(2400);
    expect(data.produtos.every((p) => isValidEan(p.ean))).toBe(true);
    expect(data.fornecedores.every((s) => isValidCnpj(s.cnpj))).toBe(true);
    expect(new Set(data.produtos.map((p) => p.sku)).size).toBe(5000);
  });

  it('genealogia: pais existem, são da mesma espécie, do sexo certo e mais velhos', () => {
    const byId = new Map(data.pets.map((p) => [p.id, p]));
    const withParents = data.pets.filter((p) => p.fatherId || p.motherId);
    expect(withParents.length).toBeGreaterThan(300);
    for (const pet of withParents) {
      for (const [id, sex] of [[pet.fatherId, 'M'], [pet.motherId, 'F']] as const) {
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
    const hospedagem = new Set(data.servicos.filter((s) => s.category === 'hospedagem').map((s) => s.id));
    const byPro = new Map<number, typeof data.atendimentos>();
    for (const v of data.atendimentos) {
      const unit = data.unidades[v.unitId - 1]!;
      const hours = openHours(unit, v.start.slice(0, 10))!;
      expect(hours).toBeDefined();
      expect(absMinutes(v.start) % 1440).toBeGreaterThanOrEqual(hours[0]);
      expect(absMinutes(v.end) % 1440 || 1440).toBeLessThanOrEqual(hours[1]);
      if (v.status === 'cancelado' || hospedagem.has(v.serviceIds[0]!)) continue;
      byPro.set(v.professionalId, [...(byPro.get(v.professionalId) ?? []), v]);
    }
    for (const list of byPro.values()) {
      list.sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < list.length; i++) expect(list[i]!.start >= list[i - 1]!.end).toBe(true);
    }
  });

  it('vendas fecham com os itens e os pagamentos; caixas com a divergência certa', () => {
    for (const sale of data.vendas) {
      expect(sale.total).toBe(totalOf(sale.items));
      expect(sale.payments.reduce((s, p) => s + p.amount, 0)).toBe(sale.total);
    }
    const cashIn = new Map<number, number>();
    for (const sale of data.vendas) if (sale.cashId) cashIn.set(sale.cashId, (cashIn.get(sale.cashId) ?? 0) + cashOf(sale));
    for (const register of data.caixas) {
      if (register.date === TODAY) {
        expect(register.closing).toBeNull();
        continue;
      }
      expect(register.closing! - expectedCash(register, cashIn.get(register.id) ?? 0)).toBe(register.difference);
    }
  });
});
