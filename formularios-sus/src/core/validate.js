// Validações: só avisam, nunca bloqueiam.

const UFS = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));
const onlyDigits = (s) => /^\d+$/.test(s);

/** Cartão Nacional de Saúde: 15 dígitos com dígito verificador (definitivo 1/2, provisório 7/8/9). */
export function isValidCNS(cns) {
  if (!/^\d{15}$/.test(cns)) return false;
  const first = cns[0];
  if (first === '1' || first === '2') {
    const pis = cns.slice(0, 11);
    let sum = 0;
    for (let i = 0; i < 11; i++) sum += Number(pis[i]) * (15 - i);
    let dv = 11 - (sum % 11);
    if (dv === 11) dv = 0;
    let expected;
    if (dv === 10) {
      sum += 2;
      dv = 11 - (sum % 11);
      expected = `${pis}001${dv}`;
    } else {
      expected = `${pis}000${dv}`;
    }
    return expected === cns;
  }
  if (first === '7' || first === '8' || first === '9') {
    let sum = 0;
    for (let i = 0; i < 15; i++) sum += Number(cns[i]) * (15 - i);
    return sum % 11 === 0;
  }
  return false;
}

/** Data a partir de dígitos DDMMAAAA. */
export function isValidDateDigits(d) {
  if (!/^\d{8}$/.test(d)) return false;
  const day = Number(d.slice(0, 2));
  const month = Number(d.slice(2, 4));
  const year = Number(d.slice(4));
  if (year < 1880 || year > 2200 || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(year, month, 0).getDate();
}

const CHECKS = {
  cns: (v) => (isValidCNS(v) ? null : onlyDigits(v) && v.length === 15 ? 'CNS com dígito verificador inválido' : 'CNS deve ter 15 dígitos'),
  cnes: (v) => (/^\d{7}$/.test(v) ? null : 'CNES deve ter 7 dígitos'),
  sigtap: (v) => (/^\d{10}$/.test(v) ? null : 'código de procedimento (SIGTAP) deve ter 10 dígitos'),
  cep: (v) => (/^\d{8}$/.test(v) ? null : 'CEP deve ter 8 dígitos'),
  ddd: (v) => (/^\d{2}$/.test(v) ? null : 'DDD deve ter 2 dígitos'),
  phone: (v) => (/^\d{8,9}$/.test(v) ? null : 'telefone deve ter 8 ou 9 dígitos'),
  ibge: (v) => (/^\d{7}$/.test(v) ? null : 'código IBGE deve ter 7 dígitos'),
  uf: (v) => (UFS.has(v) ? null : 'UF desconhecida'),
  cid: (v) => (/^[A-Z]\d{2}(\.?\d)?$/.test(v) ? null : 'CID-10 fora do formato (ex.: J45 ou J45.0)'),
};

/**
 * @returns {{ field: string, label: string, message: string }[]}
 */
export function validate(form, values, composition, m) {
  const out = [];
  const add = (def, message) => out.push({ field: def.id, label: def.label, message });
  for (const def of form.fields) {
    const v = (values[def.id] ?? '').trim();
    const info = composition.fields[def.id];
    if (!v) continue;
    if (def.type === 'date') {
      if (v.length < 8) add(def, 'data incompleta');
      else if (!isValidDateDigits(v)) add(def, 'data impossível');
    }
    if (def.check && CHECKS[def.check]) {
      const msg = CHECKS[def.check](v);
      if (msg) add(def, msg);
    }
    if (def.type === 'boxes' && info.overflow) add(def, `${[...v].length} caracteres para ${def.boxes.length} caixas`);
    if ((def.type === 'text' || def.type === 'area') && info.overflow) add(def, 'o texto não cabe nem com a menor fonte (6 pt) e será cortado');
    const missing = m.missing(v);
    if (missing.length) add(def, `caracteres que a fonte não tem: ${missing.join(' ')}`);
  }
  return out;
}
