// Auxiliares para escrever definições de formulário.
// Todas as medidas em pontos PDF, origem no canto superior esquerdo, y para baixo.

/** Caixas a partir das linhas divisórias: bounds = [x0, x1, ..., xn] → n caixas. */
export function boxes(bounds, y, h) {
  const out = [];
  for (let i = 0; i < bounds.length - 1; i++) out.push({ x: bounds[i], y, w: bounds[i + 1] - bounds[i], h });
  return out;
}

/** Data com três segmentos (DD, MM, AAAA) entre as barras: bounds = [x0, b1, b2, x3]. */
export function dateSegments(bounds, y, h) {
  const [a, b, c, d] = bounds;
  return [
    { x: a, y, w: b - a, h, n: 2 },
    { x: b, y, w: c - b, h, n: 2 },
    { x: c, y, w: d - c, h, n: 4 },
  ];
}

export const rect = (x, y, w, h) => ({ x, y, w, h });
