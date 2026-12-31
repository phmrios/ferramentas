import { describe, it, expect } from 'vitest';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, PDFName } from 'pdf-lib';
import { compose } from '../../src/core/compose.js';
import { generateVerifiedPdf } from '../../src/pdf/generate.js';
import { initialValues } from '../../src/core/state.js';
import { FORMS } from '../../src/forms/index.js';
import { m, fontBytes, template } from './helpers.js';
import { APAC_SAMPLE, SOL_SAMPLE } from '../fixtures/sample.js';

const samples = { apac: APAC_SAMPLE, solicitacao: SOL_SAMPLE };

/** Textos desenhados, com a posição exata de cada operação de texto. */
async function drawnTexts(bytes) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const page = await doc.getPage(1);
  const ol = await page.getOperatorList();
  const out = [];
  let tm = null;
  for (let i = 0; i < ol.fnArray.length; i++) {
    const fn = ol.fnArray[i];
    const a = ol.argsArray[i];
    if (fn === pdfjs.OPS.beginText) tm = [1, 0, 0, 1, 0, 0];
    else if (fn === pdfjs.OPS.setTextMatrix) tm = Array.from(a.length === 1 ? a[0] : a);
    else if (fn === pdfjs.OPS.moveText && tm) tm = [tm[0], tm[1], tm[2], tm[3], tm[4] + a[0], tm[5] + a[1]];
    else if (fn === pdfjs.OPS.showText && tm) out.push({ str: a[0].map((g) => g.unicode ?? '').join(''), x: tm[4], y: tm[5] });
  }
  return { items: out, height: page.view[3] };
}

async function textItems(bytes) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const page = await doc.getPage(1);
  const tc = await page.getTextContent();
  return { items: tc.items.filter((t) => t.str.trim()), height: page.view[3] };
}

for (const form of FORMS) {
  describe(`PDF ${form.id}`, () => {
    const values = { ...initialValues(form), ...samples[form.id] };
    const composition = compose(form, values, m);

    it('modo "só os dados": cada texto na posição calculada (tolerância 0,1 pt)', async () => {
      const bytes = await generateVerifiedPdf({ form, composition, fontBytes, templateBytes: template(form.template), mode: 'data' });
      const { items, height } = await drawnTexts(bytes);
      const expected = composition.items.filter((i) => i.text.trim());
      expect(items).toHaveLength(expected.length);
      for (const e of expected) {
        const found = items.find((t) => t.str === e.text && Math.abs(t.x - e.x) < 0.1 && Math.abs(height - t.y - e.y) < 0.1);
        expect(found, `${e.field}: ${e.text}`).toBeTruthy();
      }
    });

    it('modo completo: uma página, tamanho do modelo, sem formulário, metadados sem paciente', async () => {
      const bytes = await generateVerifiedPdf({ form, composition, fontBytes, templateBytes: template(form.template), mode: 'full' });
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBe(1);
      const { width, height } = doc.getPage(0).getSize();
      expect(width).toBeCloseTo(form.width, 1);
      expect(height).toBeCloseTo(form.height, 1);
      expect(doc.catalog.get(PDFName.of('AcroForm'))).toBeUndefined();
      expect(doc.getTitle()).toBe(form.fullTitle);
      const raw = Buffer.from(bytes).toString('latin1');
      expect(raw).not.toContain(values.paciente_nome.split(' ')[0] + ' DA');
      const { items } = await textItems(bytes);
      const strs = items.map((t) => t.str).join('|');
      expect(strs).toContain(values.paciente_nome);
      if (form.id === 'apac') {
        // "pg. 1/2" continua no modelo, mas fica sob o retângulo branco
        const pg = items.find((t) => t.str.includes('1/2'));
        const c = form.cover[0];
        const x = pg.transform[4];
        const y = form.height - pg.transform[5];
        expect(x).toBeGreaterThanOrEqual(c.x);
        expect(x + pg.width).toBeLessThanOrEqual(c.x + c.w);
        expect(y).toBeGreaterThanOrEqual(c.y);
        expect(y).toBeLessThanOrEqual(c.y + c.h);
      }
    });

    it('deslocamento da impressora move todo o texto', async () => {
      const bytes = await generateVerifiedPdf({ form, composition, fontBytes, templateBytes: template(form.template), mode: 'data', offsetMm: { x: 2, y: -1 } });
      const { items, height } = await drawnTexts(bytes);
      const e = composition.items[0];
      const mm = 72 / 25.4;
      const found = items.find((t) => t.str === e.text && Math.abs(t.x - (e.x + 2 * mm)) < 0.1 && Math.abs(height - t.y - (e.y - mm)) < 0.1);
      expect(found).toBeTruthy();
    });
  });
}
