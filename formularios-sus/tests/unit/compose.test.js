import { describe, it, expect } from 'vitest';
import { compose, composeField, wrap, MIN_SIZE, splitGroups } from '../../src/core/compose.js';
import { FORMS } from '../../src/forms/index.js';
import { initialValues } from '../../src/core/state.js';
import { m } from './helpers.js';
import { APAC_SAMPLE, SOL_SAMPLE } from '../fixtures/sample.js';

const [apac, sol] = FORMS;
const def = (form, id) => form.fields.find((f) => f.id === id);
const inset = apac.inset;

describe('definições', () => {
  it('ids únicos e geometria dentro da página', () => {
    for (const form of FORMS) {
      const ids = form.fields.map((f) => f.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const f of form.fields) {
        const rects = f.rect ? [f.rect] : f.boxes ?? f.segments ?? Object.values(f.options);
        for (const r of rects) {
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(form.width);
          expect(r.y + r.h).toBeLessThanOrEqual(form.height);
        }
      }
    }
  });
  it('quantidade de caixas confere com o modelo', () => {
    const n = (id) => def(apac, id).boxes.length;
    expect(n('paciente_cns')).toBe(15);
    expect(n('prof_sol_cns')).toBe(15);
    expect(n('aut_cns')).toBe(15);
    expect(n('estab_cnes')).toBe(7);
    expect(n('exec_cnes')).toBe(7);
    expect(n('proc_codigo')).toBe(10);
    expect(n('sec1_codigo')).toBe(10);
    expect(n('cep')).toBe(8);
    expect(n('uf')).toBe(2);
    expect(n('cel_numero')).toBe(8);
  });
});

describe('texto de uma linha', () => {
  const d = def(apac, 'paciente_nome');
  it('usa 10 pt quando cabe e fica dentro da caixa', () => {
    const r = composeField(d, 'MARIA', m, inset);
    expect(r.size).toBe(10);
    expect(r.overflow).toBe(false);
    const it0 = r.items[0];
    expect(it0.x).toBeGreaterThanOrEqual(d.rect.x);
    expect(it0.x + m.width('MARIA', 10)).toBeLessThanOrEqual(d.rect.x + d.rect.w);
    expect(it0.y).toBeGreaterThan(d.rect.y);
    expect(it0.y).toBeLessThan(d.rect.y + d.rect.h);
  });
  it('reduz a fonte até caber', () => {
    const long = 'MARIA '.repeat(14).trim();
    const r = composeField(d, long, m, inset);
    expect(r.size).toBeLessThan(10);
    expect(r.size).toBeGreaterThanOrEqual(MIN_SIZE);
    expect(r.overflow).toBe(false);
    expect(m.width(long, r.size)).toBeLessThanOrEqual(d.rect.w - inset.left - inset.right + 0.01);
  });
  it('abaixo de 6 pt marca estouro e recorta', () => {
    const r = composeField(d, 'X'.repeat(300), m, inset);
    expect(r.size).toBe(MIN_SIZE);
    expect(r.overflow).toBe(true);
    expect(r.items[0].clip).toEqual(d.rect);
  });
  it('centraliza quando align=center', () => {
    const q = def(apac, 'proc_qtde');
    const r = composeField(q, '1', m, inset);
    const w = m.width('1', r.size);
    expect(Math.abs(r.items[0].x + w / 2 - (q.rect.x + q.rect.w / 2))).toBeLessThan(0.01);
  });
});

describe('área de várias linhas', () => {
  it('quebra nos espaços e divide palavra gigante', () => {
    const lines = wrap('AAA BBB CCC', 10, m.width('AAA BBB', 10) + 0.1, m);
    expect(lines).toEqual(['AAA BBB', 'CCC']);
    const giant = wrap('X'.repeat(50), 10, m.width('XXXXX', 10) + 0.1, m);
    expect(giant.every((l) => m.width(l, 10) <= m.width('XXXXX', 10) + 0.1)).toBe(true);
    expect(giant.join('')).toBe('X'.repeat(50));
  });
  it('respeita quebras digitadas', () => {
    expect(wrap('A\nB', 10, 500, m)).toEqual(['A', 'B']);
  });
  it('linhas ficam dentro da área', () => {
    const d = def(apac, 'observacoes');
    const r = composeField(d, 'PALAVRA '.repeat(120), m, inset);
    for (const it of r.items) {
      expect(it.x + m.width(it.text, it.size)).toBeLessThanOrEqual(d.rect.x + d.rect.w + 0.01);
      expect(it.y).toBeLessThanOrEqual(d.rect.y + d.rect.h);
    }
  });
});

describe('caixas e datas', () => {
  it('um caractere centralizado por caixa', () => {
    const d = def(apac, 'estab_cnes');
    const r = composeField(d, '1234567', m, inset);
    expect(r.items).toHaveLength(7);
    r.items.forEach((it, i) => {
      const b = d.boxes[i];
      const w = m.width(it.text, it.size);
      expect(Math.abs(it.x + w / 2 - (b.x + b.w / 2))).toBeLessThan(0.01);
    });
  });
  it('caracteres a mais: distribui e avisa; telefone de 9 dígitos não avisa', () => {
    expect(composeField(def(apac, 'estab_cnes'), '12345678', m, inset).overflow).toBe(true);
    const tel = composeField(def(apac, 'cel_numero'), '987654321', m, inset);
    expect(tel.overflow).toBe(false);
    expect(tel.items).toHaveLength(9);
  });
  it('data em três segmentos', () => {
    const r = composeField(def(apac, 'nascimento'), '05031958', m, inset);
    expect(r.items.map((i) => i.text)).toEqual(['05', '03', '1958']);
    expect(r.slots).toHaveLength(8);
  });
  it('data sem barras impressas desenha DD/MM/AAAA', () => {
    const r = composeField(def(apac, 'data_autorizacao'), '01022027', m, inset);
    expect(r.items.map((i) => i.text)).toEqual(['01/02/2027']);
  });
  it('sexo marca X na caixa escolhida', () => {
    const d = def(apac, 'sexo');
    const r = composeField(d, 'M', m, inset);
    expect(r.items[0].text).toBe('X');
    expect(r.items[0].x).toBeGreaterThan(d.options.M.x);
    expect(r.items[0].x).toBeLessThan(d.options.M.x + d.options.M.w);
  });
});

describe('Solicitação', () => {
  it('a via de baixo é cópia exata, 351 pt abaixo', () => {
    const c = compose(sol, { ...initialValues(sol), ...SOL_SAMPLE }, m);
    const top = c.items.filter((i) => !i.mirror);
    const bottom = c.items.filter((i) => i.mirror);
    expect(bottom).toHaveLength(top.length);
    top.forEach((it, i) => {
      expect(bottom[i].text).toBe(it.text);
      expect(bottom[i].x).toBe(it.x);
      expect(bottom[i].y).toBeCloseTo(it.y + 351, 3);
    });
  });
  it('código em 4 partes vai entre as barras; outro formato vai ao lado do rótulo', () => {
    const d = def(sol, 'codigo');
    expect(splitGroups('02.05 02-0046')).toEqual(['02', '05', '02', '0046']);
    const g = composeField(d, '02 05 02 0046', m, sol.inset);
    expect(g.items).toHaveLength(4);
    g.items.forEach((it, i) => expect(it.x).toBeGreaterThanOrEqual(d.groups[i].x));
    const plain = composeField(d, '0205020046', m, sol.inset);
    expect(plain.items).toHaveLength(1);
    expect(plain.items[0].x).toBeGreaterThanOrEqual(d.rect.x);
  });
});

it('amostra completa do APAC compõe sem estouro', () => {
  const c = compose(apac, { ...initialValues(apac), ...APAC_SAMPLE }, m);
  const over = Object.entries(c.fields).filter(([, f]) => f.overflow).map(([k]) => k);
  expect(over).toEqual([]);
});
