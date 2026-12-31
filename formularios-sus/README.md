# Formulários SUS

Site de um arquivo só para preencher, sem internet, dois formulários oficiais do SUS:

- **APAC**: Laudo de Solicitação / Autorização de Procedimentos Ambulatoriais
- **Solicitação de Exame e Procedimento do SUS** (as duas vias saem iguais)

## Usar

Abra `dist/formularios-sus.html` com dois cliques (Chrome, Edge, Firefox ou Safari, no computador).
Nada é instalado, nada vai para a internet e nada fica salvo: ao fechar a aba, tudo some.

- Digite direto sobre a folha; `Tab` ou `Enter` passa para o próximo campo. Tudo fica em MAIÚSCULAS.
- Caixinhas (CNS, CNES, códigos, CEP): digite normalmente; cada caractere vai para uma caixa.
- Datas: digite só os números; `H` preenche a data de hoje.
- **Formulário completo** imprime o modelo oficial com os dados. **Só os dados** imprime apenas o texto, para
  usar sobre formulários já impressos; se sair deslocado, ajuste → e ↓ (mm).
- Na impressora, use **Tamanho real / 100%**.
- Os avisos (CNS inválido, CID fora do formato, texto que não cabe…) só avisam; nada é bloqueado.
- **Nova ficha** apaga o paciente e mantém profissional e estabelecimento.

O botão `?` lista todos os atalhos.

## Desenvolver

Node.js 20 ou mais novo.

```sh
npm install
npx playwright install        # navegadores dos testes de interface
npm run build                 # gera dist/formularios-sus.html
npm test                      # testes unitários (encaixe, validações, PDF)
npm run test:e2e              # interface em Chromium, Firefox e WebKit
npm run audit                 # confere que o HTML final funciona sem rede
npm run amostras -- <pasta>   # PDFs de amostra com dados fictícios
```

Estrutura:

| Pasta            | Conteúdo                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `src/forms/`     | Definição de cada formulário: campos, tipo e posição (pt, origem no topo)                 |
| `src/core/`      | Encaixe (`compose.js`), validações, nome do arquivo, estado, histórico, medidor da fonte  |
| `src/pdf/`       | Geração e conferência do PDF (pdf-lib)                                                    |
| `src/ui/`        | Interface: abas, folha, campos, diálogos, impressão                                       |
| `assets/`        | PDFs-modelo, fundos SVG gerados deles, fonte Liberation Sans (licença SIL OFL)            |
| `scripts/`       | Build, auditoria, amostras e `extrair-geometria.mjs` (mede caixas e rótulos de um PDF)    |

Tela e PDF desenham exatamente os mesmos itens calculados por `compose.js`, com a mesma fonte e sem kerning.

### Acrescentar um formulário

1. Coloque o PDF-modelo em `assets/modelos/` e rode `node scripts/extrair-geometria.mjs assets/modelos/novo.pdf`
   para obter retângulos, linhas e rótulos.
2. Escreva `src/forms/novo.js` no formato de `apac.js` e inclua em `src/forms/index.js`.
3. Acrescente o modelo e o fundo em `scripts/build.mjs`.
