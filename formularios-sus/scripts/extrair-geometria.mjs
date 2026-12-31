// Ferramenta de desenvolvimento: extrai retângulos, linhas e rótulos de um PDF-modelo,
// em pontos, com origem no canto superior esquerdo (y para baixo).
// Uso: node scripts/extrair-geometria.mjs assets/modelos/apac.pdf > geo.json
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs';

const data = new Uint8Array(fs.readFileSync(process.argv[2]));
const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
const page = await doc.getPage(1);
const [, , , H] = page.view;
const ol = await page.getOperatorList();
const O = pdfjs.OPS;
const mul = (a, b) => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];
let ctm = [1, 0, 0, 1, 0, 0];
let lw = 1;
const stack = [];
const r1 = (v) => Math.round(v * 10) / 10;
const tp = (x, y) => [r1(ctm[0] * x + ctm[2] * y + ctm[4]), r1(H - (ctm[1] * x + ctm[3] * y + ctm[5]))];
const rects = [];
const lines = [];
for (let k = 0; k < ol.fnArray.length; k++) {
  const fn = ol.fnArray[k];
  const a = ol.argsArray[k];
  if (fn === O.save) stack.push([ctm, lw]);
  else if (fn === O.restore) [ctm, lw] = stack.pop() ?? [ctm, lw];
  else if (fn === O.transform) ctm = mul(a, ctm);
  else if (fn === O.setLineWidth) lw = a[0];
  else if (fn === O.constructPath) {
    const paint = a[0];
    const stroke = paint === O.stroke || paint === O.closeStroke || paint === O.fillStroke;
    const fill = paint === O.fill || paint === O.eoFill || paint === O.fillStroke;
    if (!stroke && !fill) continue;
    const w = r1(lw * Math.hypot(ctm[0], ctm[1]));
    for (const d of a[1]) {
      if (!d) continue;
      let pts = [];
      const flush = () => {
        if (pts.length === 5 || (pts.length === 4)) {
          const xs = pts.map((p) => p[0]);
          const ys = pts.map((p) => p[1]);
          const x0 = Math.min(...xs), y0 = Math.min(...ys);
          const rw = r1(Math.max(...xs) - x0), rh = r1(Math.max(...ys) - y0);
          if (rw > 1.5 && rh > 1.5) { rects.push({ k: stroke ? 'S' : 'F', w, x: x0, y: y0, wd: rw, ht: rh }); pts = []; return; }
          if (fill && !stroke) {
            // retângulo fino preenchido = linha (bordas de tabela do Word)
            if (rw <= 1.5) lines.push({ w: rw, x1: r1(x0 + rw / 2), y1: y0, x2: r1(x0 + rw / 2), y2: r1(y0 + rh) });
            else lines.push({ w: rh, x1: x0, y1: r1(y0 + rh / 2), x2: r1(x0 + rw), y2: r1(y0 + rh / 2) });
            pts = [];
            return;
          }
        }
        for (let i = 1; i < pts.length; i++) if (stroke) lines.push({ w, x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1] });
        pts = [];
      };
      for (let i = 0; i < d.length;) {
        const op = d[i++];
        if (op === 0) { flush(); pts.push(tp(d[i], d[i + 1])); i += 2; }
        else if (op === 1) { pts.push(tp(d[i], d[i + 1])); i += 2; }
        else if (op === 2) { pts.push(tp(d[i + 4], d[i + 5])); i += 6; }
        else if (op === 3) { pts.push(tp(d[i + 2], d[i + 3])); i += 4; }
        else if (op === 4) { if (pts.length) pts.push(pts[0]); }
      }
      flush();
    }
  }
}
const tc = await page.getTextContent();
const labels = tc.items.filter((t) => t.str.trim()).map((t) => ({
  s: t.str, x: r1(t.transform[4]), y: r1(H - t.transform[5]), wd: r1(t.width), sz: r1(Math.hypot(t.transform[2], t.transform[3])),
}));
console.log(JSON.stringify({ H, W: page.view[2], rects, lines, labels }, null, 0));
