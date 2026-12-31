import { test, expect } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const FILE = pathToFileURL(path.resolve(import.meta.dirname, '../../dist/formularios-sus.html')).href;
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';

async function open(page) {
  const external = [];
  const errors = [];
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) external.push(r.url()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.context().route(/^https?:/, (route) => route.abort());
  await page.goto(FILE);
  await page.waitForSelector('html[data-ready="true"]');
  return { external, errors };
}

const values = (page, i = 0) => page.evaluate((k) => window.__sus.tabs()[k].values, i);
const items = (page, i = 0) => page.evaluate((k) => window.__sus.tabs()[k].items, i);
const input = (page, id) => page.locator(`.sheet-holder:not([hidden]) .field-input[data-field="${id}"], .sheet-holder:not([hidden]) .field-check[data-field="${id}"]`);

async function pdfText(file) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  return tc.items.map((t) => t.str).join(' ');
}

test('abre offline, sem erros, com duas abas e foco no primeiro campo', async ({ page }) => {
  const { external, errors } = await open(page);
  await expect(page.getByRole('tab')).toHaveCount(2);
  await expect(page.getByRole('tab', { name: /APAC/ })).toHaveAttribute('aria-selected', 'true');
  await expect(input(page, 'estab_nome')).toBeFocused();
  expect(await page.evaluate(() => document.fonts.check('10px FormSUS'))).toBe(true);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('digitação vira maiúsculas, Tab e Enter avançam', async ({ page }) => {
  await open(page);
  await page.keyboard.type('ubs centro');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1234567');
  await page.keyboard.press('Enter');
  await page.keyboard.type('maria josé');
  const v = await values(page);
  expect(v.estab_nome).toBe('UBS CENTRO');
  expect(v.estab_cnes).toBe('1234567');
  expect(v.paciente_nome).toBe('MARIA JOSÉ');
  await expect(page.locator('.sheet-holder:not([hidden]) .sheet-ink text', { hasText: 'MARIA JOSÉ' })).toHaveCount(1);
});

test('a largura do texto na tela é a mesma usada no PDF', async ({ page }) => {
  await open(page);
  await page.keyboard.type('hipertensão arterial sistêmica 123');
  const r = await page.evaluate(() => {
    const t = [...document.querySelectorAll('.sheet-holder:not([hidden]) .sheet-ink text')].find((e) => e.textContent.startsWith('HIPERTENS'));
    return { screen: t.getComputedTextLength(), size: Number(t.getAttribute('font-size')) };
  });
  // largura pelas tabelas da fonte (mesmo cálculo do PDF), medida no Node
  const fontkit = (await import('@pdf-lib/fontkit')).default;
  const { createMeasurer } = await import('../../src/core/font.js');
  const m = createMeasurer(fontkit.create(fs.readFileSync(path.resolve(import.meta.dirname, '../../assets/fonts/LiberationSans-Regular.ttf'))));
  const expected = m.width('HIPERTENSÃO ARTERIAL SISTÊMICA 123', r.size);
  expect(Math.abs(r.screen - expected)).toBeLessThan(0.5);
});

test('caixas: CNS colado com separadores vai um dígito por caixa', async ({ page }) => {
  await open(page);
  await input(page, 'paciente_cns').focus();
  await page.keyboard.insertText('898 0011 6026-0321');
  expect((await values(page)).paciente_cns).toBe('898001160260321');
  const its = (await items(page)).filter((i) => i.field === 'paciente_cns');
  expect(its).toHaveLength(15);
  await expect(page.locator('.sheet-holder:not([hidden]) .caret-slot')).toHaveCount(1);
});

test('datas: só dígitos, H preenche hoje', async ({ page }) => {
  await open(page);
  await input(page, 'nascimento').focus();
  await page.keyboard.type('05/03/1958');
  expect((await values(page)).nascimento).toBe('05031958');
  const texts = (await items(page)).filter((i) => i.field === 'nascimento').map((i) => i.text);
  expect(texts).toEqual(['05', '03', '1958']);
  await input(page, 'data_autorizacao').focus();
  await page.keyboard.press('h');
  const today = await page.evaluate(() => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}${p(d.getMonth() + 1)}${d.getFullYear()}`; });
  expect((await values(page)).data_autorizacao).toBe(today);
  expect((await values(page)).data_solicitacao).toBe(today);
});

test('sexo: teclas e clique marcam um X', async ({ page }) => {
  await open(page);
  await input(page, 'sexo').focus();
  await page.keyboard.press('f');
  expect((await values(page)).sexo).toBe('F');
  await page.keyboard.press('m');
  expect((await values(page)).sexo).toBe('M');
  await page.keyboard.press('Delete');
  expect((await values(page)).sexo).toBe('');
});

test('Solicitação: a via de baixo copia a de cima; clicar nela leva à de cima', async ({ page }) => {
  await open(page);
  await page.keyboard.press(`${MOD}+2`);
  await expect(page.getByRole('tab', { name: /Solicitação/ })).toHaveAttribute('aria-selected', 'true');
  await expect(input(page, 'paciente_nome')).toBeFocused();
  await page.keyboard.type('joão');
  const its = (await items(page, 1)).filter((i) => i.field === 'paciente_nome');
  expect(its).toHaveLength(2);
  expect(its[1].y - its[0].y).toBeCloseTo(351, 3);
  await input(page, 'motivo').focus();
  await page.locator('.sheet-holder:not([hidden]) .field-frame.mirror[data-field="paciente_nome"]').click({ position: { x: 5, y: 5 } });
  await expect(input(page, 'paciente_nome')).toBeFocused();
  // a outra aba é independente
  expect((await values(page, 0)).paciente_nome).toBe('');
});

test('desfazer e refazer', async ({ page }) => {
  await open(page);
  await page.keyboard.type('abc');
  await page.keyboard.press('Tab');
  await page.keyboard.type('12');
  await page.keyboard.press(`${MOD}+z`);
  expect((await values(page)).estab_cnes).toBe('');
  await page.keyboard.press(`${MOD}+z`);
  expect((await values(page)).estab_nome).toBe('');
  await page.keyboard.press(`${MOD}+Shift+z`);
  expect((await values(page)).estab_nome).toBe('ABC');
});

test('nova ficha apaga o paciente e mantém o profissional', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__sus.setValues('apac', { estab_nome: 'UBS', prof_sol_nome: 'DR. JOÃO', paciente_nome: 'MARIA', aut_nome: 'DRA. ANA' }));
  await page.getByRole('button', { name: 'Nova ficha' }).first().click();
  await page.locator('#dlg-new button.keep').click();
  await expect.poll(async () => (await values(page)).paciente_nome).toBe('');
  expect(await values(page)).toMatchObject({ estab_nome: 'UBS', prof_sol_nome: 'DR. JOÃO', paciente_nome: '', aut_nome: '' });
  await page.getByRole('button', { name: 'Nova ficha' }).first().click();
  await page.locator('#dlg-new button[value="all"]').click();
  await expect.poll(async () => (await values(page)).estab_nome).toBe('');
});

test('exportar: avisos não bloqueiam; nome padronizado; PDF de 1 página com os dados', async ({ page }, info) => {
  await open(page);
  await page.evaluate(() => window.__sus.setValues('apac', { paciente_nome: 'MARIA DA CONCEIÇÃO', paciente_cns: '123', data_solicitacao: '11122026' }));
  await expect(page.locator('#btn-warnings')).toBeVisible();
  await page.getByRole('button', { name: 'Exportar PDF' }).click();
  await expect(page.locator('#dlg-warnings')).toBeVisible();
  await expect(page.locator('#dlg-warnings .warn-list')).toContainText('CNS');
  const dl = page.waitForEvent('download');
  await page.locator('#dlg-warnings button.continue').click();
  const d = await dl;
  expect(d.suggestedFilename()).toBe('APAC_Maria_Da_Conceicao_11-12-2026.pdf');
  const file = info.outputPath('apac.pdf');
  await d.saveAs(file);
  const doc = await PDFDocument.load(fs.readFileSync(file));
  expect(doc.getPageCount()).toBe(1);
  const text = await pdfText(file);
  expect(text).toContain('MARIA DA CONCEIÇÃO');
  expect(text).toContain('NOME DO PACIENTE');
});

test('só os dados: PDF sem o modelo, com o ajuste de impressora visível', async ({ page }, info) => {
  await open(page);
  await page.keyboard.type('ubs');
  await page.getByRole('radio', { name: 'Só os dados' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'data');
  await expect(page.locator('#offset')).toBeVisible();
  const dl = page.waitForEvent('download');
  await page.keyboard.press(`${MOD}+Shift+E`);
  const d = await dl;
  const file = info.outputPath('dados.pdf');
  await d.saveAs(file);
  const text = await pdfText(file);
  expect(text).toContain('UBS');
  expect(text).not.toContain('NOME DO PACIENTE');
});

test('imprimir usa o PDF, não a página', async ({ page, context }) => {
  await open(page);
  await page.keyboard.type('ubs');
  const popup = context.waitForEvent('page', { timeout: 10_000 }).catch(() => null);
  await page.getByRole('button', { name: 'Imprimir' }).click();
  await expect.poll(async () => (await page.locator('iframe.print-frame').count()) > 0 || (await Promise.race([popup, new Promise((r) => setTimeout(() => r(null), 100))])) !== null, { timeout: 10_000 }).toBe(true);
  const src = await page.locator('iframe.print-frame').first().getAttribute('src').catch(() => null);
  if (src) expect(src.startsWith('blob:')).toBe(true);
});

test('nada fica guardado no navegador', async ({ page, context }) => {
  await open(page);
  await page.keyboard.type('maria');
  const stored = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length, cookie: document.cookie }));
  expect(stored).toEqual({ local: 0, session: 0, cookie: '' });
  expect(await context.cookies()).toEqual([]);
});

test('fechar com dados pede confirmação', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a automação só observa o diálogo de saída no Chromium');
  await open(page);
  await page.keyboard.type('maria');
  await page.mouse.click(5, 300);
  const dialog = new Promise((resolve) => page.on('dialog', async (dg) => { resolve(dg.type()); await dg.dismiss(); }));
  await page.close({ runBeforeUnload: true });
  expect(await dialog).toBe('beforeunload');
});
