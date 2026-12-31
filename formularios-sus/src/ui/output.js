// Baixar e imprimir. A impressão usa o mesmo PDF da exportação, nunca a página HTML.

const REVOKE_MS = 60_000;

function blobUrl(bytes) {
  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
}

export function downloadPdf(bytes, name) {
  const url = blobUrl(bytes);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}

/** @returns {Promise<'printed'|'tab'|'blocked'>} */
export function printPdf(bytes) {
  const url = blobUrl(bytes);
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
  const fallback = () => (window.open(url, '_blank') ? 'tab' : 'blocked');
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.className = 'print-frame';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    let done = false;
    const finish = (r) => {
      if (done) return;
      done = true;
      setTimeout(() => frame.remove(), REVOKE_MS);
      resolve(r);
    };
    frame.addEventListener('load', () => {
      setTimeout(() => {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
          finish('printed');
        } catch {
          finish(fallback());
        }
      }, 300);
    });
    // Se o visualizador de PDF embutido não carregar, abre em outra aba.
    setTimeout(() => finish(fallback()), 8000);
    frame.src = url;
    document.body.append(frame);
  });
}
