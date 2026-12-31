// Gera dist/formularios-sus.html: um arquivo só, com JS, CSS, fonte, modelos PDF e fundos SVG embutidos.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const r = (...p) => path.join(root, ...p);
const b64 = (file) => fs.readFileSync(file).toString('base64');

// Fundos SVG (gerados uma vez com o poppler e guardados em assets/modelos).
for (const name of ['apac', 'solicitacao']) {
  const svg = r('assets/modelos', `${name}.svg`);
  if (!fs.existsSync(svg)) {
    execFileSync('pdftocairo', ['-svg', r('assets/modelos', `${name}.pdf`), svg]);
    console.log(`gerado ${path.relative(root, svg)}`);
  }
}

const js = await build({
  entryPoints: [r('src/main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['chrome110', 'firefox115', 'safari16'],
  write: false,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const assets = {
  font: b64(r('assets/fonts/LiberationSans-Regular.ttf')),
  templates: { apac: b64(r('assets/modelos/apac.pdf')), solicitacao: b64(r('assets/modelos/solicitacao.pdf')) },
  backgrounds: { apac: b64(r('assets/modelos/apac.svg')), solicitacao: b64(r('assets/modelos/solicitacao.svg')) },
};
const css = fs.readFileSync(r('src/ui/styles.css'), 'utf8');
const html = fs.readFileSync(r('src/ui/index.html'), 'utf8')
  .replace('/*__CSS__*/', () => css)
  .replace('/*__ASSETS__*/', () => JSON.stringify(assets))
  .replace('/*__JS__*/', () => code);

fs.mkdirSync(r('dist'), { recursive: true });
const out = r('dist/formularios-sus.html');
fs.writeFileSync(out, html);
console.log(`${path.relative(root, out)}: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
