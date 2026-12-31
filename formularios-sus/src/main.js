import fontkit from '@pdf-lib/fontkit';
import { FORMS } from './forms/index.js';
import { createMeasurer, FONT_FAMILY } from './core/font.js';
import { createApp } from './ui/app.js';

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function fail(message) {
  const el = document.getElementById('loading');
  el.textContent = message;
  el.classList.add('error');
}

async function main() {
  const assets = JSON.parse(document.getElementById('assets').textContent);
  const fontBytes = fromBase64(assets.font);
  const face = new FontFace(FONT_FAMILY, fontBytes.slice().buffer);
  await face.load();
  document.fonts.add(face);
  await document.fonts.ready;

  const measurer = createMeasurer(fontkit.create(fontBytes));
  const templates = {};
  const backgrounds = {};
  for (const [k, v] of Object.entries(assets.templates)) templates[k] = fromBase64(v);
  for (const [k, v] of Object.entries(assets.backgrounds)) backgrounds[k] = `data:image/svg+xml;base64,${v}`;

  document.getElementById('loading').remove();
  createApp({ forms: FORMS, measurer, fontBytes, templates, backgrounds });
}

if (!('FontFace' in window) || !('showModal' in HTMLDialogElement.prototype)) {
  fail('Este navegador é antigo demais. Use uma versão atual do Chrome, Edge, Firefox ou Safari.');
} else {
  main().catch((e) => {
    console.error(e);
    fail(`Não foi possível iniciar: ${e.message}`);
  });
}
