export const $ = (s) => document.querySelector(s);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Abre um <dialog> e devolve o returnValue ao fechar (Esc = ''). */
function open(dlg) {
  return new Promise((resolve) => {
    dlg.returnValue = '';
    dlg.addEventListener('close', () => resolve(dlg.returnValue), { once: true });
    dlg.showModal();
    const auto = dlg.querySelector('[autofocus]') ?? dlg.querySelector('button');
    auto?.focus();
  });
}

export function showDialog(sel, data) {
  const dlg = $(sel);
  if (sel === '#dlg-warnings') {
    const ul = dlg.querySelector('.warn-list');
    ul.innerHTML = data.list.map((w) => `<li><button type="submit" value="field:${esc(w.field)}" class="link"><strong>${esc(w.label)}</strong>: ${esc(w.message)}</button></li>`).join('');
    const going = data.action === 'print' ? 'Imprimir assim mesmo' : 'Exportar assim mesmo';
    dlg.querySelector('.continue').hidden = !data.action;
    dlg.querySelector('.continue').textContent = going;
    dlg.querySelector('.back').textContent = data.action ? 'Voltar à edição' : 'Fechar';
    dlg.querySelector('.intro').textContent = data.action
      ? 'Os avisos abaixo não impedem nada. Confira se está tudo certo antes de continuar.'
      : 'Os avisos não impedem nada. Clique em um aviso para ir ao campo.';
  }
  return open(dlg);
}

export function confirmDialog(sel, data) {
  const dlg = $(sel);
  dlg.querySelector('.keep').hidden = false;
  dlg.querySelector('.intro').textContent = data.hasPatient
    ? 'Os dados do paciente serão apagados. Os dados do profissional e do estabelecimento continuam preenchidos.'
    : 'O formulário só tem dados do profissional e do estabelecimento.';
  return open(dlg);
}

let toastTimer;
export function toast(message, kind = 'info') {
  const el = $('#toast');
  el.textContent = message;
  el.dataset.kind = kind;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, kind === 'error' ? 9000 : 5000);
}
