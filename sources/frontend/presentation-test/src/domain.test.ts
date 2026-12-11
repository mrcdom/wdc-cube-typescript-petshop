/*
 * O vocabulário comum: guardas do endereço e formatação.
 */
import {
  describeParams,
  formatAge,
  formatCnpj,
  formatCpf,
  formatDate,
  formatMoney,
  formatPhone,
  readCodes,
  readId,
  readIsoDate,
  readIsoDateTime,
  readNext,
  readPage,
  readRange,
  readSort,
  writeSort,
} from 'petshop-frontend-presentation/domain';
import { describe, expect, it } from 'vitest';

describe('guardas do endereço', () => {
  it('ids, páginas, datas e listas', () => {
    expect([readId('7'), readId('0'), readId('-1'), readId('1e3'), readId(undefined)]).toEqual([7, undefined, undefined, undefined, undefined]);
    expect([readPage(undefined), readPage('0'), readPage('3'), readPage('99999999')]).toEqual([1, 1, 3, 1]);
    expect(readPage('123456')).toBe(10_000);
    expect([readIsoDate('2026-12-04'), readIsoDate('2026-02-30'), readIsoDate('04/12/2026')]).toEqual(['2026-12-04', undefined, undefined]);
    expect([readIsoDateTime('2026-12-04T09:30'), readIsoDateTime('2026-12-04T24:00')]).toEqual(['2026-12-04T09:30', undefined]);
    expect(readCodes('a,b,a,B!,c')).toEqual(['a', 'b', 'c']);
    expect([readRange('10..20.5'), readRange('9..1'), readRange('x')]).toEqual([{ min: 10, max: 20.5 }, undefined, undefined]);
  });

  it('ordenação: forma e lista permitida', () => {
    expect(readSort('name:asc,price:desc,name:desc,x')).toEqual([
      { field: 'name', desc: false },
      { field: 'price', desc: true },
    ]);
    expect(readSort('name:asc,cost:desc', ['name'])).toEqual([{ field: 'name', desc: false }]);
    expect(writeSort([])).toBeUndefined();
    expect(writeSort([{ field: 'name', desc: true }])).toBe('name:desc');
  });

  it('next: só intenções do aplicativo', () => {
    expect(readNext('/store/schedule?aga=2026-12-04')).toBe('/store/schedule?aga=2026-12-04');
    expect(readNext('https://exemplo.com')).toBeUndefined();
    expect(readNext('//exemplo.com/x')).toBeUndefined();
  });
});

describe('formatação', () => {
  it('moeda, data, documentos, telefone e idade', () => {
    expect(formatMoney(123450).replace(/\s/g, ' ')).toBe('R$ 1.234,50');
    expect(formatDate('2026-12-04T10:00')).toBe('04/12/2026');
    expect(formatCpf('12345678909')).toBe('123.456.789-09');
    expect(formatCnpj('12345678000190')).toBe('12.345.678/0001-90');
    expect(formatPhone('11912345678')).toBe('(11) 91234-5678');
    expect(formatAge('2023-06-10', '2026-12-04')).toBe('3 anos');
    expect(formatAge('2026-10-01', '2026-12-04')).toBe('2 meses');
    expect(formatAge('2026-11-30', '2026-12-04')).toBe('4 dias');
  });

  it('resumo de parâmetros', () => {
    expect(
      describeParams([
        ['Data', '2026-12-04'],
        ['Vazio', undefined],
        ['Lista', [1, 2]],
        ['Só', true],
      ]),
    ).toBe('Data: 04/12/2026 · Lista: 1, 2 · Só: sim');
  });
});
