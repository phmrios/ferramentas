import { todayDigits } from './filename.js';

/** Valores iniciais de um formulário: tudo vazio, datas de "hoje" preenchidas. */
export function initialValues(form, now = new Date()) {
  const v = {};
  for (const def of form.fields) v[def.id] = def.today ? todayDigits(now) : '';
  return v;
}

/** Nova ficha: limpa o paciente; mantém campos `keep` (profissional, estabelecimento) se keepProfessional. */
export function newSheet(form, values, keepProfessional, now = new Date()) {
  const fresh = initialValues(form, now);
  if (!keepProfessional) return fresh;
  for (const def of form.fields) if (def.keep) fresh[def.id] = values[def.id];
  return fresh;
}

/** Há dados do paciente (algo além do que vem pronto ou do que é mantido)? */
export function hasPatientData(form, values, now = new Date()) {
  const init = initialValues(form, now);
  return form.fields.some((def) => !def.keep && (values[def.id] ?? '') !== init[def.id]);
}

export function hasAnyData(form, values, now = new Date()) {
  const init = initialValues(form, now);
  return form.fields.some((def) => (values[def.id] ?? '') !== init[def.id]);
}

/** Normaliza o que foi digitado ou colado: maiúsculas, sem caracteres de controle. */
export function normalizeInput(text, multiline) {
  let t = text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, '');
  t = t.replace(/\t/g, ' ').replace(/\u00A0/g, ' ');
  t = multiline ? t.replace(/[\u2028\u2029]/g, '\n') : t.replace(/[\n\u2028\u2029]/g, ' ');
  // eslint-disable-next-line no-control-regex
  t = t.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '');
  return t.toLocaleUpperCase('pt-BR');
}

/** Campos numéricos em caixas: remove separadores comuns de números colados (espaço, ponto, hífen, barra, parênteses). */
export function stripSeparators(text) {
  return text.replace(/[\s.\-/()]/g, '');
}
