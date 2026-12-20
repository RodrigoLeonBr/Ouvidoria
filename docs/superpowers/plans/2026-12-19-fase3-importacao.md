# Fase 3: Importação da planilha e dos `.doc` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trazer os 2.295 registros da planilha, completados com os dados dos 228 REGs que têm `.doc`, sem duplicar ao rodar de novo.

**Architecture:** Duas funções puras (linha da planilha → registro; texto do `.doc` → campos) e uma função que grava tudo numa transação só. Um script de linha de comando junta as três; sem `--gravar` ele só relata.

**Tech Stack:** Node 22, Sequelize/MariaDB, `exceljs` (ler `.xlsx`), `antiword` (ler `.doc`), `node:test`.

## Global Constraints

- **LGPD:** planilha e `.doc` nunca no git, em teste, seed, commit, log ou serviço externo. Testes usam só dados inventados.
- **Depuração:** nunca imprimir linha, célula ou texto dos arquivos reais. O relatório mostra só REG, nome de campo, unidade e contagens.
- Não apagar, mover nem alterar os arquivos de origem.
- Nenhuma migração nova: o modelo atual basta.
- Rodar de novo não sobrescreve registro existente; lista as diferenças.

## O que os arquivos têm (medido em 19/12/2026)

- Abas mensais com as mesmas colunas, na ordem A–P: REG, protocolo, status, unidade, data de encaminhamento, classificação, identificado, sexo, meio, prazo ("Fechado" ou data), data da conclusão, motivo, medicamento, unidade citada, especialidade, nome. `Plan1` e `Plan2` vazias. Abas com até 1.048.576 linhas formatadas.
- 2.307 linhas com REG; 12 só com o número. REG: 43383 a 45685, sem repetidos, alguns com sufixo.
- Status: Fechado 2126, Encaminhado 117, Em análise 46, Reencaminhado 6.
- Sujeira: "Denùncia" (5); sexo minúsculo e "N.I."; meio em várias grafias e um "DRS"; 1 envio em 1900, 3 no futuro, conclusão em 2024 (1) e 2028 (2); 10 conclusões anteriores ao envio.
- **Não há coluna de data do registro.**
- `.doc`: 304 arquivos de 228 REGs, todos na planilha; "ok" e sem "ok" são iguais em 75 de 76 pares. Todos são cartas de encaminhamento. **Praticamente não há carta de resposta** (a especificação previa), então não se importa resposta.

## Decisões a confirmar antes de gravar

1. Data do registro = data do encaminhamento (única data disponível; igual à da carta em 219 de 227). Afeta o tempo médio do Painel.
2. Data impossível (antes de 2025 ou no futuro) fica em branco e sai no relatório.
3. "Unidade citada" entra como está escrita ("HM", "UBS 11"); não converte para o cadastro.

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `src/services/importacao/planilha.js` | ler o `.xlsx` e converter uma linha |
| `src/services/importacao/doc.js` | interpretar o texto da carta e ler a pasta |
| `src/services/importacao/gravar.js` | gravar, comparar com o existente, ajustar o contador |
| `scripts/importar.js` | linha de comando e relatório |
| `tests/importacao.test.js` | testes com dados inventados |

---

### Task 1: Converter uma linha da planilha

**Files:**
- Create: `src/services/importacao/planilha.js`, `tests/importacao.test.js`
- Modify: `package.json` (dependência `exceljs`)

**Interfaces:**
- Consumes: `chave(texto)` de `src/services/unidades.js`; `somarDias` de `src/services/datas.js`.
- Produces:
  - `lerLinhas(arquivo): Promise<Array<Array<string|Date|null>>>` — 16 colunas por linha.
  - `converter(linha, unidades: Map<chave,id>, dia: 'aaaa-mm-dd'): null | { dados, encaminhamento: null | {unidadeId,dataEnvio,prazo,dataResposta}, avisos: string[], unidadeDesconhecida: string|null }`

- [ ] **Step 1: Instalar a dependência**

```bash
npm install exceljs
```

- [ ] **Step 2: Escrever o teste que falha** em `tests/importacao.test.js`

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
const ExcelJS = require('exceljs');
const { iniciar, criarUsuario, limpar } = require('./helpers');
const { converter, lerLinhas } = require('../src/services/importacao/planilha');
const { chave } = require('../src/services/unidades');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

const UNIDADES = new Map([[chave('UPA São José'), 7]]);
const data = (t) => new Date(`${t}T00:00:00Z`);
// inventada: REG, protocolo, status, unidade, envio, classificação, identificado, sexo, meio, prazo, conclusão, motivo, medicamento, citada, especialidade, nome
const LINHA = ['90001', '111', 'Fechado', 'UPA SÃO JOSÉ', data('2026-03-02'), 'Denùncia', 'identificado', 'f', 'e-mail',
  'Fechado', data('2026-03-10'), 'Demora', null, 'HM', null, 'Fulana Exemplo'];

test('linha fechada vira registro concluído com listas normalizadas', () => {
  const r = converter(LINHA, UNIDADES, '2026-12-19');
  assert.deepStrictEqual(
    [r.dados.reg, r.dados.status, r.dados.classificacao, r.dados.identificacao, r.dados.sexo, r.dados.meio],
    ['90001', 'concluido', 'Denúncia', 'Identificado', 'Feminino', 'E-mail'],
  );
  assert.deepStrictEqual([r.dados.dataRegistro, r.dados.dataConclusao, r.dados.unidadeCitada], ['2026-03-02', '2026-03-10', 'HM']);
  assert.deepStrictEqual(r.encaminhamento, { unidadeId: 7, dataEnvio: '2026-03-02', prazo: '2026-03-17', dataResposta: '2026-03-10' });
  assert.deepStrictEqual(r.avisos, []);
});

test('linha aberta usa o prazo da planilha e não tem resposta', () => {
  const l = [...LINHA];
  l[2] = 'Reencaminhado'; l[9] = data('2026-04-01'); l[10] = null;
  const r = converter(l, UNIDADES, '2026-12-19');
  assert.deepStrictEqual([r.dados.status, r.encaminhamento.prazo, r.encaminhamento.dataResposta], ['encaminhado', '2026-04-01', null]);
});

test('data impossível fica em branco e avisa; número sem dados é ignorado', () => {
  const l = [...LINHA];
  l[4] = data('1900-01-01'); l[10] = data('2028-01-01');
  const r = converter(l, UNIDADES, '2026-12-19');
  assert.deepStrictEqual([r.dados.dataRegistro, r.dados.dataConclusao, r.encaminhamento], [null, null, null]);
  assert.strictEqual(r.avisos.length, 2);
  assert.strictEqual(converter(['90002', ...Array(15).fill(null)], UNIDADES, '2026-12-19'), null);
});

test('unidade fora do cadastro é devolvida pelo nome', () => {
  const l = [...LINHA];
  l[3] = 'Unidade Inventada';
  assert.strictEqual(converter(l, UNIDADES, '2026-12-19').unidadeDesconhecida, 'Unidade Inventada');
});

async function planilha(linhas) {
  const wb = new ExcelJS.Workbook();
  const aba = wb.addWorksheet('Março');
  aba.addRow(['REG', 'PROTOCOLO', 'Status', 'UNIDADE']);
  linhas.forEach((l) => aba.addRow(l));
  wb.addWorksheet('Plan1');
  const arquivo = path.join(os.tmpdir(), `ouvidoria-teste-${process.pid}.xlsx`);
  await wb.xlsx.writeFile(arquivo);
  return arquivo;
}

test('lê as abas com cabeçalho REG e ignora as vazias', async () => {
  const linhas = await lerLinhas(await planilha([LINHA]));
  assert.strictEqual(linhas.length, 1);
  assert.strictEqual(linhas[0][0], '90001');
  assert.strictEqual(linhas[0].length, 16);
});
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL com `Cannot find module '../src/services/importacao/planilha'`

- [ ] **Step 4: Implementar** `src/services/importacao/planilha.js`

```js
const ExcelJS = require('exceljs');
const { chave } = require('../unidades');
const { somarDias } = require('../datas');

const INICIO = '2025-01-01';
const STATUS = { fechado: 'concluido', encaminhado: 'encaminhado', reencaminhado: 'encaminhado', 'em analise': 'em_analise', '': 'registrado' };
const lista = (...nomes) => new Map(nomes.map((n) => [chave(n), n]));
const CLASSIFICACAO = lista('Solicitação', 'Reclamação', 'Elogio', 'Denúncia', 'Informação', 'Sugestão');
const IDENTIFICACAO = lista('Identificado', 'Anônimo', 'Sigilo');
const SEXO = new Map([['f', 'Feminino'], ['m', 'Masculino'], ['n.i.', 'Não informado']]);
const MEIO = new Map([
  ...lista('Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'),
  ['tel 0800', '0800'], ['1 doc', '1Doc'],
]);

// célula pode vir como fórmula, texto formatado ou link
function valor(v) {
  if (v === null || v === undefined || v instanceof Date) return v ?? null;
  if (typeof v === 'object') {
    if (v.richText) return valor(v.richText.map((p) => p.text).join(''));
    return valor(v.result ?? v.text ?? null);
  }
  return String(v).trim() || null;
}

async function lerLinhas(arquivo) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(arquivo);
  const linhas = [];
  for (const aba of wb.worksheets) {
    if (valor(aba.getRow(1).getCell(1).value) !== 'REG') continue;
    if (!String(valor(aba.getRow(1).getCell(4).value)).startsWith('UNIDADE')) throw new Error(`Aba ${aba.name}: colunas fora da ordem`);
    aba.eachRow((linha, n) => {
      if (n === 1) return;
      const l = Array.from({ length: 16 }, (_, i) => valor(linha.getCell(i + 1).value));
      if (l[0]) linhas.push(l);
    });
  }
  return linhas;
}

function converter(l, unidades, dia) {
  if (l.slice(1).every((v) => v === null)) return null; // número pré-impresso
  const avisos = [];
  const texto = (i, max = 160) => (l[i] === null ? null : String(l[i]).slice(0, max));
  const escolha = (i, mapa, campo) => {
    if (l[i] === null) return null;
    const v = mapa.get(chave(String(l[i])));
    if (!v) avisos.push(`${campo} fora da lista`);
    return v ?? String(l[i]).slice(0, 20);
  };
  const data = (i, campo) => {
    if (!(l[i] instanceof Date)) return null;
    const d = l[i].toISOString().slice(0, 10);
    if (d >= INICIO && d <= dia) return d;
    avisos.push(`${campo} impossível`);
    return null;
  };

  const status = STATUS[chave(String(l[2] ?? ''))];
  if (!status) avisos.push('status desconhecido');
  const envio = data(4, 'data de encaminhamento');
  const conclusao = status === 'concluido' ? data(10, 'data de conclusão') : null;
  if (envio && conclusao && conclusao < envio) avisos.push('conclusão antes do encaminhamento');

  const unidadeId = l[3] === null ? null : unidades.get(chave(String(l[3]))) ?? null;
  let encaminhamento = null;
  if (unidadeId && envio) {
    const prazo = l[9] instanceof Date ? l[9].toISOString().slice(0, 10) : somarDias(envio, 15);
    encaminhamento = { unidadeId, dataEnvio: envio, prazo, dataResposta: status === 'concluido' ? conclusao ?? envio : null };
  }

  return {
    dados: {
      reg: texto(0, 20),
      protocolo: texto(1, 40),
      status: status ?? 'registrado',
      classificacao: escolha(5, CLASSIFICACAO, 'classificação'),
      identificacao: escolha(6, IDENTIFICACAO, 'identificação'),
      sexo: escolha(7, SEXO, 'sexo'),
      meio: escolha(8, MEIO, 'meio'),
      dataRegistro: envio,
      dataConclusao: conclusao,
      motivo: texto(11),
      medicamento: texto(12),
      unidadeCitada: texto(13),
      especialidade: texto(14),
      nome: texto(15),
    },
    encaminhamento,
    avisos,
    unidadeDesconhecida: l[3] !== null && !unidadeId ? String(l[3]) : null,
  };
}

module.exports = { lerLinhas, converter };
```

- [ ] **Step 5: Rodar e ver passar**

Run: `npm test`
Expected: `# fail 0`

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/services/importacao/planilha.js tests/importacao.test.js
git commit -m "feat: leitura da planilha para importacao"
```

### Task 2: Interpretar as cartas `.doc`

**Files:**
- Create: `src/services/importacao/doc.js`
- Modify: `tests/importacao.test.js`

**Interfaces:**
- Produces:
  - `interpretar(texto): null | { reg, nome, endereco, bairro, cep, email, telefone, celular, assunto, relato }`
  - `lerDocs(pasta): { porReg: Map<reg, campos>, falhas: string[] }`

- [ ] **Step 1: Acrescentar o teste** ao fim de `tests/importacao.test.js`

```js
const { interpretar } = require('../src/services/importacao/doc');

const CARTA = `ouvidoria – SECRETARIA DE SAÚDE
Americana, 2 de março de 2026.
|Cidadão: Fulana Exemplo |REG – 90001 1112223 |
|Endereço: Rua Inventada, 10 |Bairro: Centro |
|E-mail: fulana@exemplo.test | |
|CEP: 13465-000 |Tel. 19 3000-0000 |Cel . 19 90000-0000 |
Secretaria Municipal de Saúde
Coordenação UBS
Responsável: Alguém
Reclamação :
Assunto: Demora na consulta
Recebemos a manifestação por e-mail, a qual transcrevemos na íntegra:
Primeira linha do relato.
Segunda linha do relato.
Pede providência.
Beltrana
-----------------------
SECRETARIA DE
SAÚDE`;

test('carta de encaminhamento: dados do cidadão, assunto e relato', () => {
  assert.deepStrictEqual(interpretar(CARTA), {
    reg: '90001',
    nome: 'Fulana Exemplo',
    endereco: 'Rua Inventada, 10',
    bairro: 'Centro',
    cep: '13465-000',
    email: 'fulana@exemplo.test',
    telefone: '19 3000-0000',
    celular: '19 90000-0000',
    assunto: 'Demora na consulta',
    relato: 'Primeira linha do relato.\nSegunda linha do relato.\nPede providência.',
  });
});

test('texto fora do modelo não é interpretado', () => {
  assert.strictEqual(interpretar('um texto qualquer'), null);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL com `Cannot find module '../src/services/importacao/doc'`

- [ ] **Step 3: Implementar** `src/services/importacao/doc.js`

```js
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ANTIWORD = process.env.ANTIWORD || 'antiword';

function interpretar(texto) {
  const linhas = texto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const tudo = linhas.join('\n');
  // cada campo vai até a próxima barra da tabela
  const campo = (rotulo, max = 160) => tudo.match(new RegExp(`\\|\\s*${rotulo}\\s*([^|\\n]*)`, 'i'))?.[1].trim().slice(0, max) || null;
  const reg = tudo.match(/REG\s*[-–]\s*(\d{5}(?:-?\w)?)\b/)?.[1];
  const inicio = linhas.findIndex((l) => /^Assunto\s*:/i.test(l));
  if (!reg || inicio < 0) return null;

  let fim = linhas.findIndex((l, i) => i > inicio && l.startsWith('-----'));
  if (fim < 0) fim = linhas.length;
  const corpo = linhas.slice(inicio + 1, fim).filter((l) => !(l.startsWith('Recebemos') && l.endsWith(':')));
  // última linha com uma palavra só é a assinatura de quem digitou
  if (corpo.length && /^\p{Lu}\p{Ll}+$/u.test(corpo.at(-1))) corpo.pop();

  return {
    reg,
    nome: campo('Cidadão:'),
    endereco: campo('Endereço:'),
    bairro: campo('Bairro:'),
    cep: campo('CEP:', 12),
    email: campo('E-?mail:'),
    telefone: campo('Tel\\s*\\.', 40),
    celular: campo('Cel\\s*\\.', 40),
    assunto: linhas[inicio].replace(/^Assunto\s*:\s*/i, '').slice(0, 160) || null,
    relato: corpo.join('\n') || null,
  };
}

function lerDocs(pasta) {
  const porReg = new Map();
  const falhas = [];
  // "ok" por último, para prevalecer sobre a outra cópia
  const arquivos = fs.readdirSync(pasta)
    .filter((a) => /\.doc$/i.test(a) && !a.startsWith('~$'))
    .sort((a, b) => / ok\.doc$/i.test(a) - / ok\.doc$/i.test(b));
  for (const a of arquivos) {
    const texto = execFileSync(ANTIWORD, ['-m', 'UTF-8.txt', '-w', '0', path.join(pasta, a)], { encoding: 'utf8' });
    const campos = interpretar(texto);
    if (campos) porReg.set(campos.reg, campos);
    else falhas.push(a); // o nome do arquivo tem só o REG
  }
  return { porReg, falhas };
}

module.exports = { interpretar, lerDocs };
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test`
Expected: `# fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/services/importacao/doc.js tests/importacao.test.js
git commit -m "feat: interpretacao das cartas doc"
```

### Task 3: Gravar sem duplicar

**Files:**
- Create: `src/services/importacao/gravar.js`
- Modify: `tests/importacao.test.js`

**Interfaces:**
- Consumes: itens de `converter` (`{dados, encaminhamento}`); campos de `lerDocs().porReg`.
- Produces: `importar(itens, docs: Map, usuarioId, { gravar }): Promise<{ novos: number, iguais: number, diferentes: {reg, campos: string[]}[], contador: number }>`

- [ ] **Step 1: Acrescentar o teste**

```js
const { importar } = require('../src/services/importacao/gravar');
const { Manifestacao, Encaminhamento, Contador, Unidade } = require('../src/models');

test('importa uma vez, acusa diferença na segunda e ajusta o contador', async () => {
  const u = await criarUsuario();
  const unidade = await Unidade.findOne({ where: { chave: chave('UPA São José') } });
  const itens = () => [converter(LINHA, new Map([[unidade.chave, unidade.id]]), '2026-12-19')];
  const docs = new Map([['90001', { reg: '90001', nome: 'Outro Nome', bairro: 'Centro', relato: 'Relato inventado' }]]);

  const ensaio = await importar(itens(), docs, u.id, { gravar: false });
  assert.strictEqual(ensaio.novos, 1);
  assert.strictEqual(await Manifestacao.count(), 0);

  await importar(itens(), docs, u.id, { gravar: true });
  const m = await Manifestacao.findOne({ where: { reg: '90001' } });
  // a planilha manda; o .doc só preenche o que falta
  assert.deepStrictEqual([m.nome, m.bairro, m.relato], ['Fulana Exemplo', 'Centro', 'Relato inventado']);
  assert.strictEqual(await Encaminhamento.count(), 1);
  assert.strictEqual((await Contador.findByPk('reg')).valor, 90001);

  const mudada = itens();
  mudada[0].dados.motivo = 'Outro motivo';
  const segunda = await importar(mudada, docs, u.id, { gravar: true });
  assert.deepStrictEqual([segunda.novos, segunda.diferentes], [0, [{ reg: '90001', campos: ['motivo'] }]]);
  assert.strictEqual((await Manifestacao.findOne({ where: { reg: '90001' } })).motivo, 'Demora');
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL com `Cannot find module '../src/services/importacao/gravar'`

- [ ] **Step 3: Implementar** `src/services/importacao/gravar.js`

```js
const { sequelize, Manifestacao, Encaminhamento, Contador } = require('../../models');

// Tudo numa transação: ou entra a planilha inteira, ou nada.
async function importar(itens, docs, usuarioId, { gravar }) {
  return sequelize.transaction(async (transaction) => {
    const existentes = new Map((await Manifestacao.findAll({ transaction })).map((m) => [m.reg, m]));
    const r = { novos: 0, iguais: 0, diferentes: [] };
    let maior = 0;

    for (const { dados, encaminhamento } of itens) {
      maior = Math.max(maior, parseInt(dados.reg, 10) || 0);
      const completos = { ...dados };
      for (const [c, v] of Object.entries(docs.get(dados.reg) ?? {})) completos[c] ??= v;
      const atual = existentes.get(dados.reg);
      if (atual) {
        // compara já completado, senão o que veio do .doc pareceria diferença
        const campos = Object.keys(dados).filter((c) => (atual[c] ?? null) !== (completos[c] ?? null));
        if (campos.length) r.diferentes.push({ reg: dados.reg, campos });
        else r.iguais += 1;
        continue;
      }
      r.novos += 1;
      if (!gravar) continue;

      const m = await Manifestacao.create({ ...completos, criadoPor: usuarioId }, { transaction });
      if (encaminhamento) await Encaminhamento.create({ ...encaminhamento, manifestacaoId: m.id }, { transaction });
    }

    const contador = await Contador.findByPk('reg', { transaction, lock: transaction.LOCK.UPDATE });
    r.contador = Math.max(contador.valor, maior);
    if (gravar) await contador.update({ valor: r.contador }, { transaction });
    return r;
  });
}

module.exports = { importar };
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test`
Expected: `# fail 0`

- [ ] **Step 5: Commit**

```bash
git add src/services/importacao/gravar.js tests/importacao.test.js
git commit -m "feat: gravacao da importacao sem duplicar"
```

### Task 4: Linha de comando, ensaio e carga real

**Files:**
- Create: `scripts/importar.js`
- Modify: `package.json` (script `importar`), `docs/CONTEXTO.md`, `docs/superpowers/specs/2026-12-13-ouvidoria-design.md`

- [ ] **Step 1: Escrever** `scripts/importar.js`

```js
const { parseArgs } = require('node:util');
const { sequelize, Usuario, Unidade, UnidadeApelido } = require('../src/models');
const { lerLinhas, converter } = require('../src/services/importacao/planilha');
const { lerDocs } = require('../src/services/importacao/doc');
const { importar } = require('../src/services/importacao/gravar');
const { hoje } = require('../src/services/datas');

// Só REG, nomes de campo, unidades e contagens: nunca dados do cidadão.
async function main() {
  const { values: op, positionals: [planilha, pasta] } = parseArgs({
    allowPositionals: true,
    options: { gravar: { type: 'boolean' }, usuario: { type: 'string' } },
  });
  if (!planilha || !op.usuario) throw new Error('Uso: npm run importar -- <planilha.xlsx> [pasta-dos-doc] --usuario <login> [--gravar]');
  const usuario = await Usuario.findOne({ where: { login: op.usuario } });
  if (!usuario) throw new Error('Usuário não encontrado');

  const unidades = new Map([
    ...(await Unidade.findAll()).map((u) => [u.chave, u.id]),
    ...(await UnidadeApelido.findAll()).map((a) => [a.chave, a.unidadeId]),
  ]);
  const itens = (await lerLinhas(planilha)).map((l) => converter(l, unidades, hoje())).filter(Boolean);
  const desconhecidas = [...new Set(itens.map((i) => i.unidadeDesconhecida).filter(Boolean))];
  if (desconhecidas.length) throw new Error(`Cadastre como outra grafia, na tela Unidades: ${desconhecidas.join('; ')}`);

  const docs = pasta ? lerDocs(pasta) : { porReg: new Map(), falhas: [] };
  const r = await importar(itens, docs.porReg, usuario.id, { gravar: Boolean(op.gravar) });

  console.log(op.gravar ? 'GRAVADO' : 'ENSAIO (nada gravado; use --gravar)');
  console.log(`Linhas válidas: ${itens.length}. Novos: ${r.novos}. Já iguais: ${r.iguais}. Diferentes: ${r.diferentes.length}.`);
  console.log(`Próximo REG: ${r.contador + 1}`);
  console.log(`.doc interpretados: ${docs.porReg.size} REGs. Sem interpretar: ${docs.falhas.length}`);
  docs.falhas.forEach((a) => console.log(`  ${a}`));
  r.diferentes.forEach((d) => console.log(`  REG ${d.reg} difere em: ${d.campos.join(', ')}`));
  itens.filter((i) => i.avisos.length).forEach((i) => console.log(`  REG ${i.dados.reg}: ${i.avisos.join('; ')}`));
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => sequelize.close());
```

Em `package.json`, em `scripts`: `"importar": "node scripts/importar.js"`.

- [ ] **Step 2: Ensaio com os arquivos reais** (não grava)

```bash
ANTIWORD=/mingw64/bin/antiword npm run importar -- "tabela registro_2026.xlsx" "11 - novembro" --usuario rodrigo.leon
```

Expected: `Linhas válidas: 2295. Novos: 2295.`, `Próximo REG: 45674` (a planilha vai até 45685, mas 45674–45685 são só números), 228 REGs de `.doc`, 0 sem interpretar, avisos das datas e do meio "DRS". Se `antiword` não abrir pelo Node, informar o caminho completo do executável em `ANTIWORD`.

- [ ] **Step 3: Parar e mostrar o relatório ao usuário.** Confirmar as três decisões do topo. Só seguir com o "sim".

- [ ] **Step 4: Backup do banco**

```bash
docker exec app-db mariadb-dump -u hospital -p ouvidoria > ../ouvidoria-antes-da-importacao.sql
```

A senha está no `.env`; o arquivo fica fora do repositório.

- [ ] **Step 5: Gravar e conferir**

```bash
ANTIWORD=/mingw64/bin/antiword npm run importar -- "tabela registro_2026.xlsx" "11 - novembro" --usuario rodrigo.leon --gravar
```

Rodar o mesmo comando de novo: Expected `Novos: 0. Já iguais: 2295. Diferentes: 0.`

No navegador: Painel 2026 com números, Início com atrasados, um REG importado abre com encaminhamento. Sem captura de tela com dado de cidadão.

- [ ] **Step 6: Documentar e commit**

Em `docs/CONTEXTO.md`: fase 3 concluída, contagens, comando. Na especificação, seção Importação: não há cartas de resposta nos `.doc`; data do registro = data do encaminhamento; datas impossíveis em branco.

```bash
git status --short   # conferir: nenhum .xlsx, .doc ou .sql
git add scripts/importar.js package.json docs
git commit -m "feat: comando de importacao da planilha e das cartas"
```
