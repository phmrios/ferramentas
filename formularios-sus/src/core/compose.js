// Motor de encaixe: transforma valores em itens posicionados (texto, retângulos).
// Tela (SVG) e PDF desenham exatamente estes itens. Unidades: pt, origem no topo, y para baixo.

export const MIN_SIZE = 6;
const STEP = 0.5;
const LINE_HEIGHT = 1.15;
const DEFAULT_TEXT_SIZE = 10;
const DEFAULT_BOX_SIZE = 11;

const round = (v) => Math.round(v * 1000) / 1000;

export function inner(rect, inset) {
  return {
    x: rect.x + inset.left,
    y: rect.y + inset.top,
    w: rect.w - inset.left - inset.right,
    h: rect.h - inset.top - inset.bottom,
  };
}

/** Quebra um texto em linhas que cabem em `width`. Quebra nos espaços; palavra longa demais é dividida por caractere. */
export function wrap(text, size, width, m) {
  const lines = [];
  for (const para of text.split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = line === '' && i === 0 ? word : `${line} ${word}`;
      if (m.width(candidate, size) <= width + 0.01) {
        line = candidate;
        continue;
      }
      if (line !== '' || i > 0) lines.push(line);
      // palavra maior que a linha: divide por caractere
      let rest = word;
      while (m.width(rest, size) > width + 0.01 && [...rest].length > 1) {
        const chars = [...rest];
        let k = 1;
        while (k < chars.length && m.width(chars.slice(0, k + 1).join(''), size) <= width + 0.01) k++;
        lines.push(chars.slice(0, k).join(''));
        rest = chars.slice(k).join('');
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

function baselineCentered(box, size, m) {
  return box.y + box.h / 2 + (m.capHeight * size) / 2;
}

/** Divide um código em partes pelos separadores comuns. */
export function splitGroups(value) {
  return value.trim().split(/[\s.\-/]+/).filter(Boolean);
}

function composeGroups(def, parts, m) {
  let size = def.size ?? DEFAULT_TEXT_SIZE;
  const fitsAll = (s) => parts.every((p, i) => m.width(p, s) <= def.groups[i].w);
  while (!fitsAll(size) && size > MIN_SIZE) size -= STEP;
  const items = parts.map((p, i) => {
    const g = def.groups[i];
    const w = m.width(p, size);
    return { t: 'text', text: p, x: round(g.x + (g.w - w) / 2), y: round(g.y + g.h), size };
  });
  return { items, size, overflow: !fitsAll(size), box: def.groups[0], lines: [], grouped: true };
}

function composeText(def, value, m, inset) {
  if (def.groups) {
    const parts = splitGroups(value);
    if (parts.length === def.groups.length) return composeGroups(def, parts, m);
  }
  const box = inner(def.rect, def.inset ?? inset);
  const max = def.size ?? DEFAULT_TEXT_SIZE;
  let size = max;
  let w = m.width(value, size);
  while (w > box.w && size > MIN_SIZE) {
    size = Math.max(MIN_SIZE, size - STEP);
    w = m.width(value, size);
  }
  // nunca maior que a altura disponível
  while (m.capHeight * size > box.h && size > MIN_SIZE) size -= STEP;
  const overflow = w > box.w + 0.01;
  const x = def.align === 'center' && !overflow ? box.x + (box.w - w) / 2 : box.x;
  const y = baselineCentered(box, size, m);
  const items = value ? [{ t: 'text', text: value, x: round(x), y: round(y), size, clip: overflow ? def.rect : undefined }] : [];
  return { items, size, overflow, box, lines: value ? [{ text: value, x, y }] : [] };
}

function composeArea(def, value, m, inset) {
  const box = inner(def.rect, def.inset ?? inset);
  const max = def.size ?? DEFAULT_TEXT_SIZE;
  const fits = (lines, size) => m.capHeight * size + (lines.length - 1) * size * LINE_HEIGHT + m.descent * size * 0.6 <= box.h + 0.01;
  let size = max;
  let lines = wrap(value, size, box.w, m);
  while (!fits(lines, size) && size > MIN_SIZE) {
    size = Math.max(MIN_SIZE, size - STEP);
    lines = wrap(value, size, box.w, m);
  }
  const overflow = !fits(lines, size) || lines.some((l) => m.width(l, size) > box.w + 0.01);
  const lh = size * LINE_HEIGHT;
  const blockH = m.capHeight * size + (lines.length - 1) * lh;
  // áreas baixas: centraliza; áreas altas: começa no topo
  const tall = box.h > 2.6 * lh;
  const top = tall || overflow ? box.y : box.y + Math.max(0, (box.h - blockH) / 2);
  const first = top + m.capHeight * size;
  const placed = lines.map((text, i) => {
    const w = m.width(text, size);
    const x = def.align === 'center' && !overflow ? box.x + (box.w - w) / 2 : box.x;
    return { text, x: round(x), y: round(first + i * lh) };
  });
  const items = value.trim()
    ? placed.filter((l) => l.text !== '').map((l) => ({ t: 'text', text: l.text, x: l.x, y: l.y, size, clip: overflow ? def.rect : undefined }))
    : [];
  return { items, size, overflow, box, lines: placed, lineHeight: lh, firstBaseline: first };
}

function composeBoxes(def, value, m, inset) {
  const ins = def.inset ?? inset;
  const chars = [...value];
  const bx = def.boxes;
  const n = chars.length;
  const tooMany = n > bx.length;
  let slots;
  if (!tooMany) {
    slots = bx.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
  } else {
    const x0 = bx[0].x;
    const x1 = bx[bx.length - 1].x + bx[bx.length - 1].w;
    const sw = (x1 - x0) / n;
    slots = chars.map((_, i) => ({ x: x0 + i * sw, y: bx[0].y, w: sw, h: bx[0].h }));
  }
  const zone = (s) => ({ x: s.x, y: s.y + ins.top, w: s.w, h: s.h - ins.top - ins.bottom });
  let size = def.size ?? DEFAULT_BOX_SIZE;
  const widest = Math.max(0, ...chars.map((c) => m.width(c, 1)));
  const minSlot = Math.min(...slots.map((s) => s.w));
  while (widest * size > minSlot - 1 && size > MIN_SIZE) size -= STEP;
  const z0 = zone(slots[0]);
  while (m.capHeight * size > z0.h && size > MIN_SIZE) size -= STEP;
  const items = chars.map((c, i) => {
    const z = zone(slots[i]);
    const w = m.width(c, size);
    return { t: 'text', text: c, x: round(z.x + (z.w - w) / 2), y: round(baselineCentered(z, size, m)), size };
  });
  return { items, size, overflow: tooMany && !def.spread, tooMany, slots };
}

function composeDate(def, value, m) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  const size = def.size ?? DEFAULT_TEXT_SIZE;
  const segs = def.segments;
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)];
  const items = [];
  const slots = [];
  const digitW = m.width('0', size);
  if (def.slashes) {
    // Sem barras impressas: DD/MM/AAAA contínuo, a partir do início da caixa.
    const slashW = m.width('/', size);
    const y = baselineCentered({ y: segs[0].y + 4, h: segs[0].h - 5.5 }, size, m);
    let x = segs[0].x;
    for (let i = 0; i < 8; i++) {
      if (i === 2 || i === 4) x += slashW;
      slots.push({ x, y: segs[0].y + 2, w: digitW, h: segs[0].h - 3 });
      x += digitW;
    }
    if (digits.length > 0) {
      const text = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`.replace(/\/+$/, '');
      items.push({ t: 'text', text: digits.length <= 2 ? digits : text, x: round(segs[0].x), y: round(y), size });
    }
    return { items, size, overflow: false, slots };
  }
  segs.forEach((seg, k) => {
    const text = parts[k];
    const full = '0'.repeat(seg.n);
    const fullW = m.width(full, size);
    const x0 = seg.x + (seg.w - fullW) / 2;
    const y = baselineCentered({ y: seg.y + 4, h: seg.h - 5.5 }, size, m);
    // cada dígito ocupa sua posição fixa (dígitos têm a mesma largura)
    for (let i = 0; i < seg.n; i++) slots.push({ x: x0 + i * digitW, y: seg.y + 2, w: digitW, h: seg.h - 3 });
    if (text) items.push({ t: 'text', text, x: round(x0), y: round(y), size });
  });
  return { items, size, overflow: false, slots };
}

function composeCheck(def, value, m) {
  const r = def.options[value];
  if (!r) return { items: [], size: 0, overflow: false };
  const size = Math.min(r.w, r.h) * 0.95;
  const w = m.width('X', size);
  return {
    items: [{ t: 'text', text: 'X', x: round(r.x + (r.w - w) / 2), y: round(baselineCentered(r, size, m)), size }],
    size,
    overflow: false,
  };
}

export function composeField(def, value, m, inset) {
  const v = value ?? '';
  switch (def.type) {
    case 'text': return composeText(def, v, m, inset);
    case 'area': return composeArea(def, v, m, inset);
    case 'boxes': return composeBoxes(def, v, m, inset);
    case 'date': return composeDate(def, v, m);
    case 'check': return composeCheck(def, v, m);
    default: throw new Error(`tipo de campo desconhecido: ${def.type}`);
  }
}

/**
 * Compõe o formulário inteiro.
 * @returns {{ items: any[], fields: Record<string, any> }}
 */
export function compose(form, values, m) {
  const fields = {};
  const items = [];
  for (const def of form.fields) {
    const info = composeField(def, values[def.id], m, form.inset);
    fields[def.id] = info;
    items.push(...info.items.map((it) => ({ ...it, field: def.id })));
  }
  for (const dy of form.mirrors ?? []) {
    const copy = items.filter((it) => !it.mirror).map((it) => ({
      ...it,
      y: round(it.y + dy),
      clip: it.clip ? { ...it.clip, y: it.clip.y + dy } : undefined,
      mirror: dy,
    }));
    items.push(...copy);
  }
  return { items, fields };
}
