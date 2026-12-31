// Folha na tela: fundo (SVG do modelo), camada de tinta (SVG com a composição) e campos editáveis por cima.
// Unidade interna = 1 pt; a folha inteira é escalada com transform.

const SVG_NS = 'http://www.w3.org/2000/svg';
const NUMERIC_CHECKS = new Set(['cns', 'cnes', 'sigtap', 'cep', 'ddd', 'phone', 'ibge']);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const px = (v) => `${Math.round(v * 1000) / 1000}px`;

function place(el, r) {
  el.style.left = px(r.x);
  el.style.top = px(r.y);
  el.style.width = px(r.w);
  el.style.height = px(r.h);
}

function union(rects) {
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Retângulo "clicável" de cada campo (a moldura inteira, inclusive o rótulo). */
export function frameOf(def) {
  switch (def.type) {
    case 'boxes': return union(def.boxes);
    case 'date': return union(def.segments);
    case 'check': return union(Object.values(def.options));
    default: return def.groups ? union([def.rect, ...def.groups]) : def.rect;
  }
}

export function isNumericBoxes(def) {
  return def.type === 'boxes' && NUMERIC_CHECKS.has(def.check);
}

/**
 * @param {object} o
 * @param {object} o.form
 * @param {string} o.background URL do SVG de fundo
 * @param {object} o.measurer
 * @param {(id: string, value: string, opts?: object) => void} o.onChange
 * @param {(id: string) => void} o.onFocus
 * @param {(def: object, dir: 1|-1) => void} o.onAdvance
 * @param {(id: string, el: HTMLElement, ev: KeyboardEvent) => boolean} o.onKey retorna true se tratou
 */
export function createSheet({ form, background, measurer: m, onChange, onFocus, onAdvance, onKey }) {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.style.width = px(form.width);
  el.style.height = px(form.height);
  el.dataset.form = form.id;

  const bg = document.createElement('img');
  bg.className = 'sheet-bg';
  bg.alt = '';
  bg.src = background;
  bg.draggable = false;
  el.append(bg);

  const ink = document.createElementNS(SVG_NS, 'svg');
  ink.setAttribute('class', 'sheet-ink');
  ink.setAttribute('viewBox', `0 0 ${form.width} ${form.height}`);
  ink.setAttribute('width', form.width);
  ink.setAttribute('height', form.height);
  ink.setAttribute('aria-hidden', 'true');
  el.append(ink);

  const layer = document.createElement('div');
  layer.className = 'sheet-fields';
  el.append(layer);

  const datalists = document.createElement('div');
  datalists.hidden = true;
  el.append(datalists);

  /** @type {Record<string, {def: any, input: HTMLElement, frames: HTMLElement[]}>} */
  const controls = {};
  let focusedId = null;
  let lastComposition = null;

  const focusField = (id, caretAt) => {
    const c = controls[id];
    if (!c) return;
    c.input.focus({ preventScroll: false });
    if (caretAt !== undefined && 'setSelectionRange' in c.input) {
      const pos = caretAt === 'end' ? c.input.value.length : Math.min(caretAt, c.input.value.length);
      c.input.setSelectionRange(pos, pos);
    }
    updateCaret();
  };

  const slotIndexAt = (def, x) => {
    const info = lastComposition?.fields[def.id];
    const slots = info?.slots ?? [];
    for (let i = 0; i < slots.length; i++) if (x < slots[i].x + slots[i].w) return i;
    return slots.length;
  };

  // Converte coordenadas do mouse para pt da folha.
  const toSheet = (ev) => {
    const r = el.getBoundingClientRect();
    const s = r.width / form.width;
    return { x: (ev.clientX - r.left) / s, y: (ev.clientY - r.top) / s };
  };

  for (const def of form.fields) {
    const frame = frameOf(def);
    const frames = [];
    const dys = [0, ...(form.mirrors ?? [])];
    for (const dy of dys) {
      const hit = document.createElement('div');
      hit.className = dy ? 'field-frame mirror' : 'field-frame';
      hit.dataset.field = def.id;
      place(hit, { ...frame, y: frame.y + dy });
      hit.title = dy ? `${def.label} (cópia da via de cima)` : def.label;
      hit.addEventListener('mousedown', (ev) => {
        if (ev.target !== hit) return;
        ev.preventDefault();
        if (def.type === 'check') {
          const p = toSheet(ev);
          const opt = Object.entries(def.options).find(([, r]) => p.x >= r.x - 2 && p.x <= r.x + r.w + 2 && p.y - dy >= r.y - 3 && p.y - dy <= r.y + r.h + 3);
          controls[def.id].input.focus();
          if (opt) onChange(def.id, lastValues()[def.id] === opt[0] ? '' : opt[0], { key: null });
          return;
        }
        if (def.type === 'boxes' || def.type === 'date') {
          focusField(def.id, slotIndexAt(def, toSheet(ev).x));
          return;
        }
        focusField(def.id, 'end');
      });
      layer.append(hit);
      frames.push(hit);
    }

    let input;
    if (def.type === 'check') {
      input = document.createElement('div');
      input.tabIndex = 0;
      input.setAttribute('role', 'radiogroup');
      input.className = 'field-check';
      place(input, frame);
      input.addEventListener('keydown', (ev) => {
        const k = ev.key.toUpperCase();
        let v = null;
        if (k === 'M' || k === 'F') v = k;
        else if (ev.key === ' ') v = { '': 'M', M: 'F', F: '' }[lastValues()[def.id] ?? ''];
        else if (ev.key === 'Backspace' || ev.key === 'Delete') v = '';
        if (v !== null) {
          ev.preventDefault();
          onChange(def.id, v, { key: null });
        }
      });
      input.addEventListener('mousedown', (ev) => {
        const p = toSheet(ev);
        const opt = Object.entries(def.options).find(([, r]) => p.x >= r.x - 2 && p.x <= r.x + r.w + 2);
        if (opt) {
          ev.preventDefault();
          input.focus();
          onChange(def.id, lastValues()[def.id] === opt[0] ? '' : opt[0], { key: null });
        }
      });
    } else if (def.type === 'area' && !def.suggestions) {
      input = document.createElement('textarea');
      input.rows = 1;
      input.className = 'field-input field-area';
    } else {
      input = document.createElement('input');
      input.type = 'text';
      input.className = def.type === 'boxes' || def.type === 'date' ? 'field-input field-slots' : 'field-input field-text';
      if (def.type === 'date') input.inputMode = 'numeric';
      if (isNumericBoxes(def)) input.inputMode = 'numeric';
      if (def.suggestions) {
        const list = document.createElement('datalist');
        list.id = `dl-${form.id}-${def.id}`;
        list.innerHTML = def.suggestions.map((s) => `<option value="${esc(s)}"></option>`).join('');
        datalists.append(list);
        input.setAttribute('list', list.id);
      }
    }
    input.dataset.field = def.id;
    input.setAttribute('aria-label', def.label);
    if (input.tagName !== 'DIV') {
      input.spellcheck = def.type === 'text' || def.type === 'area';
      input.lang = 'pt-BR';
      input.autocomplete = 'off';
      input.setAttribute('autocapitalize', 'characters');
    }
    if (def.type === 'boxes' || def.type === 'date') place(input, frame);

    input.addEventListener('focus', () => {
      focusedId = def.id;
      frames.forEach((f) => f.classList.add('focused'));
      onFocus(def.id);
      updateCaret();
    });
    input.addEventListener('blur', () => {
      if (focusedId === def.id) focusedId = null;
      frames.forEach((f) => f.classList.remove('focused'));
      updateCaret();
    });
    if (input.tagName !== 'DIV') {
      input.addEventListener('input', (ev) => {
        if (ev.isComposing) return;
        onChange(def.id, input.value, { key: def.id, fromInput: true });
      });
      input.addEventListener('compositionend', () => onChange(def.id, input.value, { key: def.id, fromInput: true }));
      for (const evName of ['keyup', 'click', 'select']) input.addEventListener(evName, updateCaret);
    }
    input.addEventListener('keydown', (ev) => {
      if (onKey(def.id, input, ev)) return;
      if (ev.key === 'Enter' && input.tagName === 'INPUT' && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
        ev.preventDefault();
        onAdvance(def, ev.shiftKey ? -1 : 1);
      }
    });
    layer.append(input);
    controls[def.id] = { def, input, frames };
  }

  document.addEventListener('selectionchange', () => {
    if (focusedId && document.activeElement === controls[focusedId]?.input) updateCaret();
  });

  let valuesRef = {};
  const lastValues = () => valuesRef;

  function updateCaret() {
    const old = ink.querySelector('.caret-slot');
    old?.remove();
    if (!focusedId || !lastComposition) return;
    const c = controls[focusedId];
    if (!c || (c.def.type !== 'boxes' && c.def.type !== 'date')) return;
    const slots = lastComposition.fields[focusedId]?.slots ?? [];
    if (!slots.length) return;
    const pos = c.input.selectionStart ?? 0;
    const end = c.input.selectionEnd ?? pos;
    const a = Math.min(pos, slots.length - 1);
    const b = Math.max(a, Math.min(end, slots.length) - 1);
    const r = end > pos ? union(slots.slice(a, b + 1)) : slots[a];
    const rectEl = document.createElementNS(SVG_NS, 'rect');
    rectEl.setAttribute('class', 'caret-slot');
    rectEl.setAttribute('x', r.x + 0.6);
    rectEl.setAttribute('y', r.y + 0.6);
    rectEl.setAttribute('width', Math.max(1, r.w - 1.2));
    rectEl.setAttribute('height', Math.max(1, r.h - 1.2));
    rectEl.setAttribute('rx', 1.2);
    ink.prepend(rectEl);
  }

  /** Desenha a composição e sincroniza os campos com os valores. */
  function render(composition, values, warnedIds) {
    lastComposition = composition;
    valuesRef = values;
    let clipN = 0;
    const defs = [];
    const parts = [];
    for (const c of form.cover ?? []) parts.push(`<rect class="cover" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`);
    for (const it of composition.items) {
      if (it.t !== 'text') continue;
      let clipAttr = '';
      if (it.clip) {
        const id = `clip-${form.id}-${clipN++}`;
        defs.push(`<clipPath id="${id}"><rect x="${it.clip.x}" y="${it.clip.y}" width="${it.clip.w}" height="${it.clip.h}"/></clipPath>`);
        clipAttr = ` clip-path="url(#${id})"`;
      }
      parts.push(`<text x="${it.x}" y="${it.y}" font-size="${it.size}"${clipAttr}${it.mirror ? ' class="mirror"' : ''}>${esc(it.text)}</text>`);
    }
    ink.innerHTML = `<defs>${defs.join('')}</defs>${parts.join('')}`;

    for (const [id, c] of Object.entries(controls)) {
      const { def, input, frames } = c;
      const info = composition.fields[id];
      const v = values[id] ?? '';
      if (input.tagName !== 'DIV' && input.value !== v) {
        const focused = document.activeElement === input;
        const s = input.selectionStart;
        const e = input.selectionEnd;
        input.value = v;
        if (focused && s !== null) input.setSelectionRange(Math.min(s, v.length), Math.min(e, v.length));
      }
      if (def.type === 'check') input.setAttribute('aria-label', `${def.label}: ${v === 'M' ? 'masculino' : v === 'F' ? 'feminino' : 'não marcado'}`);
      if (def.type === 'text' && !info.grouped) {
        place(input, info.box);
        input.style.fontSize = px(info.size);
        input.style.lineHeight = px(info.box.h);
        input.style.textAlign = def.align === 'center' && !info.overflow ? 'center' : 'left';
      } else if (def.type === 'text' && info.grouped) {
        place(input, union(def.groups));
        input.style.fontSize = px(info.size);
        input.style.lineHeight = px(info.box.h);
        input.style.textAlign = 'left';
      } else if (def.type === 'area') {
        const lh = info.lineHeight;
        const size = info.size;
        // primeira linha de base do textarea = topo + (lh - (asc+desc)·size)/2 + asc·size
        const natural = (lh - (m.ascent + m.descent) * size) / 2 + m.ascent * size;
        const top = info.firstBaseline - natural;
        const bottom = info.box.y + info.box.h;
        place(input, { x: info.box.x, y: top, w: info.box.w, h: Math.max(lh, bottom - top) });
        input.style.fontSize = px(size);
        input.style.lineHeight = px(lh);
        input.style.textAlign = def.align === 'center' && !info.overflow ? 'center' : 'left';
      }
      const warned = warnedIds.has(id);
      frames.forEach((f) => f.classList.toggle('warn', warned));
    }
    updateCaret();
  }

  return {
    el,
    render,
    focusField,
    get focusedId() { return focusedId; },
    controls,
    selectionOf(id) {
      const i = controls[id]?.input;
      return i && 'selectionStart' in i ? [i.selectionStart, i.selectionEnd] : null;
    },
  };
}
