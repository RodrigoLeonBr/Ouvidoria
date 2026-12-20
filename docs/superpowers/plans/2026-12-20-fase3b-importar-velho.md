# Fase 3b: Importar as cartas de 2026 da pasta `velho/`

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Mesmas regras de LGPD do plano da fase 3: nunca imprimir conteúdo de arquivo; relatório só com REG, nome de campo, unidade e contagens.

**Goal:** Completar os 2.295 registros já gravados com os dados das cartas de encaminhamento (endereço, relato, contato) e trazer as respostas das unidades, lendo a pasta `velho/2026` inteira.

**Por quê:** a fase 3 leu só `11 - novembro` (228 REGs). A pasta `velho/2026` tem as cartas de todos os meses e a pasta `cadastro de respostas`, que a fase 3 achava que não existia.

## O que a pasta tem (medido em 20/12/2026, só contagens)

- `velho/` tem 2020 a 2026 (~36 mil arquivos). **Este plano cobre só 2026.** `velho/` já está no `.gitignore`.
- `velho/2026/tabela registro_2026.xlsx` é idêntico ao da raiz (mesmo hash).
- 2026: 5.779 `.doc`, 5 `.docx`, 3 `.xlsx`. Os `.docx` não são cartas de REG (ocorrência, "diante do exposto", uma resposta avulsa): ignorar.
- Meses `01 - janeiro` a `11 - novembro`: cartas de **encaminhamento**. `cadastro de respostas/NN - respostas <mês>`: cartas de **resposta**. O nome é sempre `reg - NNNNN.doc`, às vezes com ` ok` e sufixo (`-b`, ` b`, `a`, `-2`).
- **2.300 REGs com carta**: 2.298 com encaminhamento, 2.132 com resposta, 2.130 com as duas. 2.293 estão na planilha; 7 não casam só porque o sufixo está escrito diferente (`45060-2` na planilha, `450602` no nome do arquivo). Planilha sem nenhuma carta: 17 REGs pré-numerados.
- Encaminhamento: o interpretador atual lê 2.294 de 2.298 (4 sem interpretar, a investigar).
- Resposta: segue o modelo da especificação: "Conforme a manifestação registrada na Ouvidoria no dia dd/mm/aaaa e encaminhada à <unidade>, que providenciou a seguinte resposta:" + texto + às vezes "Cidadã avisada por telefone…" + "Atenciosamente." + rodapé. 2.125 cartas com 1 marcador, 5 com 2, 2 sem marcador. Em 136 o nome da unidade não saiu da frase.
- Unidade da frase vem como "Coordenação das UBSs", "Coordenação do Núcleo de Especialidades" etc. (97 grafias): é nome de coordenação, **não** casa com o cadastro de unidades (1.439 de 1.999 casam). Não usar para decidir o encaminhamento; só serve de rótulo.

## Decisões a confirmar

1. **Onde entra a resposta.** Proposta: texto depois de "providenciou a seguinte resposta:" vai em `encaminhamento.resposta` do REG (que já tem 1 encaminhamento criado pela planilha). `resposta_final` fica vazia, porque a resposta final é a que o ouvidor monta e copia para o OuvidorSUS.
2. **Carta com 2 marcadores (5 REGs):** juntar os dois textos, separados por linha em branco, no único encaminhamento, e listar o REG no relatório para revisão.
3. **Registros já gravados:** só **completar campo vazio** (nunca sobrescrever), sem histórico e sem mudar `versao`, porque é carga, não edição. Diferença continua só relatada.
4. **Cartas "ok" e sem "ok":** vale a "ok" (mantém a regra atual).

## Arquivos

| Arquivo | Mudança |
|---|---|
| `src/services/importacao/doc.js` | `lerDocs` passa a descer nas subpastas e separar encaminhamento de resposta; nova `interpretarResposta`; REG comparado sem pontuação |
| `src/services/importacao/gravar.js` | modo `completar`: preenche campo vazio de registro existente e `resposta` do encaminhamento |
| `scripts/importar.js` | aceita a pasta do ano, opção `--completar`, relatório com contagens de campos e respostas |
| `tests/importacao.test.js` | testes com dados inventados |

## Tarefas

### Task 1: Ler a pasta inteira
- `chaveReg(txt)`: minúsculas, só letras e números (`45060-2`, `450602` e `45060 2` viram o mesmo).
- `lerDocs(pasta)`: percorre recursivamente; arquivo dentro de pasta cujo nome contém `cadastro de respostas` é resposta, os demais são encaminhamento; ignora `~$*` e tudo que não é `reg - …​.doc`. Retorna `{ porReg, respostas: Map<chaveReg, texto>, falhas, ignorados }`; `porReg` passa a ser indexado por `chaveReg`, e `gravar` usa a mesma chave.
- Teste: pasta temporária com 3 cartas inventadas (encaminhamento, ` ok`, resposta); confere separação e chave com sufixo.

### Task 2: Interpretar a carta de resposta
- `interpretarResposta(texto) → null | { unidade, resposta, avisos }`: tudo depois do(s) marcador(es) até "Cidadã/Cidadão avisad…", "Atenciosamente" ou a linha de hífens; descarta a assinatura de uma palavra, como na carta de encaminhamento. Dois marcadores: junta os textos.
- Carta sem marcador: `null` (vai para a lista de falhas, só o nome do arquivo, que contém só o REG).
- Teste: resposta simples, com aviso ao cidadão, com dois marcadores, sem marcador.

### Task 3: Completar registros existentes
- `importar(itens, docs, respostas, usuarioId, { gravar, completar })`: para REG existente com `completar`, preenche cada campo `null` que o `.doc` ou a resposta fornecem; define `encaminhamento.resposta` quando vazio e há uma só linha de encaminhamento (mais de uma: relata o REG e não grava). Retorna também `completados: { campo: n }` e `respostas: n`.
- Teste: registro existente com `relato` vazio e `motivo` preenchido: `relato` é preenchido, `motivo` não muda; segunda execução completa 0.

### Task 4: Comando e relatório
- `npm run importar -- "tabela registro_2026.xlsx" "velho/2026" --usuario <login> --completar [--gravar]`.
- Relatório novo: cartas de encaminhamento e resposta lidas, sem interpretar (nomes de arquivo), REGs com duas respostas, campos completados por nome (ex.: `endereco: 1980`), respostas gravadas.
- Rodar sem `--gravar`; **parar e mostrar o relatório**.

### Task 5: Carga real
- Backup (`docker exec -e MYSQL_PWD … app-db mariadb-dump`) em `../ouvidoria-antes-da-fase3b.sql`, fora do repositório.
- Rodar com `--gravar`; rodar de novo: esperado `completados` vazio.
- Conferir no navegador um REG antigo (dados do cidadão e resposta no encaminhamento).
- Atualizar `docs/CONTEXTO.md` e a seção Importação da especificação (as cartas de resposta existem em `velho/`).

## Fora deste plano

- 2020 a 2025: a pasta tem uma planilha por ano (`registros 2020.xls` etc.), mas a numeração de REG e as colunas podem ser outras. Fase própria, depois de ver a de 2026 funcionando.
- `.docx` de REG (aparecem de 2020 em diante).
