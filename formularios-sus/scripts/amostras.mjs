// Gera PDFs de amostra (dados fictícios) para conferência visual e validação externa.
// Uso: node scripts/amostras.mjs <pasta-de-saída>
import fs from 'node:fs';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { FORMS } from '../src/forms/index.js';
import { compose } from '../src/core/compose.js';
import { createMeasurer } from '../src/core/font.js';
import { validate } from '../src/core/validate.js';
import { generateVerifiedPdf } from '../src/pdf/generate.js';
import { APAC_SAMPLE, SOL_SAMPLE } from '../tests/fixtures/sample.js';

const root = path.resolve(import.meta.dirname, '..');
const out = path.resolve(process.argv[2] ?? path.join(root, 'amostras'));
fs.mkdirSync(out, { recursive: true });
const fontBytes = fs.readFileSync(path.join(root, 'assets/fonts/LiberationSans-Regular.ttf'));
const m = createMeasurer(fontkit.create(fontBytes));
const samples = { apac: APAC_SAMPLE, solicitacao: SOL_SAMPLE };
for (const form of FORMS) {
  const values = samples[form.id];
  const composition = compose(form, values, m);
  const warnings = validate(form, values, composition, m);
  console.log(`${form.id}: ${composition.items.length} itens, ${warnings.length} avisos`);
  for (const w of warnings) console.log(`  - ${w.label}: ${w.message}`);
  const templateBytes = fs.readFileSync(path.join(root, `assets/modelos/${form.template}.pdf`));
  for (const mode of ['full', 'data']) {
    const bytes = await generateVerifiedPdf({ form, composition, fontBytes, templateBytes, mode });
    const file = path.join(out, `${form.id}-${mode}.pdf`);
    fs.writeFileSync(file, bytes);
    console.log(`  ${file} (${bytes.length} bytes)`);
  }
}
