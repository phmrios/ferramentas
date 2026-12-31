// Confere o HTML final: nada de recursos externos, CSP sem conexões, nenhuma API de rede ou armazenamento no código do app.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'dist/formularios-sus.html'), 'utf8');
const checks = [];
const check = (name, ok) => checks.push([name, ok]);

const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
check('CSP presente', !!csp);
check("CSP default-src 'none'", csp.includes("default-src 'none'"));
check("CSP connect-src 'none'", csp.includes("connect-src 'none'"));
check('sem <script src>', !/<script[^>]+\bsrc=/i.test(html));
check('sem <link>', !/<link\b/i.test(html));
check('sem <iframe>/<img> com endereço externo', !/<(iframe|img)[^>]+src=["']https?:/i.test(html));
check('sem @import', !/@import/i.test(html));
check('sem url() remota no CSS', !/url\(\s*["']?https?:/i.test(html));
check('fonte embutida', /"font":"[A-Za-z0-9+/=]{10000,}"/.test(html));
check('modelos PDF embutidos', /"templates":\{"apac":"JVBER/.test(html) && /"solicitacao":"JVBER/.test(html));

// Código do próprio app (src/), onde estão as decisões de rede/armazenamento.
const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') && files.push(path.join(d, e.name))));
walk(path.join(root, 'src'));
const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
for (const api of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'document.cookie =', 'navigator.sendBeacon', 'new Worker']) {
  check(`app não usa ${api}`, !src.includes(api));
}

let fail = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}`);
  if (!ok) fail++;
}
console.log(`${checks.length - fail} de ${checks.length} verificações aprovadas`);
process.exit(fail ? 1 : 0);
