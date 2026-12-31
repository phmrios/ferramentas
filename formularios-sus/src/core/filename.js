import { isValidDateDigits } from './validate.js';

export function todayDigits(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(now.getDate())}${p(now.getMonth() + 1)}${now.getFullYear()}`;
}

function cleanName(name) {
  return (name ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('_');
}

/** APAC_Nome_Do_Paciente_DD-MM-AAAA.pdf (sem acentos, até 80 caracteres antes da extensão). */
export function fileName({ prefix, name, date }, now = new Date()) {
  const d = isValidDateDigits(date ?? '') ? date : todayDigits(now);
  const datePart = `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}`;
  const n = cleanName(name);
  let base = n ? `${prefix}_${n}_${datePart}` : `${prefix}_${datePart}`;
  if (base.length > 80) {
    const room = 80 - prefix.length - datePart.length - 2;
    base = `${prefix}_${n.slice(0, room).replace(/_+$/, '')}_${datePart}`;
  }
  return `${base}.pdf`;
}
