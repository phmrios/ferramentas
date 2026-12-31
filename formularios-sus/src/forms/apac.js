// APAC: Laudo de Solicitação / Autorização de Procedimentos Ambulatoriais.
// Coordenadas extraídas do PDF-modelo com scripts/extrair-geometria.mjs e revisadas.
import { boxes, dateSegments, rect } from './helpers.js';

// Os rótulos ficam sobre a borda superior de cada moldura (tamanho 6 pt).
const INSET = { top: 4, bottom: 1.5, left: 2.5, right: 2.5 };
// Caixas com rótulo impresso dentro ("DDD", "Nº DO TELEFONE", UF, CEP): os caracteres ficam abaixo dele.
const LOW = { top: 8.3, bottom: 0.8, left: 0, right: 0 };

const secY = [330.8, 357.2, 383.6, 410, 436.5];
const secCode = [32.5, 50.5, 68.5, 86.5, 104.5, 122.5, 140.5, 158.5, 176.4, 194.4, 211.3];

const secundarios = secY.flatMap((y, i) => [
  { id: `sec${i + 1}_codigo`, label: `Código do procedimento secundário ${i + 1}`, type: 'boxes', boxes: boxes(secCode, y, 20.4), check: 'sigtap' },
  { id: `sec${i + 1}_nome`, label: `Nome do procedimento secundário ${i + 1}`, type: 'area', rect: rect(215.8, y, 292.4, 20.4), size: 9 },
  { id: `sec${i + 1}_qtde`, label: `Quantidade do procedimento secundário ${i + 1}`, type: 'text', rect: rect(512.7, y, 49.4, 20.4), align: 'center' },
]);

export const apac = {
  id: 'apac',
  title: 'APAC',
  fullTitle: 'APAC: Laudo de Solicitação / Autorização',
  template: 'apac',
  width: 595,
  height: 842,
  inset: INSET,
  // "pg. 1/2": o formulário tem uma página só.
  cover: [rect(541.5, 53, 23.5, 10)],
  fileName: (v) => ({ prefix: 'APAC', name: v.paciente_nome, date: v.data_solicitacao }),
  fields: [
    // Estabelecimento solicitante
    { id: 'estab_nome', label: 'Nome do estabelecimento solicitante', type: 'text', rect: rect(32.5, 87.9, 421.7, 18.2), keep: true },
    { id: 'estab_cnes', label: 'CNES do estabelecimento solicitante', type: 'boxes', boxes: boxes([459.8, 474.4, 489, 503.7, 518.3, 532.9, 547.5, 562.1], 87.9, 18.2), check: 'cnes', keep: true },

    // Paciente
    { id: 'paciente_nome', label: 'Nome do paciente', type: 'text', rect: rect(32.5, 129, 439.1, 18) },
    { id: 'prontuario', label: 'Nº do prontuário', type: 'text', rect: rect(476.1, 129, 85.4, 18) },
    { id: 'paciente_cns', label: 'CNS do paciente', type: 'boxes', boxes: boxes([32.5, 49.9, 67.6, 85.3, 103, 120.8, 138.5, 156.2, 173.9, 191.6, 209.3, 227.1, 244.8, 262.4, 280.1, 298.4], 152.5, 18), check: 'cns' },
    { id: 'nascimento', label: 'Data de nascimento', type: 'date', segments: dateSegments([301.2, 330.5, 353.5, 388.9], 152.5, 18) },
    { id: 'sexo', label: 'Sexo', type: 'check', options: { M: rect(410.5, 156.3, 12, 10.5), F: rect(440.1, 156.3, 10.8, 10.5) } },
    { id: 'raca_cor', label: 'Raça/cor', type: 'area', rect: rect(456.7, 152.6, 44.7, 17.9), size: 8, suggestions: ['BRANCA', 'PRETA', 'PARDA', 'AMARELA', 'INDÍGENA', 'SEM INFORMAÇÃO'] },
    { id: 'etnia', label: 'Etnia', type: 'area', rect: rect(503.7, 152.6, 58.4, 17.9), size: 8 },
    { id: 'mae', label: 'Nome da mãe', type: 'text', rect: rect(32.5, 176, 367.2, 18) },
    { id: 'cel_ddd', label: 'DDD do telefone celular', type: 'boxes', boxes: boxes([404.2, 419.9, 435.7], 176, 18), check: 'ddd', inset: LOW },
    { id: 'cel_numero', label: 'Nº do telefone celular', type: 'boxes', boxes: boxes([435.7, 451.4, 467.1, 482.8, 498.6, 514.3, 530.1, 545.8, 561.5], 176, 18), spread: true, check: 'phone', inset: LOW },
    { id: 'responsavel', label: 'Nome do responsável', type: 'text', rect: rect(32.2, 200.7, 367.2, 18) },
    { id: 'tel_ddd', label: 'DDD do telefone de contato', type: 'boxes', boxes: boxes([403.9, 419.6, 435.4], 200.7, 18), check: 'ddd', inset: LOW },
    { id: 'tel_numero', label: 'Nº do telefone de contato', type: 'boxes', boxes: boxes([435.4, 451.1, 466.8, 482.5, 498.3, 514, 529.8, 545.5, 561.3], 200.7, 18), spread: true, check: 'phone', inset: LOW },
    { id: 'endereco', label: 'Endereço', type: 'text', rect: rect(32.5, 223, 529, 17.9) },
    { id: 'municipio', label: 'Município de residência', type: 'text', rect: rect(32.5, 246.2, 322.2, 17.9) },
    { id: 'ibge', label: 'Código IBGE do município', type: 'text', rect: rect(354.7, 246.2, 81.2, 17.9), align: 'center', check: 'ibge' },
    { id: 'uf', label: 'UF', type: 'boxes', boxes: boxes([435.9, 452.7, 469.5], 246.2, 17.9), check: 'uf', inset: LOW },
    { id: 'cep', label: 'CEP', type: 'boxes', boxes: boxes([469.5, 481.5, 492.7, 504, 515.1, 526.3, 538.3, 549.5, 561.5], 246.2, 17.9), check: 'cep', inset: LOW },

    // Procedimento principal
    { id: 'proc_codigo', label: 'Código do procedimento principal', type: 'boxes', boxes: boxes([32.5, 49.4, 66.2, 83.1, 100, 116.8, 133.7, 150.6, 167.4, 184.3, 201.2], 286.8, 20.5), check: 'sigtap' },
    { id: 'proc_servico', label: 'Serviço', type: 'boxes', boxes: boxes([204.8, 220.3, 235.8, 251.2], 286.8, 20.5) },
    { id: 'proc_class', label: 'Classificação', type: 'boxes', boxes: boxes([253.1, 268.6, 284.1, 299.6], 286.8, 20.5) },
    { id: 'proc_nome', label: 'Nome do procedimento principal', type: 'area', rect: rect(303.5, 286.8, 204.7, 20.5), size: 9 },
    { id: 'proc_qtde', label: 'Quantidade do procedimento principal', type: 'text', rect: rect(512.7, 286.8, 49.4, 20.5), align: 'center' },

    // Procedimentos secundários
    ...secundarios,

    // Justificativa
    { id: 'diagnostico', label: 'Descrição do diagnóstico', type: 'area', rect: rect(32.5, 483.2, 303.6, 22.6), size: 9 },
    { id: 'cid_principal', label: 'CID-10 principal', type: 'text', rect: rect(336.1, 483.2, 61.8, 22.6), align: 'center', check: 'cid' },
    { id: 'cid_secundario', label: 'CID-10 secundário', type: 'text', rect: rect(397.9, 483.2, 69.4, 22.6), align: 'center', check: 'cid' },
    { id: 'cid_causas', label: 'CID-10 causas associadas', type: 'text', rect: rect(467.2, 483.2, 94.9, 22.6), align: 'center', check: 'cid' },
    { id: 'observacoes', label: 'Observações', type: 'area', rect: rect(32.5, 513.8, 529.6, 71.5), inset: { top: 6.5, bottom: 2, left: 2.5, right: 2.5 } },

    // Solicitação
    { id: 'prof_sol_nome', label: 'Nome do profissional solicitante', type: 'text', rect: rect(32, 614, 265.3, 18), keep: true },
    { id: 'data_solicitacao', label: 'Data da solicitação', type: 'date', segments: dateSegments([305.7, 328.85, 351.85, 385.6], 614, 18), today: true },
    { id: 'prof_sol_cns', label: 'CNS do profissional solicitante', type: 'boxes', boxes: boxes([32, 55.5, 79.1, 102.7, 126.2, 149.8, 173.4, 197, 220.5, 244.1, 267.7, 291.2, 314.8, 338.4, 361.9, 385.5], 637.6, 17.9), check: 'cns', keep: true },

    // Autorização (opcional)
    { id: 'aut_nome', label: 'Nome do profissional autorizador', type: 'text', rect: rect(32.6, 685.2, 254.7, 18.4) },
    { id: 'aut_orgao', label: 'Código do órgão emissor', type: 'text', rect: rect(287.3, 685.2, 98.3, 18.4), align: 'center' },
    { id: 'aut_numero', label: 'Nº da autorização (APAC)', type: 'text', rect: rect(391.2, 679.8, 170.4, 62.9), align: 'center', size: 12 },
    { id: 'aut_cns', label: 'CNS do profissional autorizador', type: 'boxes', boxes: boxes([32, 55.6, 79.2, 102.7, 126.3, 149.9, 173.4, 197, 220.6, 244.2, 267.7, 291.3, 314.9, 338.4, 362, 385.6], 716.6, 17.9), check: 'cns' },
    // A caixa da data não tem barras (as barras do modelo estão deslocadas para a caixa da assinatura).
    { id: 'data_autorizacao', label: 'Data da autorização', type: 'date', segments: dateSegments([35, 51.5, 68, 95], 750.4, 17.2), slashes: true },
    { id: 'validade_inicio', label: 'Início da validade da APAC', type: 'date', segments: dateSegments([391.2, 413.4, 441.9, 471.5], 749.5, 18.8) },
    { id: 'validade_fim', label: 'Fim da validade da APAC', type: 'date', segments: dateSegments([477.5, 503.75, 532.25, 562.1], 749.5, 18.8) },

    // Estabelecimento executante (opcional)
    { id: 'exec_nome', label: 'Nome fantasia do estabelecimento executante', type: 'text', rect: rect(35.9, 791.3, 386.8, 18.8) },
    { id: 'exec_cnes', label: 'CNES do estabelecimento executante', type: 'boxes', boxes: boxes([440.7, 456.4, 472.2, 487.9, 503.7, 519.4, 535.1, 550.9], 791.7, 18.4), check: 'cnes' },
  ],
};
