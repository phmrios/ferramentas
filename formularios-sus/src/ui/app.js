import { compose } from '../core/compose.js';
import { validate } from '../core/validate.js';
import { fileName, todayDigits } from '../core/filename.js';
import { createHistory } from '../core/history.js';
import { initialValues, newSheet, hasPatientData, hasAnyData, normalizeInput, stripSeparators } from '../core/state.js';
import { generateVerifiedPdf } from '../pdf/generate.js';
import { createSheet, isNumericBoxes } from './sheet.js';
import { downloadPdf, printPdf } from './output.js';
import { $, confirmDialog, showDialog, toast } from './dialogs.js';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const PT_TO_PX = 96 / 72;

export function createApp({ forms, measurer, fontBytes, templates, backgrounds }) {
  const m = measurer;
  const state = {
    active: 0,
    mode: 'full',
    offset: { x: 0, y: 0 },
    zoom: 'fit',
    busy: false,
  };

  const workspace = $('#workspace');
  const tabsNav = $('#tabs');

  const tabs = forms.map((form, i) => {
    const tab = {
      form,
      values: initialValues(form),
      history: createHistory(),
      composition: null,
      warnings: [],
      lastFocus: form.fields[0].id,
    };
    const holder = document.createElement('div');
    holder.className = 'sheet-holder';
    holder.id = `panel-${form.id}`;
    holder.setAttribute('role', 'tabpanel');
    holder.setAttribute('aria-labelledby', `tab-${form.id}`);
    holder.hidden = i !== 0;
    tab.sheet = createSheet({
      form,
      background: backgrounds[form.template],
      measurer: m,
      onChange: (id, raw, opts) => change(tab, id, raw, opts),
      onFocus: (id) => { tab.lastFocus = id; tab.history.breakGroup(); },
      onAdvance: (def, dir) => advance(tab, def, dir),
      onKey: (id, el, ev) => fieldKey(tab, id, el, ev),
    });
    holder.append(tab.sheet.el);
    workspace.append(holder);
    tab.holder = holder;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab';
    btn.id = `tab-${form.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', holder.id);
    btn.innerHTML = `<span>${form.title}</span><kbd>${IS_MAC ? '⌘' : 'Ctrl+'}${i + 1}</kbd>`;
    btn.title = form.fullTitle;
    btn.addEventListener('click', () => switchTab(i));
    tabsNav.append(btn);
    tab.button = btn;
    return tab;
  });

  const current = () => tabs[state.active];

  // ---------- alterações ----------

  function cleanValue(def, raw) {
    if (def.type === 'check') return raw;
    if (def.type === 'date') return raw.replace(/\D/g, '').slice(0, 8);
    let v = normalizeInput(raw, def.type === 'area' && !def.suggestions);
    if (isNumericBoxes(def)) v = stripSeparators(v);
    return v;
  }

  function change(tab, id, raw, opts = {}) {
    const def = tab.form.fields.find((f) => f.id === id);
    const v = cleanValue(def, raw);
    if (v === tab.values[id]) {
      // o campo pode ter recebido caracteres removidos na limpeza: ressincroniza
      if (opts.fromInput) render(tab);
      return;
    }
    tab.history.record(snapshot(tab), opts.key ?? null);
    tab.values = { ...tab.values, [id]: v };
    render(tab);
  }

  function snapshot(tab) {
    const id = tab.sheet.focusedId ?? tab.lastFocus;
    return { values: tab.values, focus: id, sel: tab.sheet.selectionOf(id) };
  }

  function restore(tab, snap) {
    tab.values = snap.values;
    render(tab);
    if (snap.focus) {
      tab.sheet.focusField(snap.focus);
      const i = tab.sheet.controls[snap.focus]?.input;
      if (snap.sel && i && 'setSelectionRange' in i) i.setSelectionRange(Math.min(snap.sel[0], i.value.length), Math.min(snap.sel[1], i.value.length));
    }
  }

  function undo() {
    const tab = current();
    const snap = tab.history.undo(snapshot(tab));
    if (snap) restore(tab, snap);
  }

  function redo() {
    const tab = current();
    const snap = tab.history.redo(snapshot(tab));
    if (snap) restore(tab, snap);
  }

  function advance(tab, def, dir) {
    const ids = tab.form.fields.map((f) => f.id);
    const i = ids.indexOf(def.id) + dir;
    if (i >= 0 && i < ids.length) tab.sheet.focusField(ids[i], 'end');
  }

  function fieldKey(tab, id, el, ev) {
    const def = tab.form.fields.find((f) => f.id === id);
    // "H" ou "T" num campo de data = hoje
    if (def.type === 'date' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && /^[hHtT]$/.test(ev.key)) {
      ev.preventDefault();
      change(tab, id, todayDigits(), { key: null });
      el.setSelectionRange?.(8, 8);
      return true;
    }
    return false;
  }

  // ---------- desenho ----------

  function render(tab) {
    tab.composition = compose(tab.form, tab.values, m);
    tab.warnings = validate(tab.form, tab.values, tab.composition, m);
    tab.sheet.render(tab.composition, tab.values, new Set(tab.warnings.map((w) => w.field)));
    if (tab === current()) updateBar();
  }

  function updateBar() {
    const tab = current();
    const n = tab.warnings.length;
    const wb = $('#btn-warnings');
    wb.hidden = n === 0;
    wb.querySelector('span').textContent = n === 1 ? '1 aviso' : `${n} avisos`;
    $('#btn-undo').disabled = !tab.history.canUndo;
    $('#btn-redo').disabled = !tab.history.canRedo;
    tabs.forEach((t, i) => {
      t.button.setAttribute('aria-selected', String(i === state.active));
      t.button.tabIndex = i === state.active ? 0 : -1;
    });
    document.body.dataset.mode = state.mode;
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === state.mode)));
    $('#offset').hidden = state.mode !== 'data';
  }

  function switchTab(i) {
    if (i === state.active || !tabs[i]) return;
    tabs[state.active].holder.hidden = true;
    state.active = i;
    tabs[i].holder.hidden = false;
    applyZoom();
    render(tabs[i]);
    tabs[i].sheet.focusField(tabs[i].lastFocus);
  }

  // ---------- zoom ----------

  function fitZoom() {
    const form = current().form;
    const avail = workspace.clientWidth - 48;
    const z = avail / (form.width * PT_TO_PX);
    return Math.min(1.5, Math.max(0.5, Math.floor(z * 100) / 100));
  }

  function applyZoom() {
    const z = state.zoom === 'fit' ? fitZoom() : state.zoom;
    const s = z * PT_TO_PX;
    for (const t of tabs) {
      t.sheet.el.style.transform = `scale(${s})`;
      t.holder.style.width = `${t.form.width * s}px`;
      t.holder.style.height = `${t.form.height * s}px`;
    }
    $('#zoom-value').value = `${Math.round(z * 100)}%`;
    $('#zoom-fit').setAttribute('aria-pressed', String(state.zoom === 'fit'));
  }

  function setZoom(z) {
    state.zoom = z === 'fit' ? 'fit' : Math.min(3, Math.max(0.4, z));
    applyZoom();
  }

  function stepZoom(dir) {
    const z = state.zoom === 'fit' ? fitZoom() : state.zoom;
    const next = dir > 0 ? ZOOMS.find((v) => v > z + 0.001) ?? 3 : [...ZOOMS].reverse().find((v) => v < z - 0.001) ?? 0.4;
    setZoom(next);
  }

  // ---------- saída ----------

  async function output(action) {
    if (state.busy) return;
    const tab = current();
    if (tab.warnings.length) {
      const ok = await showDialog('#dlg-warnings', { list: tab.warnings, action });
      if (ok !== 'continue') return;
    }
    state.busy = true;
    document.body.classList.add('busy');
    try {
      const bytes = await generateVerifiedPdf({
        form: tab.form,
        composition: tab.composition,
        fontBytes,
        templateBytes: templates[tab.form.template],
        mode: state.mode,
        offsetMm: state.offset,
      });
      const name = fileName(tab.form.fileName(tab.values));
      if (action === 'print') {
        const r = await printPdf(bytes);
        if (r === 'tab') toast('O navegador não imprimiu direto: o PDF foi aberto em outra aba. Imprima por lá em tamanho real (100%).');
        else if (r === 'blocked') toast('O navegador bloqueou a impressão e a nova aba. Use Exportar PDF e imprima o arquivo.', 'error');
      } else {
        downloadPdf(bytes, name);
        toast(`PDF salvo: ${name}`);
      }
    } catch (e) {
      console.error(e);
      toast(`Não foi possível gerar o PDF (${e.message}). Nenhum arquivo foi entregue.`, 'error');
    } finally {
      state.busy = false;
      document.body.classList.remove('busy');
    }
  }

  async function newForm() {
    const tab = current();
    const hasPatient = hasPatientData(tab.form, tab.values);
    const hasAny = hasAnyData(tab.form, tab.values);
    let choice = 'keep';
    if (hasAny) {
      choice = await confirmDialog('#dlg-new', { hasPatient });
      if (!choice || choice === 'cancel') return;
    }
    tab.history.record(snapshot(tab), null);
    tab.values = newSheet(tab.form, tab.values, choice !== 'all');
    render(tab);
    const first = tab.form.fields.find((f) => !f.keep && tab.values[f.id] === '') ?? tab.form.fields[0];
    tab.sheet.focusField(first.id, 'end');
    toast(choice === 'all' ? 'Formulário limpo.' : 'Nova ficha: dados do paciente apagados; profissional mantido.');
  }

  async function showWarnings() {
    const tab = current();
    const r = await showDialog('#dlg-warnings', { list: tab.warnings, action: null });
    if (r && r.startsWith('field:')) tab.sheet.focusField(r.slice(6), 'end');
  }

  // ---------- barra e atalhos ----------

  $('#btn-export').addEventListener('click', () => output('download'));
  $('#btn-print').addEventListener('click', () => output('print'));
  $('#btn-new').addEventListener('click', newForm);
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-redo').addEventListener('click', redo);
  $('#btn-warnings').addEventListener('click', showWarnings);
  $('#btn-help').addEventListener('click', () => showDialog('#dlg-help', {}));
  $('#zoom-in').addEventListener('click', () => stepZoom(1));
  $('#zoom-out').addEventListener('click', () => stepZoom(-1));
  $('#zoom-fit').addEventListener('click', () => setZoom('fit'));
  $('#zoom-value').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (Number.isFinite(v) && v > 0) setZoom(v / 100);
    else applyZoom();
  });
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    state.mode = b.dataset.mode;
    updateBar();
  }));
  for (const axis of ['x', 'y']) {
    $(`#offset-${axis}`).addEventListener('input', (e) => {
      const v = parseFloat(String(e.target.value).replace(',', '.'));
      state.offset[axis] = Number.isFinite(v) ? Math.max(-10, Math.min(10, v)) : 0;
    });
  }
  tabsNav.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const i = (state.active + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      switchTab(i);
      tabs[i].button.focus();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const mod = IS_MAC ? e.metaKey : e.ctrlKey;
    const k = e.key.toLowerCase();
    if (mod && !e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); switchTab(Number(e.key) - 1); return; }
    if (mod && e.shiftKey && k === 'e') { e.preventDefault(); output('download'); return; }
    if (mod && !e.shiftKey && k === 'p') { e.preventDefault(); output('print'); return; }
    if ((mod && e.shiftKey && k === 'n') || (e.altKey && e.shiftKey && (k === 'n' || e.code === 'KeyN'))) { e.preventDefault(); newForm(); return; }
    if (mod && !e.shiftKey && k === 'z') { e.preventDefault(); undo(); return; }
    if ((mod && e.shiftKey && k === 'z') || (!IS_MAC && e.ctrlKey && k === 'y')) { e.preventDefault(); redo(); return; }
    if (mod && (e.key === '+' || e.key === '=')) { e.preventDefault(); stepZoom(1); return; }
    if (mod && e.key === '-') { e.preventDefault(); stepZoom(-1); return; }
    if (mod && e.key === '0') { e.preventDefault(); setZoom(1); return; }
  }, true);

  // Desfazer pelo menu do navegador também passa pelo histórico do app.
  window.addEventListener('beforeinput', (e) => {
    if (e.inputType === 'historyUndo') { e.preventDefault(); undo(); }
    if (e.inputType === 'historyRedo') { e.preventDefault(); redo(); }
  }, true);

  window.addEventListener('beforeunload', (e) => {
    if (tabs.some((t) => hasAnyData(t.form, t.values))) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  window.addEventListener('resize', () => { if (state.zoom === 'fit') applyZoom(); });

  // ---------- ajuda ----------
  const K = IS_MAC ? '⌘' : 'Ctrl+';
  const keys = [
    ['Trocar de formulário', `${K}1 / ${K}2`],
    ['Próximo / anterior campo', 'Tab / Shift+Tab (Enter também avança)'],
    ['Nova linha em campo de texto longo', 'Enter'],
    ['Data de hoje (em campo de data)', 'H'],
    ['Sexo', 'M / F (Espaço alterna, Delete limpa)'],
    ['Exportar PDF', `${K}Shift+E`],
    ['Imprimir', `${K}P`],
    ['Nova ficha', `${K}Shift+N ou Alt+Shift+N`],
    ['Desfazer / refazer', `${K}Z / ${K}Shift+Z`],
    ['Zoom + / − / 100%', `${K}+ / ${K}− / ${K}0`],
  ];
  $('#help-keys').innerHTML = keys.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');

  // ---------- início ----------
  applyZoom();
  tabs.forEach(render);
  updateBar();
  tabs[0].sheet.focusField(tabs[0].form.fields[0].id, 'end');

  // Só para inspeção nos testes automatizados.
  window.__sus = {
    get active() { return state.active; },
    get mode() { return state.mode; },
    tabs: () => tabs.map((t) => ({ id: t.form.id, values: { ...t.values }, warnings: t.warnings, items: t.composition.items })),
    setValues(formId, values) {
      const t = tabs.find((x) => x.form.id === formId);
      t.history.record(snapshot(t), null);
      t.values = { ...t.values, ...values };
      render(t);
    },
    async pdf(mode = state.mode) {
      const t = current();
      return generateVerifiedPdf({ form: t.form, composition: t.composition, fontBytes, templateBytes: templates[t.form.template], mode, offsetMm: state.offset });
    },
    fileName: () => fileName(current().form.fileName(current().values)),
  };
  document.documentElement.dataset.ready = 'true';
}
