import { describe, it, expect } from 'vitest';
import { isValidCNS, isValidDateDigits, validate } from '../../src/core/validate.js';
import { fileName, todayDigits } from '../../src/core/filename.js';
import { initialValues, newSheet, hasPatientData, normalizeInput, stripSeparators } from '../../src/core/state.js';
import { createHistory } from '../../src/core/history.js';
import { compose } from '../../src/core/compose.js';
import { FORMS } from '../../src/forms/index.js';
import { m } from './helpers.js';

const [apac, sol] = FORMS;
const NOW = new Date(2026, 11, 11);

describe('CNS', () => {
  it('aceita definitivos e provisórios válidos', () => {
    expect(isValidCNS('898001160260321')).toBe(true);
    expect(isValidCNS('700000000000005')).toBe(true);
    expect(isValidCNS('100000000060018')).toBe(true);
  });
  it('recusa dígito errado e formatos errados', () => {
    expect(isValidCNS('898001160260322')).toBe(false);
    expect(isValidCNS('123456789012345')).toBe(false);
    expect(isValidCNS('12345')).toBe(false);
    expect(isValidCNS('300000000000000')).toBe(false);
  });
});

describe('datas', () => {
  it('valida datas reais', () => {
    expect(isValidDateDigits('29022024')).toBe(true);
    expect(isValidDateDigits('29022025')).toBe(false);
    expect(isValidDateDigits('31042026')).toBe(false);
    expect(isValidDateDigits('0101202')).toBe(false);
  });
  it('hoje em DDMMAAAA', () => expect(todayDigits(NOW)).toBe('11122026'));
});

describe('avisos', () => {
  it('só avisa campos preenchidos', () => {
    const v = initialValues(apac, NOW);
    expect(validate(apac, v, compose(apac, v, m), m)).toEqual([]);
  });
  it('acusa CNS, CNES, CID, CEP, data e caixas a mais', () => {
    const v = { ...initialValues(apac, NOW), paciente_cns: '123', estab_cnes: '12345678', cid_principal: 'J4', cep: '0123', nascimento: '31022020' };
    const w = validate(apac, v, compose(apac, v, m), m);
    const by = (id) => w.filter((x) => x.field === id).map((x) => x.message).join(' | ');
    expect(by('paciente_cns')).toMatch(/15 dígitos/);
    expect(by('estab_cnes')).toMatch(/7 dígitos/);
    expect(by('estab_cnes')).toMatch(/8 caracteres para 7 caixas/);
    expect(by('cid_principal')).toMatch(/CID-10/);
    expect(by('cep')).toMatch(/8 dígitos/);
    expect(by('nascimento')).toMatch(/impossível/);
  });
  it('aceita CID com e sem ponto', () => {
    for (const cid of ['J45', 'J45.0', 'J450']) {
      const v = { ...initialValues(apac, NOW), cid_principal: cid };
      expect(validate(apac, v, compose(apac, v, m), m)).toEqual([]);
    }
  });
});

describe('nome do arquivo', () => {
  it('sem acentos, com data', () => {
    expect(fileName({ prefix: 'APAC', name: 'MARIA DA CONCEIÇÃO', date: '11122026' })).toBe('APAC_Maria_Da_Conceicao_11-12-2026.pdf');
    expect(fileName({ prefix: 'Solicitacao_Exame', name: "JOÃO D'ÁVILA", date: '01022027' })).toBe('Solicitacao_Exame_Joao_D_Avila_01-02-2027.pdf');
  });
  it('sem nome e sem data válida usa hoje', () => {
    expect(fileName({ prefix: 'APAC', name: '', date: '' }, NOW)).toBe('APAC_11-12-2026.pdf');
  });
  it('limita a 80 caracteres', () => {
    const n = fileName({ prefix: 'APAC', name: 'NOME '.repeat(40), date: '11122026' });
    expect(n.length).toBeLessThanOrEqual(84);
    expect(n.endsWith('_11-12-2026.pdf')).toBe(true);
  });
});

describe('estado', () => {
  it('datas de hoje começam preenchidas', () => {
    expect(initialValues(apac, NOW).data_solicitacao).toBe('11122026');
    expect(initialValues(apac, NOW).data_autorizacao).toBe('');
    expect(initialValues(sol, NOW).data_profissional).toBe('11122026');
  });
  it('nova ficha mantém profissional e estabelecimento', () => {
    const v = { ...initialValues(apac, NOW), estab_nome: 'UBS', estab_cnes: '1234567', prof_sol_nome: 'DR. X', prof_sol_cns: '700000000000005', paciente_nome: 'MARIA', aut_nome: 'DRA. Y', data_solicitacao: '01012026' };
    expect(hasPatientData(apac, v, NOW)).toBe(true);
    const n = newSheet(apac, v, true, NOW);
    expect(n.estab_nome).toBe('UBS');
    expect(n.prof_sol_cns).toBe('700000000000005');
    expect(n.paciente_nome).toBe('');
    expect(n.aut_nome).toBe('');
    expect(n.data_solicitacao).toBe('11122026');
    expect(hasPatientData(apac, n, NOW)).toBe(false);
    expect(newSheet(apac, v, false, NOW).estab_nome).toBe('');
  });
  it('normaliza entrada: maiúsculas, sem controle, linha única', () => {
    expect(normalizeInput('joão\tda silva\n', false)).toBe('JOÃO DA SILVA ');
    expect(normalizeInput('a\r\nb', true)).toBe('A\nB');
    expect(normalizeInput('a' + String.fromCharCode(0xad) + 'b' + String.fromCharCode(0x200b), false)).toBe('AB');
    expect(stripSeparators('898 0011.6026-0321')).toBe('898001160260321');
  });
});

describe('histórico', () => {
  it('agrupa digitação no mesmo campo e desfaz/refaz', () => {
    const h = createHistory();
    h.record('s0', 'a', 0);
    h.record('s1', 'a', 100);
    h.record('s2', 'b', 200);
    expect(h.undo('s3')).toBe('s2');
    expect(h.undo('s2')).toBe('s0');
    expect(h.undo('s0')).toBe(null);
    expect(h.redo('s0')).toBe('s2');
  });
});
