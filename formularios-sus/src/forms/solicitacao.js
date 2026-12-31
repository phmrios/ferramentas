// Solicitação de Exame e Procedimento do SUS: uma folha com duas vias iguais.
// O usuário preenche a via de cima; a de baixo é uma cópia (deslocamento vertical de 351 pt).
import { dateSegments, rect } from './helpers.js';

// Rótulos de 8 pt dentro da célula, no alto.
const INSET = { top: 12.5, bottom: 2.5, left: 3.4, right: 3.4 };

export const solicitacao = {
  id: 'solicitacao',
  title: 'Solicitação de Exame',
  fullTitle: 'Solicitação de Exame e Procedimento do SUS',
  template: 'solicitacao',
  width: 595.32,
  height: 841.92,
  inset: INSET,
  cover: [],
  mirrors: [351],
  fileName: (v) => ({ prefix: 'Solicitacao_Exame', name: v.paciente_nome, date: v.data_profissional }),
  fields: [
    { id: 'paciente_nome', label: 'Nome do paciente', type: 'text', rect: rect(21.3, 106.5, 390.4, 51.8), size: 11 },
    { id: 'documento', label: 'Documento de identidade', type: 'text', rect: rect(411.7, 106.5, 169.7, 51.8), size: 11 },
    { id: 'endereco', label: 'Endereço do paciente', type: 'area', rect: rect(21.3, 158.3, 560.1, 52) },
    { id: 'motivo', label: 'Motivo da solicitação', type: 'area', rect: rect(21.3, 210.3, 560.1, 51.9) },
    { id: 'exame', label: 'Exame ou procedimento solicitado', type: 'area', rect: rect(21.3, 262.2, 425.5, 31.1) },
    // Código em 4 partes (separadas por espaço, ponto, hífen ou barra): cada parte entre as barras |____|.
    // Qualquer outro formato: escrito à direita do rótulo "CÓDIGO", sem cruzar as barras.
    {
      id: 'codigo', label: 'Código', type: 'text', size: 9,
      rect: rect(484, 264.5, 95, 10), inset: { top: 0, bottom: 0, left: 0, right: 0 },
      groups: [rect(465.7, 281.5, 21.9, 8), rect(490.5, 281.5, 21.9, 8), rect(515.3, 281.5, 21.9, 8), rect(540.1, 281.5, 21.9, 8)],
    },
    { id: 'profissional', label: 'Profissional solicitante', type: 'area', rect: rect(21.3, 293.3, 163.1, 60.4), inset: { top: 17, bottom: 12, left: 3.4, right: 3.4 }, keep: true },
    // Depois do rótulo "DATA", na base da célula; sem barras impressas.
    { id: 'data_profissional', label: 'Data (profissional solicitante)', type: 'date', segments: dateSegments([47, 60.5, 74, 99], 341.7, 10.5), slashes: true, size: 9, today: true },
  ],
};
