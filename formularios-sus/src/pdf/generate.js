// Gera o PDF a partir da composição. Não decide posição de nada: só desenha os itens.
import {
  PDFDocument, PDFName, PDFString, rgb,
  pushGraphicsState, popGraphicsState, rectangle, clip, endPath,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const MM = 72 / 25.4;

/**
 * @param {object} o
 * @param {object} o.form definição do formulário
 * @param {{items: any[]}} o.composition
 * @param {Uint8Array} o.fontBytes
 * @param {Uint8Array} o.templateBytes PDF-modelo
 * @param {'full'|'data'} o.mode
 * @param {{x: number, y: number}} [o.offsetMm] deslocamento da impressora (só no modo 'data')
 */
export async function generatePdf({ form, composition, fontBytes, templateBytes, mode, offsetMm = { x: 0, y: 0 }, now = new Date() }) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes, { subset: true });
  const W = form.width;
  const H = form.height;
  const page = doc.addPage([W, H]);

  if (mode === 'full') {
    const [tpl] = await doc.embedPdf(templateBytes, [0]);
    page.drawPage(tpl, { x: 0, y: 0, width: W, height: H });
    for (const c of form.cover ?? []) {
      page.drawRectangle({ x: c.x, y: H - c.y - c.h, width: c.w, height: c.h, color: rgb(1, 1, 1) });
    }
  }

  const dx = mode === 'data' ? offsetMm.x * MM : 0;
  const dy = mode === 'data' ? offsetMm.y * MM : 0;
  const black = rgb(0, 0, 0);
  for (const it of composition.items) {
    if (it.t !== 'text') continue;
    if (it.clip) {
      const c = it.clip;
      page.pushOperators(pushGraphicsState(), rectangle(c.x + dx, H - (c.y + dy) - c.h, c.w, c.h), clip(), endPath());
    }
    page.drawText(it.text, { x: it.x + dx, y: H - (it.y + dy), size: it.size, font, color: black });
    if (it.clip) page.pushOperators(popGraphicsState());
  }

  // Metadados mínimos: nunca dados do paciente.
  doc.setTitle(form.fullTitle);
  doc.setProducer('Formulários SUS HTML');
  doc.setCreator('Formulários SUS HTML');
  doc.setCreationDate(now);
  doc.setModificationDate(now);
  doc.catalog.set(PDFName.of('Lang'), PDFString.of('pt-BR'));
  return doc.save({ useObjectStreams: false });
}

/** Reabre e confere: 1 página, tamanho do modelo, sem formulário. */
export async function verifyPdf(bytes, form) {
  const doc = await PDFDocument.load(bytes);
  if (doc.getPageCount() !== 1) throw new Error('o PDF não tem exatamente 1 página');
  const { width, height } = doc.getPage(0).getSize();
  if (Math.abs(width - form.width) > 0.5 || Math.abs(height - form.height) > 0.5) throw new Error('tamanho de página inesperado');
  if (doc.catalog.get(PDFName.of('AcroForm'))) throw new Error('o PDF contém formulário');
  return true;
}

export async function generateVerifiedPdf(opts, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const bytes = await generatePdf(opts);
      await verifyPdf(bytes, opts.form);
      return bytes;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}
