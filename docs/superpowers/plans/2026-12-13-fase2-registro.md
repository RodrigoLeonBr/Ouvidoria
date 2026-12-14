# Fase 2 — Registro, encaminhamento, resposta e cópia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um caso vai de rascunho a concluído: REG, várias unidades, respostas, histórico, botões de copiar e carta.

**Architecture:** Toda alteração de um registro passa por `alterar()` (transação, trava na linha, conferência de `versao`, histórico do status). Regras ficam em `src/services`; a carta e o "copiar tudo" são montados no servidor, onde o sigilo é testado. A tela recarrega o registro devolvido por cada ação.

**Tech Stack:** o da fase 1. Nenhuma dependência nova.

**Regras para quem executa:**
- Arquivo de teste que toca o banco carrega `./helpers` **antes** de qualquer `src/`.
- Só dados inventados em teste, commit e verificação no navegador.
- Antes de usar API de biblioteca não mostrada aqui, consultar o Context7.
- Git Bash, na raiz `E:\xampp\htdocs\Ouvidoria`. Commits terminam com a linha de coautoria da sessão.

**Ajustes ao desenho** (registrar na especificação na Task 8):
- Edição simultânea por coluna `versao` (inteiro). `atualizado_em` tem precisão de segundo e deixaria passar duas gravações no mesmo segundo.
- Numeração em tabela `contador` (início 45673). A fase 3 ajusta o contador após importar.
- Carta usa "encaminhada à unidade X" (o "à {unidade}" erra o gênero).
- Encaminhamento **sem resposta** pode ser removido (engano), com histórico.
- Registrar exige classificação, identificação e meio.
- Em Anônimo/Sigilo, o nome digitado dentro de respostas é substituído nos textos gerados. Partes do nome e outros dados no relato não são detectados: o ouvidor revisa.

---

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/services/datas.js` | hoje (Americana) e soma de dias |
| `src/services/carta.js` | sigilo, limpeza, carta e "copiar tudo" (puro, sem banco) |
| `src/services/manifestacao.js` | regras: versão, REG, status, histórico |
| `src/routes/manifestacoes.js` | endpoints e validação |
| `src/db/migrations/004-manifestacao.js` | tabelas novas |
| `src/models.js` | modelos novos |
| `frontend/src/copiar.ts`, `components/BotaoCopiar.tsx` | cópia com reserva para HTTP |
| `frontend/src/pages/Registros.tsx`, `Registro.tsx` | lista e tela do registro |
| `frontend/src/components/Encaminhamentos.tsx` | unidades e respostas |

---

### Task 1: Datas, sigilo e carta

**Files:** Create `src/services/datas.js`, `src/services/carta.js`, `tests/carta.test.js`

- [ ] **Step 1: Escrever os testes** — `tests/carta.test.js`:

```js
const { test } = require('node:test');
const assert = require('node:assert');
const { somarDias, hoje } = require('../src/services/datas');
const { montarCarta, textoCompleto, ocultar, arrumar } = require('../src/services/carta');

const base = {
  reg: '45674',
  protocolo: '123456',
  identificacao: 'Identificado',
  classificacao: 'Reclamação',
  nome: 'Fulano de Exemplo',
  telefone: '1900000000',
  relato: 'Relato inventado de Fulano de Exemplo.',
  dataRegistro: '2026-12-01',
  encaminhamentos: [
    { unidade: { nome: 'PA Zanaga' }, resposta: 'Resposta   um.\n\n\n\nFim.' },
    { unidade: { nome: 'UVISA' }, resposta: null },
  ],
};

test('soma dias virando o ano', () => {
  assert.strictEqual(somarDias('2026-12-25', 15), '2027-01-09');
  assert.match(hoje(), /^\d{4}-\d{2}-\d{2}$/);
});

test('arruma espaços e linhas em branco', () => {
  assert.strictEqual(arrumar('  a   b \r\n\r\n\r\n\r\n c  '), 'a b\n\nc');
});

test('carta identificada traz nome, REG e só unidades com resposta', () => {
  const c = montarCarta(base, '2026-12-13');
  assert.ok(c.startsWith('Americana, 13 de dezembro de 2026.'));
  assert.ok(c.includes('Cidadão: Fulano de Exemplo   REG - 45674  123456'));
  assert.ok(c.includes('no dia 01/12/2026 e encaminhada à unidade PA Zanaga'));
  assert.ok(c.includes('Resposta um.\n\nFim.'));
  assert.ok(!c.includes('UVISA'));
});

test('sem resposta não há carta', () => {
  assert.strictEqual(montarCarta({ ...base, encaminhamentos: [] }, '2026-12-13'), null);
});

test('sigilo e anônimo saem sem identificação', () => {
  for (const identificacao of ['Sigilo', 'Anônimo']) {
    const m = {
      ...base,
      identificacao,
      encaminhamentos: [{ unidade: { nome: 'UVISA' }, resposta: 'Sr. fulano de exemplo foi atendido.' }],
    };
    for (const texto of [montarCarta(m, '2026-12-13'), textoCompleto(m)]) {
      assert.ok(!/fulano de exemplo/i.test(texto), texto);
      assert.ok(!texto.includes('1900000000'), texto);
      assert.ok(texto.includes('45674'));
    }
  }
});

test('copiar tudo identificado traz os campos preenchidos', () => {
  const t = textoCompleto(base);
  assert.ok(t.includes('Nome: Fulano de Exemplo'));
  assert.ok(t.includes('Telefone: 1900000000'));
  assert.ok(!t.includes('E-mail:'));
});

test('ocultar aceita nome com caracteres especiais', () => {
  assert.strictEqual(ocultar('oi A (b) ok', 'A (b)'), 'oi [identificação removida] ok');
});
```

- [ ] **Step 2: Rodar e ver falhar** — `node --test tests/carta.test.js`; Expected: `Cannot find module '../src/services/datas'`.

- [ ] **Step 3: Implementar**

`src/services/datas.js`:

```js
// Datas de calendário como 'aaaa-mm-dd'.
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

function somarDias(data, dias) {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

module.exports = { hoje, somarDias };
```

`src/services/carta.js`:

```js
// Textos que saem do sistema. Anônimo e Sigilo nunca levam identificação.
const sigiloso = (m) => ['Anônimo', 'Sigilo'].includes(m.identificacao);
const OCULTOS = ['nome', 'endereco', 'bairro', 'cep', 'email', 'telefone', 'celular'];

const ROTULOS = {
  reg: 'REG', protocolo: 'Protocolo', dataRegistro: 'Data do registro', classificacao: 'Classificação',
  identificacao: 'Identificação', sexo: 'Sexo', meio: 'Meio', nome: 'Nome', endereco: 'Endereço',
  bairro: 'Bairro', cep: 'CEP', email: 'E-mail', telefone: 'Telefone', celular: 'Celular',
  unidadeCitada: 'Unidade citada', especialidade: 'Especialidade', motivo: 'Motivo',
  medicamento: 'Medicamento', assunto: 'Assunto', relato: 'Relato',
};

function ocultar(texto, nome) {
  if (!texto || !nome) return texto;
  const seguro = nome.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return texto.replace(new RegExp(seguro, 'gi'), '[identificação removida]');
}

const arrumar = (texto) => texto
  .replace(/\r\n/g, '\n')
  .replace(/[ \t]+/g, ' ')
  .replace(/ ?\n ?/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const br = (data) => (data ? data.split('-').reverse().join('/') : '');
const porExtenso = (data) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })
  .format(new Date(data));

function montarCarta(m, data) {
  const respondidos = m.encaminhamentos.filter((e) => e.resposta);
  if (!respondidos.length) return null;
  const numero = `REG - ${m.reg || ''}  ${m.protocolo || ''}`.trim();
  const texto = [
    `Americana, ${porExtenso(data)}.`,
    sigiloso(m) ? numero : `Cidadão: ${m.nome || ''}   ${numero}`,
    ...respondidos.map((e) => 'Conforme a manifestação registrada na Ouvidoria no dia '
      + `${br(m.dataRegistro)} e encaminhada à unidade ${e.unidade.nome}, que providenciou a seguinte resposta:`
      + `\n\n${arrumar(e.resposta)}`),
  ].join('\n\n');
  return sigiloso(m) ? ocultar(texto, m.nome) : texto;
}

function textoCompleto(m) {
  const linhas = Object.entries(ROTULOS)
    .filter(([campo]) => m[campo] && !(sigiloso(m) && OCULTOS.includes(campo)))
    .map(([campo, rotulo]) => `${rotulo}: ${campo === 'dataRegistro' ? br(m[campo]) : arrumar(String(m[campo]))}`);
  const texto = linhas.join('\n');
  return sigiloso(m) ? ocultar(texto, m.nome) : texto;
}

module.exports = { sigiloso, OCULTOS, ocultar, arrumar, montarCarta, textoCompleto };
```

- [ ] **Step 4: Rodar e ver passar** — `node --test tests/carta.test.js`; Expected: 7 passing. `npm test` — Expected: 25 passing.

- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: carta, sigilo e datas"`

---

### Task 2: Tabelas e rascunho

**Files:** Create `src/db/migrations/004-manifestacao.js`, `src/services/manifestacao.js`, `src/routes/manifestacoes.js`, `tests/manifestacoes.test.js`; Modify `src/models.js`, `src/app.js`, `tests/helpers.js`

- [ ] **Step 1: Escrever os testes** — `tests/manifestacoes.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');

let s;
let c;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(async () => {
  await limpar();
  await criarUsuario();
  c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'teste', senha: SENHA });
});

const BASE = '/api/manifestacoes';
const MINIMO = { classificacao: 'Reclamação', identificacao: 'Identificado', meio: 'Telefônico' };
const criar = async (dados = {}) => (await c('POST', BASE, dados)).corpo;
const acao = (m, nome, corpo = {}) => c('POST', `${BASE}/${m.id}/${nome}`, { versao: m.versao, ...corpo });
const editar = (m, dados) => c('PUT', `${BASE}/${m.id}`, { ...dados, versao: m.versao });

test('exige login', async () => {
  assert.strictEqual((await s.cliente()('GET', BASE)).status, 401);
});

test('rascunho aceita tudo vazio e não tem REG', async () => {
  const r = await c('POST', BASE, {});
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.corpo.status, 'rascunho');
  assert.strictEqual(r.corpo.reg, null);
  assert.strictEqual(r.corpo.versao, 1);
});

test('edita e guarda o histórico do campo', async () => {
  const m = await criar({ assunto: 'antes' });
  const r = await editar(m, { assunto: 'depois' });
  assert.strictEqual(r.corpo.assunto, 'depois');
  const h = r.corpo.historico.find((x) => x.campo === 'assunto');
  assert.deepStrictEqual([h.antes, h.depois, h.usuario.nome], ['antes', 'depois', 'Pessoa Teste']);
  assert.strictEqual(h.usuario.senhaHash, undefined);
});

test('recusa gravação sobre versão antiga', async () => {
  const m = await criar();
  await editar(m, { assunto: 'primeiro' });
  assert.strictEqual((await editar(m, { assunto: 'segundo' })).status, 409);
});

test('valor fora da lista é recusado', async () => {
  assert.strictEqual((await c('POST', BASE, { classificacao: 'Outra' })).status, 400);
});

test('só rascunho pode ser excluído', async () => {
  const rascunho = await criar();
  assert.strictEqual((await c('DELETE', `${BASE}/${rascunho.id}?versao=1`)).status, 204);
  assert.strictEqual((await c('GET', `${BASE}/${rascunho.id}`)).status, 404);
  const m = await criar(MINIMO);
  const r = (await acao(m, 'registrar')).corpo;
  assert.strictEqual((await c('DELETE', `${BASE}/${r.id}?versao=${r.versao}`)).status, 400);
});
```

Em `tests/helpers.js`, o `limpar` passa a ser:

```js
async function limpar() {
  await sequelize.query('DELETE FROM manifestacao');
  await sequelize.query("UPDATE contador SET valor = 45673 WHERE nome = 'reg'");
  await Usuario.destroy({ where: {} });
  auth.zerarTentativas();
}
```

- [ ] **Step 2: Rodar e ver falhar** — `npm test`; Expected: falham (tabela `manifestacao` não existe).

- [ ] **Step 3: Implementar**

`src/db/migrations/004-manifestacao.js`:

```js
module.exports = {
  async up(q, S) {
    const id = { type: S.INTEGER, autoIncrement: true, primaryKey: true };
    const datas = {
      criado_em: { type: S.DATE, allowNull: false },
      atualizado_em: { type: S.DATE, allowNull: false },
    };
    const ref = (model, extra = {}) => ({
      type: S.INTEGER, allowNull: false, references: { model, key: 'id' }, ...extra,
    });
    const curto = S.STRING(160);

    await q.createTable('manifestacao', {
      id,
      reg: { type: S.STRING(20), unique: true },
      protocolo: S.STRING(40),
      status: {
        type: S.ENUM('rascunho', 'registrado', 'encaminhado', 'em_analise', 'respondido', 'concluido'),
        allowNull: false,
        defaultValue: 'rascunho',
      },
      classificacao: S.STRING(20),
      identificacao: S.STRING(20),
      sexo: S.STRING(20),
      meio: S.STRING(30),
      nome: curto,
      endereco: curto,
      bairro: curto,
      cep: S.STRING(12),
      email: curto,
      telefone: S.STRING(40),
      celular: S.STRING(40),
      assunto: curto,
      relato: S.TEXT,
      motivo: curto,
      medicamento: curto,
      unidade_citada: curto,
      especialidade: curto,
      resposta_final: S.TEXT,
      data_registro: S.DATEONLY,
      data_conclusao: S.DATEONLY,
      versao: { type: S.INTEGER, allowNull: false, defaultValue: 1 },
      criado_por: ref('usuario'),
      ...datas,
    });
    await q.createTable('encaminhamento', {
      id,
      manifestacao_id: ref('manifestacao', { onDelete: 'CASCADE' }),
      unidade_id: ref('unidade'),
      data_envio: { type: S.DATEONLY, allowNull: false },
      prazo: { type: S.DATEONLY, allowNull: false },
      data_resposta: S.DATEONLY,
      resposta: S.TEXT,
      ...datas,
    });
    await q.createTable('historico', {
      id,
      manifestacao_id: ref('manifestacao', { onDelete: 'CASCADE' }),
      usuario_id: ref('usuario'),
      quando: { type: S.DATE, allowNull: false },
      campo: { type: S.STRING(160), allowNull: false },
      antes: S.TEXT,
      depois: S.TEXT,
    });
    await q.createTable('contador', {
      nome: { type: S.STRING(20), primaryKey: true },
      valor: { type: S.INTEGER, allowNull: false },
    });
    await q.bulkInsert('contador', [{ nome: 'reg', valor: 45673 }]);
  },
  async down(q) {
    for (const tabela of ['contador', 'historico', 'encaminhamento', 'manifestacao']) await q.dropTable(tabela);
  },
};
```

Em `src/models.js`, antes do `module.exports`:

```js
const texto = DataTypes.STRING;

const Manifestacao = sequelize.define('manifestacao', {
  reg: { type: texto(20), unique: true },
  protocolo: texto(40),
  status: {
    type: DataTypes.ENUM('rascunho', 'registrado', 'encaminhado', 'em_analise', 'respondido', 'concluido'),
    allowNull: false,
    defaultValue: 'rascunho',
  },
  classificacao: texto(20),
  identificacao: texto(20),
  sexo: texto(20),
  meio: texto(30),
  nome: texto(160),
  endereco: texto(160),
  bairro: texto(160),
  cep: texto(12),
  email: texto(160),
  telefone: texto(40),
  celular: texto(40),
  assunto: texto(160),
  relato: DataTypes.TEXT,
  motivo: texto(160),
  medicamento: texto(160),
  unidadeCitada: texto(160),
  especialidade: texto(160),
  respostaFinal: DataTypes.TEXT,
  dataRegistro: DataTypes.DATEONLY,
  dataConclusao: DataTypes.DATEONLY,
  versao: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  criadoPor: { type: DataTypes.INTEGER, allowNull: false },
});

const Encaminhamento = sequelize.define('encaminhamento', {
  manifestacaoId: { type: DataTypes.INTEGER, allowNull: false },
  unidadeId: { type: DataTypes.INTEGER, allowNull: false },
  dataEnvio: { type: DataTypes.DATEONLY, allowNull: false },
  prazo: { type: DataTypes.DATEONLY, allowNull: false },
  dataResposta: DataTypes.DATEONLY,
  resposta: DataTypes.TEXT,
});

const Historico = sequelize.define('historico', {
  manifestacaoId: { type: DataTypes.INTEGER, allowNull: false },
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  quando: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  campo: { type: texto(160), allowNull: false },
  antes: DataTypes.TEXT,
  depois: DataTypes.TEXT,
}, { timestamps: false });

const Contador = sequelize.define('contador', {
  nome: { type: texto(20), primaryKey: true },
  valor: { type: DataTypes.INTEGER, allowNull: false },
}, { timestamps: false });

Manifestacao.hasMany(Encaminhamento, { as: 'encaminhamentos', foreignKey: 'manifestacaoId' });
Manifestacao.hasMany(Historico, { as: 'historico', foreignKey: 'manifestacaoId' });
Encaminhamento.belongsTo(Unidade, { as: 'unidade', foreignKey: 'unidadeId' });
Historico.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });
```

E o export:

```js
module.exports = {
  sequelize, Usuario, Unidade, UnidadeApelido, Manifestacao, Encaminhamento, Historico, Contador,
};
```

`src/services/manifestacao.js`:

```js
const { Transaction } = require('sequelize');
const { sequelize, Manifestacao, Encaminhamento, Historico, Unidade, Usuario } = require('../models');
const { Erro } = require('../http');
const { sigiloso, ocultar } = require('./carta');

const CAMPOS = [
  'protocolo', 'classificacao', 'identificacao', 'sexo', 'meio', 'nome', 'endereco', 'bairro', 'cep',
  'email', 'telefone', 'celular', 'assunto', 'relato', 'motivo', 'medicamento', 'unidadeCitada',
  'especialidade', 'respostaFinal', 'dataRegistro',
];
const OBRIGATORIOS = { classificacao: 'Classificação', identificacao: 'Identificação', meio: 'Meio' };

function normalizar(dados) {
  const r = Object.fromEntries(CAMPOS.map((c) => [c, dados[c] || null]));
  if (sigiloso(r)) r.respostaFinal = ocultar(r.respostaFinal, r.nome);
  return r;
}

function exigirObrigatorios(m) {
  const faltam = Object.entries(OBRIGATORIOS).filter(([c]) => !m[c]).map(([, rotulo]) => rotulo);
  if (faltam.length) throw new Erro(400, `Preencha: ${faltam.join(', ')}`);
}

async function anotar(t, m, usuarioId, campo, antes, depois) {
  if ((antes ?? null) === (depois ?? null)) return;
  await Historico.create({ manifestacaoId: m.id, usuarioId, campo, antes, depois }, { transaction: t });
}

async function completa(id) {
  const m = await Manifestacao.findByPk(id, {
    include: [
      { model: Encaminhamento, as: 'encaminhamentos', include: { model: Unidade, as: 'unidade', attributes: ['id', 'nome'] } },
      { model: Historico, as: 'historico', include: { model: Usuario, as: 'usuario', attributes: ['nome'] } },
    ],
    order: [
      [{ model: Encaminhamento, as: 'encaminhamentos' }, 'id', 'ASC'],
      [{ model: Historico, as: 'historico' }, 'id', 'DESC'],
    ],
  });
  if (!m) throw new Erro(404, 'Registro não encontrado');
  return m;
}

// READ COMMITTED: o MariaDB 11.8 recusa FOR UPDATE sobre leitura antiga em REPEATABLE READ.
const emTransacao = (fn) => sequelize.transaction(
  { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
  fn,
);

async function travar(t, id, versao) {
  const m = await Manifestacao.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
  if (!m) throw new Erro(404, 'Registro não encontrado');
  if (m.versao !== versao) throw new Erro(409, 'Registro alterado por outra pessoa. Recarregue.');
  return m;
}

// Único caminho de alteração: trava a linha, confere a versão, anota a mudança de status.
async function alterar(id, versao, usuarioId, fn) {
  await emTransacao(async (t) => {
    const m = await travar(t, id, versao);
    const antes = m.status;
    await fn(m, t);
    await anotar(t, m, usuarioId, 'status', antes, m.status);
    m.versao += 1;
    await m.save({ transaction: t });
  });
  return completa(id);
}

async function criar(dados, usuarioId) {
  const m = await Manifestacao.create({ ...normalizar(dados), criadoPor: usuarioId });
  return completa(m.id);
}

const editar = (id, versao, dados, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  const novos = normalizar(dados);
  if (m.status !== 'rascunho') {
    exigirObrigatorios(novos);
    if (!novos.dataRegistro) throw new Erro(400, 'Preencha: Data do registro');
  }
  for (const c of CAMPOS) await anotar(t, m, usuarioId, c, m[c], novos[c]);
  m.set(novos);
});

const excluir = (id, versao) => emTransacao(async (t) => {
  const m = await travar(t, id, versao);
  if (m.status !== 'rascunho') throw new Erro(400, 'Só rascunho pode ser excluído');
  await m.destroy({ transaction: t });
});

module.exports = { alterar, anotar, completa, criar, editar, excluir, exigirObrigatorios };
```

`src/routes/manifestacoes.js`:

```js
const { Router } = require('express');
const { z } = require('zod');
const servico = require('../services/manifestacao');
const { validar } = require('../http');

const rotas = Router();

const curto = (max = 160) => z.string().trim().max(max).nullish();
const longo = z.string().trim().max(20000).nullish();
const lista = (...valores) => z.union([z.enum(valores), z.literal('')]).nullish();
const data = z.union([z.iso.date(), z.literal('')]).nullish();
const versao = z.coerce.number().int().positive();

const campos = {
  protocolo: curto(40),
  classificacao: lista('Solicitação', 'Reclamação', 'Elogio', 'Denúncia', 'Informação', 'Sugestão'),
  identificacao: lista('Identificado', 'Anônimo', 'Sigilo'),
  sexo: curto(20),
  meio: lista('Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'),
  nome: curto(), endereco: curto(), bairro: curto(), cep: curto(12), email: curto(),
  telefone: curto(40), celular: curto(40), assunto: curto(), relato: longo, motivo: curto(),
  medicamento: curto(), unidadeCitada: curto(), especialidade: curto(), respostaFinal: longo,
  dataRegistro: data,
};

rotas.post('/', async (req, res) => {
  res.status(201).json(await servico.criar(validar(z.object(campos), req.body), req.usuario.id));
});

rotas.get('/:id', async (req, res) => res.json(await servico.completa(req.params.id)));

rotas.put('/:id', async (req, res) => {
  const dados = validar(z.object({ ...campos, versao }), req.body);
  res.json(await servico.editar(req.params.id, dados.versao, dados, req.usuario.id));
});

rotas.delete('/:id', async (req, res) => {
  const q = validar(z.object({ versao }), req.query);
  await servico.excluir(req.params.id, q.versao);
  res.status(204).end();
});

module.exports = rotas;
```

Em `src/app.js`, antes de `app.use(tratarErro)`:

```js
app.use('/api/manifestacoes', exigirSessao, exigirSenhaTrocada, require('./routes/manifestacoes'));
```

- [ ] **Step 4: Rodar** — `npm test`; Expected: passam todos menos `só rascunho pode ser excluído` (falta `registrar`, Task 3).

- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: rascunho com historico e versao"`

---

### Task 3: REG, concluir e reabrir

**Files:** Modify `src/services/manifestacao.js`, `src/routes/manifestacoes.js`, `tests/manifestacoes.test.js`

- [ ] **Step 1: Acrescentar os testes**

```js
test('registrar exige o mínimo', async () => {
  const r = await acao(await criar(), 'registrar');
  assert.strictEqual(r.status, 400);
  assert.ok(r.corpo.erro.includes('Classificação'));
});

test('REG é sequencial e sem repetição mesmo em paralelo', async () => {
  const rascunhos = [];
  for (let i = 0; i < 5; i++) rascunhos.push(await criar(MINIMO));
  const rs = await Promise.all(rascunhos.map((m) => acao(m, 'registrar')));
  assert.deepStrictEqual(rs.map((r) => r.corpo.reg).sort(), ['45674', '45675', '45676', '45677', '45678']);
  assert.strictEqual(rs[0].corpo.status, 'registrado');
  assert.ok(rs[0].corpo.dataRegistro);
});

test('registrado não perde os campos obrigatórios', async () => {
  const m = (await acao(await criar(MINIMO), 'registrar')).corpo;
  assert.strictEqual((await editar(m, {})).status, 400);
});

test('conclui e reabre', async () => {
  let m = await criar(MINIMO);
  assert.strictEqual((await acao(m, 'concluir')).status, 400);
  m = (await acao(m, 'registrar')).corpo;
  m = (await acao(m, 'concluir')).corpo;
  assert.strictEqual(m.status, 'concluido');
  assert.ok(m.dataConclusao);
  m = (await acao(m, 'reabrir')).corpo;
  assert.strictEqual(m.status, 'registrado');
  assert.strictEqual(m.dataConclusao, null);
  assert.ok(m.historico.some((h) => h.campo === 'status' && h.depois === 'concluido'));
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npm test`; Expected: os novos falham (404).

- [ ] **Step 3: Implementar**

Em `src/services/manifestacao.js`: acrescentar `Contador` ao require de `../models`, `const { hoje } = require('./datas');` e, antes do export:

```js
function calcularStatus(atual, encaminhamentos) {
  if (!encaminhamentos.length) return 'registrado';
  if (encaminhamentos.every((e) => e.dataResposta)) return 'respondido';
  return atual === 'em_analise' ? 'em_analise' : 'encaminhado';
}

const encaminhamentosDe = (t, m) => Encaminhamento.findAll({ where: { manifestacaoId: m.id }, transaction: t });

const registrar = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  if (m.status !== 'rascunho') throw new Erro(400, 'Registro já tem REG');
  exigirObrigatorios(m);
  const c = await Contador.findByPk('reg', { transaction: t, lock: t.LOCK.UPDATE });
  await c.update({ valor: c.valor + 1 }, { transaction: t });
  m.reg = String(c.valor);
  m.dataRegistro = m.dataRegistro || hoje();
  m.status = 'registrado';
});

const concluir = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m) => {
  if (['rascunho', 'concluido'].includes(m.status)) throw new Erro(400, 'Não é possível concluir');
  m.status = 'concluido';
  m.dataConclusao = hoje();
});

const reabrir = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  if (m.status !== 'concluido') throw new Erro(400, 'Registro não está concluído');
  m.status = calcularStatus('registrado', await encaminhamentosDe(t, m));
  m.dataConclusao = null;
});
```

Export passa a incluir `registrar, concluir, reabrir, calcularStatus, encaminhamentosDe`.

Em `src/routes/manifestacoes.js`, antes do export:

```js
for (const acao of ['registrar', 'concluir', 'reabrir']) {
  rotas.post(`/:id/${acao}`, async (req, res) => {
    const dados = validar(z.object({ versao }), req.body);
    res.json(await servico[acao](req.params.id, dados.versao, req.usuario.id));
  });
}
```

- [ ] **Step 4: Rodar e ver passar** — `npm test`; Expected: todos passam.

- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: numeracao REG, concluir e reabrir"`

---

### Task 4: Encaminhamentos e respostas

**Files:** Modify `src/services/manifestacao.js`, `src/routes/manifestacoes.js`, `tests/manifestacoes.test.js`

- [ ] **Step 1: Acrescentar os testes**

```js
const registrado = async () => (await acao(await criar(MINIMO), 'registrar')).corpo;
const unidades = async () => (await c('GET', '/api/unidades')).corpo;
const responder = (m, e, dados) => c('PATCH', `${BASE}/${m.id}/encaminhamentos/${e.id}`, { versao: m.versao, ...dados });

test('encaminha a duas unidades e só fica respondido com as duas respostas', async () => {
  const [u1, u2] = await unidades();
  let m = await registrado();
  m = (await acao(m, 'encaminhamentos', { unidadeId: u1.id, dataEnvio: '2026-12-01' })).corpo;
  assert.strictEqual(m.status, 'encaminhado');
  assert.strictEqual(m.encaminhamentos[0].prazo, '2026-12-16');
  m = (await acao(m, 'encaminhamentos', { unidadeId: u2.id })).corpo;
  m = (await acao(m, 'analise')).corpo;
  assert.strictEqual(m.status, 'em_analise');
  m = (await responder(m, m.encaminhamentos[0], { resposta: 'Resposta um' })).corpo;
  assert.strictEqual(m.status, 'em_analise');
  assert.ok(m.encaminhamentos[0].dataResposta);
  m = (await responder(m, m.encaminhamentos[1], { resposta: 'Resposta dois' })).corpo;
  assert.strictEqual(m.status, 'respondido');
  assert.ok(m.historico.some((h) => h.campo === `resposta (${u1.nome})`));
});

test('não encaminha rascunho nem unidade inexistente', async () => {
  const [u] = await unidades();
  assert.strictEqual((await acao(await criar(MINIMO), 'encaminhamentos', { unidadeId: u.id })).status, 400);
  assert.strictEqual((await acao(await registrado(), 'encaminhamentos', { unidadeId: 999999 })).status, 400);
});

test('remove encaminhamento sem resposta, nunca o respondido', async () => {
  const [u] = await unidades();
  let m = (await acao(await registrado(), 'encaminhamentos', { unidadeId: u.id })).corpo;
  const url = () => `${BASE}/${m.id}/encaminhamentos/${m.encaminhamentos[0].id}?versao=${m.versao}`;
  const respondida = (await responder(m, m.encaminhamentos[0], { resposta: 'ok' })).corpo;
  m = respondida;
  assert.strictEqual((await c('DELETE', url())).status, 400);
  m = (await responder(m, m.encaminhamentos[0], { resposta: '' })).corpo;
  m = (await c('DELETE', url())).corpo;
  assert.strictEqual(m.status, 'registrado');
  assert.strictEqual(m.encaminhamentos.length, 0);
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npm test`.

- [ ] **Step 3: Implementar**

Em `src/services/manifestacao.js`: trocar `const { hoje } = require('./datas');` por `const { hoje, somarDias } = require('./datas');` e acrescentar:

```js
function exigirAberto(m) {
  if (['rascunho', 'concluido'].includes(m.status)) throw new Erro(400, 'Registre ou reabra antes de encaminhar');
}

async function umEncaminhamento(t, m, id) {
  const e = await Encaminhamento.findOne({
    where: { id, manifestacaoId: m.id },
    include: { model: Unidade, as: 'unidade' },
    transaction: t,
  });
  if (!e) throw new Erro(404, 'Encaminhamento não encontrado');
  return e;
}

const encaminhar = (id, versao, dados, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  exigirAberto(m);
  const u = await Unidade.findByPk(dados.unidadeId, { transaction: t });
  if (!u?.ativa) throw new Erro(400, 'Unidade inválida ou desativada');
  const dataEnvio = dados.dataEnvio || hoje();
  const prazo = dados.prazo || somarDias(dataEnvio, 15);
  await Encaminhamento.create({ manifestacaoId: m.id, unidadeId: u.id, dataEnvio, prazo }, { transaction: t });
  await anotar(t, m, usuarioId, 'encaminhamento', null, `${u.nome} até ${prazo}`);
  m.status = 'encaminhado';
});

const responder = (id, versao, encId, dados, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  exigirAberto(m);
  const e = await umEncaminhamento(t, m, encId);
  const resposta = dados.resposta || null;
  const prazo = dados.prazo || e.prazo;
  const dataResposta = resposta ? dados.dataResposta || e.dataResposta || hoje() : null;
  await anotar(t, m, usuarioId, `resposta (${e.unidade.nome})`, e.resposta, resposta);
  await anotar(t, m, usuarioId, `prazo (${e.unidade.nome})`, e.prazo, prazo);
  await e.update({ resposta, prazo, dataResposta }, { transaction: t });
  m.status = calcularStatus(m.status, await encaminhamentosDe(t, m));
});

const desfazer = (id, versao, encId, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  exigirAberto(m);
  const e = await umEncaminhamento(t, m, encId);
  if (e.dataResposta) throw new Erro(400, 'Encaminhamento respondido não pode ser removido');
  await e.destroy({ transaction: t });
  await anotar(t, m, usuarioId, 'encaminhamento', e.unidade.nome, null);
  m.status = calcularStatus(m.status, await encaminhamentosDe(t, m));
});

const analise = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m) => {
  if (m.status !== 'encaminhado') throw new Erro(400, 'Só registro encaminhado entra em análise');
  m.status = 'em_analise';
});
```

Export passa a incluir `encaminhar, responder, desfazer, analise`.

Em `src/routes/manifestacoes.js`: incluir `'analise'` na lista do `for` e acrescentar antes do export:

```js
rotas.post('/:id/encaminhamentos', async (req, res) => {
  const dados = validar(z.object({ versao, unidadeId: z.coerce.number().int(), dataEnvio: data, prazo: data }), req.body);
  res.json(await servico.encaminhar(req.params.id, dados.versao, dados, req.usuario.id));
});

rotas.patch('/:id/encaminhamentos/:encId', async (req, res) => {
  const dados = validar(z.object({ versao, prazo: data, dataResposta: data, resposta: longo }), req.body);
  res.json(await servico.responder(req.params.id, dados.versao, req.params.encId, dados, req.usuario.id));
});

rotas.delete('/:id/encaminhamentos/:encId', async (req, res) => {
  const q = validar(z.object({ versao }), req.query);
  res.json(await servico.desfazer(req.params.id, q.versao, req.params.encId, req.usuario.id));
});
```

- [ ] **Step 4: Rodar e ver passar** — `npm test`.

- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: encaminhamentos e respostas"`

---

### Task 5: Lista, sugestões e textos

**Files:** Modify `src/routes/manifestacoes.js`, `tests/manifestacoes.test.js`

- [ ] **Step 1: Acrescentar os testes**

```js
test('lista com busca, status e unidade', async () => {
  const [u1, u2] = await unidades();
  await criar({ nome: 'Beltrana Inventada' });
  const m = await registrado();
  await acao(m, 'encaminhamentos', { unidadeId: u1.id });
  const total = async (qs) => (await c('GET', `${BASE}?${qs}`)).corpo.total;
  assert.strictEqual(await total(''), 2);
  assert.strictEqual(await total('q=Beltrana'), 1);
  assert.strictEqual(await total(`q=${m.reg}`), 1);
  assert.strictEqual(await total('status=encaminhado'), 1);
  assert.strictEqual(await total(`unidade=${u1.id}`), 1);
  assert.strictEqual(await total(`unidade=${u2.id}`), 0);
});

test('sugestões e textos', async () => {
  const [u] = await unidades();
  await criar({ motivo: 'Demora' });
  await criar({ motivo: 'Demora' });
  assert.deepStrictEqual((await c('GET', `${BASE}/sugestoes`)).corpo.motivo, ['Demora']);
  let m = await criar({ ...MINIMO, identificacao: 'Sigilo', nome: 'Fulano de Exemplo' });
  m = (await acao(m, 'registrar')).corpo;
  assert.strictEqual((await c('GET', `${BASE}/${m.id}/textos`)).corpo.carta, null);
  m = (await acao(m, 'encaminhamentos', { unidadeId: u.id })).corpo;
  await responder(m, m.encaminhamentos[0], { resposta: 'Atendido Fulano de Exemplo.' });
  const t = (await c('GET', `${BASE}/${m.id}/textos`)).corpo;
  assert.ok(t.carta.includes(m.reg));
  assert.ok(!t.carta.includes('Fulano'));
  assert.ok(!t.completo.includes('Fulano'));
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npm test`.

- [ ] **Step 3: Implementar** — em `src/routes/manifestacoes.js`, acrescentar no topo:

```js
const { Op } = require('sequelize');
const { Manifestacao, Encaminhamento, Unidade } = require('../models');
const { montarCarta, textoCompleto } = require('../services/carta');
const { hoje } = require('../services/datas');
```

e, **antes** de `rotas.get('/:id', …)`:

```js
const filtros = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().max(20).optional(),
  classificacao: z.string().max(20).optional(),
  unidade: z.coerce.number().int().optional(),
  de: data,
  ate: data,
  pagina: z.coerce.number().int().min(1).default(1),
});

rotas.get('/', async (req, res) => {
  const f = validar(filtros, req.query);
  const where = {};
  if (f.status) where.status = f.status;
  if (f.classificacao) where.classificacao = f.classificacao;
  if (f.de || f.ate) {
    where.dataRegistro = { ...(f.de && { [Op.gte]: f.de }), ...(f.ate && { [Op.lte]: f.ate }) };
  }
  if (f.q) {
    const parecido = { [Op.like]: `%${f.q}%` };
    where[Op.or] = [{ reg: parecido }, { protocolo: parecido }, { nome: parecido }];
  }
  if (f.unidade) {
    // ponytail: ids em memória; trocar por subconsulta se passar de dezenas de milhares.
    const linhas = await Encaminhamento.findAll({ where: { unidadeId: f.unidade }, attributes: ['manifestacaoId'], raw: true });
    where.id = linhas.map((l) => l.manifestacaoId);
  }
  const { rows, count } = await Manifestacao.findAndCountAll({
    where,
    attributes: ['id', 'reg', 'protocolo', 'status', 'classificacao', 'identificacao', 'nome', 'dataRegistro'],
    include: {
      model: Encaminhamento,
      as: 'encaminhamentos',
      attributes: ['prazo', 'dataResposta'],
      include: { model: Unidade, as: 'unidade', attributes: ['nome'] },
    },
    distinct: true,
    order: [['id', 'DESC']],
    limit: 50,
    offset: (f.pagina - 1) * 50,
  });
  res.json({ total: count, itens: rows });
});

rotas.get('/sugestoes', async (req, res) => {
  const campo = async (nome) => (await Manifestacao.findAll({
    attributes: [nome], where: { [nome]: { [Op.ne]: null } }, group: [nome], order: [[nome, 'ASC']],
  })).map((m) => m[nome]);
  const nomes = ['motivo', 'medicamento', 'especialidade', 'unidadeCitada'];
  const valores = await Promise.all(nomes.map(campo));
  res.json(Object.fromEntries(nomes.map((n, i) => [n, valores[i]])));
});

rotas.get('/:id/textos', async (req, res) => {
  const m = (await servico.completa(req.params.id)).toJSON();
  res.json({ completo: textoCompleto(m), carta: montarCarta(m, hoje()) });
});
```

- [ ] **Step 4: Rodar e ver passar** — `npm test`.

- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: lista, sugestoes e textos para copiar"`

---

### Task 6: Frontend — cópia e lista

**Files:** Create `frontend/src/copiar.ts`, `components/BotaoCopiar.tsx`, `pages/Registros.tsx`; Modify `frontend/src/api.ts`, `App.tsx`

- [ ] **Step 1: Criar**

`frontend/src/copiar.ts`:

```ts
// navigator.clipboard só existe em HTTPS ou localhost; a rede local é HTTP.
export async function copiar(texto: string) {
  if (window.isSecureContext && navigator.clipboard) return navigator.clipboard.writeText(texto)
  const area = document.createElement('textarea')
  area.value = texto
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.append(area)
  area.select()
  const ok = document.execCommand('copy')
  area.remove()
  if (!ok) throw new Error('Não foi possível copiar')
}
```

`frontend/src/components/BotaoCopiar.tsx`:

```tsx
import { useState } from 'react'
import { copiar } from '../copiar'

export default function BotaoCopiar({ obter, rotulo = 'Copiar', de }: { obter: () => string; rotulo?: string; de?: string }) {
  const [estado, setEstado] = useState('')

  async function clicar() {
    const texto = obter()
    if (!texto) return setEstado('Vazio')
    try {
      await copiar(texto)
      setEstado('Copiado')
    } catch {
      setEstado('Falhou')
    }
    setTimeout(() => setEstado(''), 1500)
  }

  return (
    <button type="button" className="botao-leve" onClick={clicar} aria-label={de ? `${rotulo} ${de}` : undefined}>
      <span aria-live="polite">{estado || rotulo}</span>
    </button>
  )
}
```

Em `frontend/src/api.ts`, acrescentar:

```ts
export const br = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '')

export const STATUS: Record<string, string> = {
  rascunho: 'Rascunho', registrado: 'Registrado', encaminhado: 'Encaminhado',
  em_analise: 'Em análise', respondido: 'Respondido', concluido: 'Concluído',
}
export const CLASSIFICACOES = ['Solicitação', 'Reclamação', 'Elogio', 'Denúncia', 'Informação', 'Sugestão']

export type Encaminhamento = {
  id: number
  unidadeId: number
  unidade: { nome: string }
  dataEnvio: string
  prazo: string
  dataResposta: string | null
  resposta: string | null
}

export type Manifestacao = {
  id: number
  versao: number
  reg: string | null
  status: string
  dataConclusao: string | null
  encaminhamentos: Encaminhamento[]
  historico: { id: number; quando: string; campo: string; antes: string | null; depois: string | null; usuario: { nome: string } }[]
} & Record<string, unknown>

export type Resumo = {
  id: number
  reg: string | null
  status: string
  classificacao: string | null
  identificacao: string | null
  nome: string | null
  dataRegistro: string | null
  encaminhamentos: { unidade: { nome: string } }[]
}
```

`frontend/src/pages/Registros.tsx`:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, br, CLASSIFICACOES, STATUS, type Resumo } from '../api'

export default function Registros() {
  // Filtros ficam só na memória: nome de cidadão não vai para o endereço nem para o histórico do navegador.
  const [filtro, setFiltro] = useState<Record<string, string>>({})
  const [pagina, setPagina] = useState(1)
  const [dados, setDados] = useState<{ total: number; itens: Resumo[] }>({ total: 0, itens: [] })
  const [unidades, setUnidades] = useState<{ id: number; nome: string }[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => { api<{ id: number; nome: string }[]>('/unidades').then(setUnidades).catch(() => {}) }, [])
  useEffect(() => {
    const qs = new URLSearchParams({ ...filtro, pagina: String(pagina) })
    api<{ total: number; itens: Resumo[] }>(`/manifestacoes?${qs}`)
      .then((d) => { setDados(d); setErro('') })
      .catch((x) => setErro(x.message))
  }, [filtro, pagina])

  function filtrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const campos = [...new FormData(e.currentTarget)].filter(([, v]) => v !== '')
    setPagina(1)
    setFiltro(Object.fromEntries(campos) as Record<string, string>)
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-bold">Registros</h1>
        <Link className="botao ml-auto" to="/registros/novo">Novo registro</Link>
      </div>
      <form onSubmit={filtrar} className="grid items-end gap-2 sm:grid-cols-4">
        <label>REG, protocolo ou nome<input name="q" /></label>
        <label>Status
          <select name="status">
            <option value="">Todos</option>
            {Object.entries(STATUS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </label>
        <label>Unidade
          <select name="unidade">
            <option value="">Todas</option>
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </label>
        <label>Classificação
          <select name="classificacao">
            <option value="">Todas</option>
            {CLASSIFICACOES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>De<input name="de" type="date" /></label>
        <label>Até<input name="ate" type="date" /></label>
        <button className="botao">Filtrar</button>
      </form>
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <p className="text-sm">{dados.total} registro(s)</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th>REG</th><th>Data</th><th>Status</th><th>Classificação</th><th>Cidadão</th><th>Unidades</th></tr></thead>
          <tbody>
            {dados.itens.map((m) => (
              <tr key={m.id}>
                <td><Link className="font-semibold text-blue-700 underline" to={`/registros/${m.id}`}>{m.reg ?? 'rascunho'}</Link></td>
                <td>{br(m.dataRegistro)}</td>
                <td>{STATUS[m.status]}</td>
                <td>{m.classificacao}</td>
                <td>{m.identificacao === 'Anônimo' || m.identificacao === 'Sigilo' ? m.identificacao : m.nome}</td>
                <td>{m.encaminhamentos.map((e) => e.unidade.nome).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button className="botao-leve" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <button className="botao-leve" disabled={pagina * 50 >= dados.total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>
    </section>
  )
}
```

Em `frontend/src/index.css`, trocar o seletor `input, select` por `input, select, textarea`.

Em `App.tsx`: importar `Navigate` de `react-router-dom` e `Registros`; o `<nav>` passa a aparecer para todos, com `<Link to="/registros">Registros</Link>` primeiro e os dois links de administração condicionados ao perfil; a rota `*` vira:

```tsx
<Route path="/registros" element={<Registros />} />
<Route path="*" element={<Navigate to="/registros" replace />} />
```

No `<header>`, acrescentar a classe `print:hidden`.

- [ ] **Step 2: Compilar** — `npm --prefix frontend run build`; Expected: `✓ built`.

- [ ] **Step 3: Commit** — `git add frontend/src && git commit -m "feat: lista de registros e botao de copiar"`

---

### Task 7: Frontend — tela do registro

**Files:** Create `frontend/src/pages/Registro.tsx`, `frontend/src/components/Encaminhamentos.tsx`; Modify `frontend/src/App.tsx`

- [ ] **Step 1: Criar**

`frontend/src/components/Encaminhamentos.tsx`:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { api, br, type Encaminhamento, type Manifestacao } from '../api'
import BotaoCopiar from './BotaoCopiar'

type Props = {
  m: Manifestacao
  bloqueado: boolean
  executar: (acao: () => Promise<Manifestacao>) => void
}

export default function Encaminhamentos({ m, bloqueado, executar }: Props) {
  const [unidades, setUnidades] = useState<{ id: number; nome: string; ativa: boolean }[]>([])
  useEffect(() => { api<typeof unidades>('/unidades').then(setUnidades).catch(() => {}) }, [])

  const url = `/manifestacoes/${m.id}/encaminhamentos`
  const fechado = m.status === 'concluido'

  function enviar(e: FormEvent<HTMLFormElement>, acao: (dados: Record<string, unknown>) => Promise<Manifestacao>) {
    e.preventDefault()
    const dados = Object.fromEntries(new FormData(e.currentTarget))
    executar(() => acao({ ...dados, versao: m.versao }))
  }

  const remover = (e: Encaminhamento) => {
    if (window.confirm(`Remover o encaminhamento para ${e.unidade.nome}?`)) {
      executar(() => api<Manifestacao>(`${url}/${e.id}?versao=${m.versao}`, 'DELETE'))
    }
  }

  return (
    <section className="flex flex-col gap-3 print:hidden">
      <h2 className="text-lg font-bold">Encaminhamentos</h2>
      {m.encaminhamentos.map((e) => (
        <form
          // chave pelos dados salvos: gravar uma linha não apaga o que se digita em outra
          key={`${e.id}|${e.prazo}|${e.dataResposta}|${e.resposta}`}
          onSubmit={(ev) => enviar(ev, (d) => api<Manifestacao>(`${url}/${e.id}`, 'PATCH', d))}
          className="flex flex-col gap-2 rounded border border-slate-200 bg-white p-3"
        >
          <p className="text-sm"><strong>{e.unidade.nome}</strong> · enviado em {br(e.dataEnvio)}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>Prazo<input name="prazo" type="date" defaultValue={e.prazo} /></label>
            <label>Respondido em<input name="dataResposta" type="date" defaultValue={e.dataResposta ?? ''} /></label>
          </div>
          <label>Resposta da unidade<textarea name="resposta" rows={4} defaultValue={e.resposta ?? ''} /></label>
          {!fechado && (
            <div className="flex flex-wrap gap-2">
              <button className="botao" disabled={bloqueado}>Salvar resposta</button>
              {!e.dataResposta && (
                <button type="button" className="botao-leve" disabled={bloqueado} onClick={() => remover(e)}>Remover</button>
              )}
              <BotaoCopiar obter={() => e.resposta ?? ''} de={`resposta de ${e.unidade.nome}`} />
            </div>
          )}
        </form>
      ))}
      {!fechado && (
        <form
          key={m.encaminhamentos.length}
          onSubmit={(ev) => enviar(ev, (d) => api<Manifestacao>(url, 'POST', d))}
          className="grid items-end gap-2 sm:grid-cols-4"
        >
          <label className="sm:col-span-2">Unidade
            <select name="unidadeId" required defaultValue="">
              <option value="" disabled>Escolha</option>
              {unidades.filter((u) => u.ativa).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </label>
          <label>Prazo (vazio: 15 dias)<input name="prazo" type="date" /></label>
          <button className="botao" disabled={bloqueado}>Encaminhar</button>
        </form>
      )}
    </section>
  )
}
```

`frontend/src/pages/Registro.tsx`:

```tsx
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, br, CLASSIFICACOES, STATUS, type Manifestacao } from '../api'
import BotaoCopiar from '../components/BotaoCopiar'
import Encaminhamentos from '../components/Encaminhamentos'

type Campo = { nome: string; rotulo: string; tipo?: 'date' | 'area' | 'escolha' | 'sugestao'; opcoes?: string[] }

const CAMPOS: Campo[] = [
  { nome: 'protocolo', rotulo: 'Protocolo' },
  { nome: 'dataRegistro', rotulo: 'Data do registro', tipo: 'date' },
  { nome: 'classificacao', rotulo: 'Classificação', tipo: 'escolha', opcoes: CLASSIFICACOES },
  { nome: 'identificacao', rotulo: 'Identificação', tipo: 'escolha', opcoes: ['Identificado', 'Anônimo', 'Sigilo'] },
  { nome: 'meio', rotulo: 'Meio', tipo: 'escolha', opcoes: ['Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'] },
  { nome: 'sexo', rotulo: 'Sexo', tipo: 'escolha', opcoes: ['Feminino', 'Masculino', 'Não informado'] },
  { nome: 'nome', rotulo: 'Nome do cidadão' },
  { nome: 'endereco', rotulo: 'Endereço' },
  { nome: 'bairro', rotulo: 'Bairro' },
  { nome: 'cep', rotulo: 'CEP' },
  { nome: 'email', rotulo: 'E-mail' },
  { nome: 'telefone', rotulo: 'Telefone' },
  { nome: 'celular', rotulo: 'Celular' },
  { nome: 'unidadeCitada', rotulo: 'Unidade citada', tipo: 'sugestao' },
  { nome: 'especialidade', rotulo: 'Especialidade', tipo: 'sugestao' },
  { nome: 'motivo', rotulo: 'Motivo', tipo: 'sugestao' },
  { nome: 'medicamento', rotulo: 'Medicamento', tipo: 'sugestao' },
  { nome: 'assunto', rotulo: 'Assunto' },
  { nome: 'relato', rotulo: 'Relato', tipo: 'area' },
]
const OCULTOS = ['nome', 'endereco', 'bairro', 'cep', 'email', 'telefone', 'celular']

export default function Registro() {
  const { id } = useParams()
  const irPara = useNavigate()
  const form = useRef<HTMLFormElement>(null)
  const [m, setM] = useState<Manifestacao | null>(null)
  const [textos, setTextos] = useState<{ completo: string; carta: string | null }>({ completo: '', carta: null })
  const [sugestoes, setSugestoes] = useState<Record<string, string[]>>({})
  const [identificacao, setIdentificacao] = useState('')
  const [sujo, setSujo] = useState(false)
  const [erro, setErro] = useState('')

  function receber(novo: Manifestacao | null) {
    setM(novo)
    setIdentificacao(String(novo?.identificacao ?? ''))
    setSujo(false)
    setErro('')
  }

  useEffect(() => { api<Record<string, string[]>>('/manifestacoes/sugestoes').then(setSugestoes).catch(() => {}) }, [])
  useEffect(() => {
    receber(null)
    if (id) api<Manifestacao>(`/manifestacoes/${id}`).then(receber).catch((x) => setErro(x.message))
  }, [id])
  useEffect(() => {
    if (m) api<typeof textos>(`/manifestacoes/${m.id}/textos`).then(setTextos).catch(() => {})
  }, [m?.id, m?.versao])

  async function executar(acao: () => Promise<Manifestacao>) {
    try {
      receber(await acao())
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = Object.fromEntries(new FormData(e.currentTarget))
    executar(async () => {
      if (m) return api<Manifestacao>(`/manifestacoes/${m.id}`, 'PUT', { ...dados, versao: m.versao })
      const novo = await api<Manifestacao>('/manifestacoes', 'POST', dados)
      irPara(`/registros/${novo.id}`, { replace: true })
      return novo
    })
  }

  const acao = (nome: string) => m && executar(() => api<Manifestacao>(`/manifestacoes/${m.id}/${nome}`, 'POST', { versao: m.versao }))

  async function excluir() {
    if (!m || !window.confirm('Excluir este rascunho? Não há como desfazer.')) return
    try {
      await api(`/manifestacoes/${m.id}?versao=${m.versao}`, 'DELETE')
      irPara('/registros')
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  const digitado = (nome: string) => (form.current?.elements.namedItem(nome) as HTMLInputElement | null)?.value ?? ''
  const semIdentificacao = identificacao === 'Anônimo' || identificacao === 'Sigilo'

  function usarCarta() {
    const campo = form.current?.elements.namedItem('respostaFinal') as HTMLTextAreaElement | null
    if (!campo || !textos.carta) return
    if (campo.value && !window.confirm('Substituir o texto atual pela carta gerada?')) return
    campo.value = textos.carta
    setSujo(true)
  }

  if (id && !m) return <p role="status">{erro || 'Carregando…'}</p>

  const registrado = !!m && m.status !== 'rascunho'

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link to="/registros" className="text-sm underline">← Lista</Link>
        <h1 className="text-xl font-bold">{m?.reg ? `REG ${m.reg}` : 'Rascunho'}</h1>
        {m && <span className="rounded bg-slate-200 px-2 py-1 text-xs">{STATUS[m.status]}</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          {m && <BotaoCopiar rotulo="Copiar tudo" obter={() => textos.completo} />}
          {m?.status === 'rascunho' && <button type="button" className="botao" disabled={sujo} onClick={() => acao('registrar')}>Registrar (gerar REG)</button>}
          {m?.status === 'rascunho' && <button type="button" className="botao-leve" onClick={excluir}>Excluir</button>}
          {m?.status === 'encaminhado' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('analise')}>Em análise</button>}
          {registrado && m.status !== 'concluido' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('concluir')}>Concluir</button>}
          {m?.status === 'concluido' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('reabrir')}>Reabrir</button>}
        </span>
      </div>
      {erro && <p role="alert" className="text-sm text-red-700 print:hidden">{erro}</p>}
      {sujo && <p role="status" className="text-sm text-amber-700 print:hidden">Há alterações não salvas. Salve antes das outras ações.</p>}
      {semIdentificacao && (
        <p className="rounded bg-amber-100 p-3 text-sm print:hidden">
          {identificacao}: não envie dados de identificação. Revise relato e respostas antes de copiar.
        </p>
      )}

      <form
        ref={form}
        key={m ? `${m.id}-${m.versao}` : 'novo'}
        onSubmit={salvar}
        onChange={(e) => {
          setSujo(true)
          const alvo = e.target as unknown as HTMLInputElement
          if (alvo.name === 'identificacao') setIdentificacao(alvo.value)
        }}
        className="grid gap-3 sm:grid-cols-2 print:hidden"
      >
        {CAMPOS.map((c) => {
          const valor = String(m?.[c.nome] ?? '')
          const copiavel = !(semIdentificacao && OCULTOS.includes(c.nome))
          return (
            <div key={c.nome} className={`flex items-end gap-1 ${c.tipo === 'area' ? 'sm:col-span-2' : ''}`}>
              <label className="flex-1">
                {c.rotulo}
                {c.tipo === 'area' ? (
                  <textarea name={c.nome} rows={8} defaultValue={valor} />
                ) : c.tipo === 'escolha' ? (
                  <select name={c.nome} defaultValue={valor}>
                    <option value="" />
                    {[...new Set([...(c.opcoes ?? []), ...(valor ? [valor] : [])])].map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : (
                  <input name={c.nome} type={c.tipo === 'date' ? 'date' : 'text'} defaultValue={valor} list={c.tipo === 'sugestao' ? `lista-${c.nome}` : undefined} autoComplete="off" />
                )}
              </label>
              {c.tipo === 'sugestao' && (
                <datalist id={`lista-${c.nome}`}>{sugestoes[c.nome]?.map((v) => <option key={v} value={v} />)}</datalist>
              )}
              {copiavel && <BotaoCopiar de={c.rotulo} obter={() => (c.tipo === 'date' ? br(digitado(c.nome)) : digitado(c.nome))} />}
            </div>
          )
        })}

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label>Resposta para o OuvidorSUS<textarea name="respostaFinal" rows={12} defaultValue={String(m?.respostaFinal ?? '')} /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="botao-leve" disabled={!textos.carta} onClick={usarCarta}>Gerar carta</button>
            <BotaoCopiar de="resposta final" obter={() => digitado('respostaFinal')} />
            <button type="button" className="botao-leve" disabled={sujo || !m?.respostaFinal} onClick={() => window.print()}>Imprimir carta</button>
          </div>
        </div>
        <button className="botao sm:col-span-2">{m ? 'Salvar alterações' : 'Salvar rascunho'}</button>
      </form>

      <pre className="hidden whitespace-pre-wrap font-serif text-base print:block">{String(m?.respostaFinal ?? '')}</pre>

      {registrado && <Encaminhamentos m={m} bloqueado={sujo} executar={executar} />}

      {m && m.historico.length > 0 && (
        <details className="print:hidden">
          <summary className="cursor-pointer text-lg font-bold">Histórico</summary>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {m.historico.map((h) => (
              <li key={h.id} className="break-words">
                {new Date(h.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · {h.usuario.nome} · <strong>{h.campo}</strong>: {h.antes ?? '(vazio)'} → {h.depois ?? '(vazio)'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
```

Em `App.tsx`, importar `Registro` e acrescentar antes da rota `*`:

```tsx
<Route path="/registros/novo" element={<Registro />} />
<Route path="/registros/:id" element={<Registro />} />
```

- [ ] **Step 2: Compilar** — `npm --prefix frontend run build`; Expected: `✓ built`.

- [ ] **Step 3: Commit** — `git add frontend/src && git commit -m "feat: tela do registro"`

---

### Task 8: Verificação e documentos

**Files:** Modify `docs/superpowers/specs/2026-12-13-ouvidoria-design.md`, `docs/CONTEXTO.md`, `CLAUDE.md`, `README.md`

- [ ] **Step 1:** `npm run migrar` (aplica a 004 no banco de desenvolvimento), `npm test && npm --prefix frontend run build`.
- [ ] **Step 2: Percurso no navegador** com conta de demonstração e dados inventados:
  1. Novo registro só com o assunto → salva rascunho.
  2. Completar e Registrar → REG 45674.
  3. Encaminhar a duas unidades; responder as duas → Respondido.
  4. Gerar carta, salvar, copiar, concluir, reabrir; conferir o histórico.
  5. Marcar Sigilo → botões de copiar somem dos campos de identificação; "Copiar tudo" sem nome.
  6. Filtros da lista; largura 375 px; console sem erros além dos esperados.
  7. Cópia por HTTP: abrir pelo IP da máquina na rede e copiar um campo.
- [ ] **Step 3: Limpar o ensaio.** No banco de desenvolvimento, apagar os registros inventados, voltar o contador a 45673 e desativar a conta de demonstração. **Conferir antes** que só há registros do ensaio:

```sql
DELETE FROM manifestacao;  -- só se todos forem do ensaio
UPDATE contador SET valor = 45673 WHERE nome = 'reg';
```

- [ ] **Step 4: Documentos** — na especificação, registrar os "Ajustes ao desenho" do topo deste plano (trocar `atualizado_em` por `versao`); em `CONTEXTO.md`, fase 2 concluída e o que se aprendeu; `CLAUDE.md` e `README.md`, estado.
- [ ] **Step 5: Commit** — `git add docs CLAUDE.md README.md && git commit -m "docs: fase 2 concluida"`
