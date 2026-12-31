// Medidor de texto baseado nas tabelas da própria fonte (fontkit).
// É o mesmo na tela e no PDF: o PDF desenha os glifos com os avanços da fonte, sem kerning,
// e a tela usa `font-kerning: none`. Assim as larguras coincidem.

export const FONT_FAMILY = 'FormSUS';

/** @param {any} font fonte do fontkit (fontkit.create(bytes)) */
export function createMeasurer(font) {
  const upem = font.unitsPerEm;
  const cache = new Map();
  const advance = (ch) => {
    let a = cache.get(ch);
    if (a === undefined) {
      const glyph = font.glyphForCodePoint(ch.codePointAt(0));
      a = { w: glyph.advanceWidth / upem, missing: glyph.id === 0 };
      cache.set(ch, a);
    }
    return a;
  };
  return {
    ascent: font.ascent / upem,
    descent: Math.abs(font.descent) / upem,
    capHeight: (font.capHeight || font.ascent * 0.72) / upem,
    /** largura em pt de `text` no tamanho `size` */
    width(text, size) {
      let w = 0;
      for (const ch of text) w += advance(ch).w;
      return w * size;
    },
    /** caracteres que a fonte não tem */
    missing(text) {
      const out = new Set();
      for (const ch of text) if (ch !== '\n' && advance(ch).missing) out.add(ch);
      return [...out];
    },
  };
}
