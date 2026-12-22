# Acesso seguro (LGPD) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Termo de uso versionado com aceite anual, senha forte, sessão por inatividade, nomes anonimizados nas listas, tela protegida, trilha de acesso aos registros e as correções de segurança da revisão de 22/12/2026.

**Architecture:** Backend Express/Sequelize ganha duas tabelas só de inserção (`aceite_termo`, `acesso_registro`), um middleware `exigirTermo` ao lado de `exigirSenhaTrocada`, serviços pequenos (`termo`, `senha`, `anonimizar`, `acesso`) e o texto do termo em arquivo versionado. O frontend ganha as telas Termo, Orientações e Acessos, o componente `ProtecaoTela` e mudanças em Usuários, Trocar senha e na lista de registros.

**Tech Stack:** Node 22, Express 5, Sequelize 6 + MariaDB, zod 4, jsonwebtoken, bcryptjs, `node:test`; React 19, Vite, TypeScript, Tailwind 4.

**Especificação:** [2026-12-22-lgpd-acesso-design.md](../specs/2026-12-22-lgpd-acesso-design.md)

---

## Convenções

- Todos os comandos rodam em `E:\xampp\htdocs\Ouvidoria` (Git Bash).
- Testes: `npm test` recria o banco `ouvidoria_test` (desfaz e refaz as migrações). Para rodar um arquivo só, depois de a migração existir: `npx sequelize-cli db:migrate --env test && node --test --test-concurrency=1 tests/<arquivo>.test.js`.
- Todo teste carrega `./helpers` **antes** de qualquer `src/` (senão apaga o banco de desenvolvimento). Os arquivos novos abaixo já seguem isso.
- Dados nos testes são inventados. Nunca colar nome de cidadão real.
- Mensagens de commit sem acento, como as anteriores, terminadas com a linha `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (omitida abaixo para encurtar).
- Telas: seguir `docs/design/README.md` (cores só pelos nomes do tema, conferir claro e escuro).
- O banco de desenvolvimento tem dados reais de cidadãos: ao conferir telas no navegador, não deixar prints nem texto com nomes em conversas ou commits.

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/config/ambiente.js` (novo) | Valida `JWT_SECRET` na subida |
| `src/services/anonimizar.js` (novo) | `nomeParaLista(m)`: iniciais, `XXXX`, `null` |
| `src/services/senha.js` (novo) | `problema(senha, {login, nome})` |
| `src/services/termo.js` (novo) | Pendência, aceite, situação, contatos, texto preenchido |
| `src/services/acesso.js` (novo) | `registrar(...)` com deduplicação de 10 min |
| `src/termo/conteudo.js` (novo) | `VERSAO`, texto do termo e das orientações |
| `src/routes/termo.js` (novo) | `GET /api/termo`, `POST /api/termo/aceitar` |
| `src/routes/acessos.js` (novo) | `GET /api/acessos` (administrador) |
| `src/db/migrations/008-aceite-termo.js`, `009-acesso-registro.js` (novos) | Tabelas |
| `src/models.js`, `src/http.js`, `src/app.js`, `src/index.js`, `src/services/auth.js`, `src/routes/{auth,usuarios,manifestacoes,aparencia}.js` | Alterados |
| `frontend/src/components/{Secoes,ProtecaoTela}.tsx` (novos) | Texto em seções; cobertura de tela |
| `frontend/src/pages/{Termo,Orientacoes,Acessos}.tsx` (novos) | Telas |
| `frontend/src/{api.ts,App.tsx}`, `pages/{Usuarios,TrocarSenha,Registros}.tsx`, `components/CartaoRegistro.tsx` | Alterados |

---

### Task 1: Ambiente e escuta só local

**Files:**
- Create: `src/config/ambiente.js`
- Create: `tests/ambiente.test.js`
- Modify: `src/index.js`
- Modify: `frontend/vite.config.ts`
- Modify: `frontend/src/pages/Registros.tsx:47`
- Modify: `.env.example`

- [ ] **Step 1: Escrever o teste que falha**

`tests/ambiente.test.js`:

```js
const { test } = require('node:test');
const assert = require('node:assert');
const { validarAmbiente } = require('../src/config/ambiente');

test('recusa JWT_SECRET ausente ou curto', () => {
  assert.throws(() => validarAmbiente({}), /JWT_SECRET/);
  assert.throws(() => validarAmbiente({ JWT_SECRET: 'curto' }), /32 caracteres/);
});

test('aceita JWT_SECRET com 32 caracteres ou mais', () => {
  assert.doesNotThrow(() => validarAmbiente({ JWT_SECRET: 'x'.repeat(32) }));
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test tests/ambiente.test.js`
Expected: FAIL com `Cannot find module '../src/config/ambiente'`.

- [ ] **Step 3: Implementar**

`src/config/ambiente.js`:

```js
function validarAmbiente(env = process.env) {
  if (!env.JWT_SECRET) throw new Error('Defina JWT_SECRET no .env');
  if (env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET precisa ter 32 caracteres ou mais');
}

module.exports = { validarAmbiente };
```

`src/index.js` (substituir o conteúdo):

```js
const app = require('./app');
const { validarAmbiente } = require('./config/ambiente');

validarAmbiente();

const porta = Number(process.env.PORT || 3012);
// Só a própria máquina por padrão; o container de produção define HOST=0.0.0.0.
const host = process.env.HOST || '127.0.0.1';
app.listen(porta, host, () => console.log(`API em http://localhost:${porta}`));
```

`frontend/vite.config.ts`: trocar `host: true,` por `host: '127.0.0.1',`.

`frontend/src/pages/Registros.tsx` linha 47: trocar `<input name="q" type="search" />` por `<input name="q" type="search" autoComplete="off" />`.

`.env.example`: acrescentar ao fim:

```
# endereço em que a API escuta; em branco = só esta máquina. Container de produção: 0.0.0.0
HOST=
```

- [ ] **Step 4: Rodar e ver passar**

Run: `node --test tests/ambiente.test.js`
Expected: PASS (2 testes).

- [ ] **Step 5: Conferir a escuta**

O `node --watch` reinicia a API sozinho e o Vite recarrega a configuração. Rode:

```bash
netstat -ano | grep -E ":(3012|8085) .*LISTENING"
```

Expected: linhas com `127.0.0.1:3012` e `127.0.0.1:8085`, nenhuma com `0.0.0.0` nem `[::]`. Se o Vite não reiniciou, pare o processo da porta 8085 e rode `npm run dev:web` de novo.

- [ ] **Step 6: Commit**

```bash
git add src/config/ambiente.js tests/ambiente.test.js src/index.js frontend/vite.config.ts frontend/src/pages/Registros.tsx .env.example
git commit -m "fix: API e Vite so em 127.0.0.1, JWT_SECRET minimo, busca sem autocompletar"
```

---

### Task 2: Login e logout mais seguros

**Files:**
- Modify: `src/services/auth.js`
- Modify: `src/http.js` (exportar `tokenDoCookie`)
- Modify: `src/routes/auth.js`
- Create: `tests/seguranca-login.test.js`

- [ ] **Step 1: Escrever os testes que falham**

`tests/seguranca-login.test.js`:

```js
const { test, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const auth = require('../src/services/auth');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

test('login inexistente também confere uma senha (mesmo custo de tempo)', async () => {
  const espiao = mock.method(auth, 'conferirSenha');
  await s.cliente()('POST', '/api/auth/entrar', { login: 'ninguem', senha: 'qualquer-coisa' });
  assert.strictEqual(espiao.mock.callCount(), 1);
  espiao.mock.restore();
});

test('login de usuário inativo também confere uma senha', async () => {
  await criarUsuario({ login: 'inativo', ativo: false });
  const espiao = mock.method(auth, 'conferirSenha');
  await s.cliente()('POST', '/api/auth/entrar', { login: 'inativo', senha: SENHA });
  assert.strictEqual(espiao.mock.callCount(), 1);
  espiao.mock.restore();
});

test('sair invalida o cookie antigo', async () => {
  await criarUsuario();
  const entrada = await fetch(`${s.base}/api/auth/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Ouvidoria': '1' },
    body: JSON.stringify({ login: 'teste', senha: SENHA }),
  });
  const cookie = entrada.headers.getSetCookie()[0].split(';')[0];
  const com = { 'X-Ouvidoria': '1', Cookie: cookie };
  const c = s.cliente();
  assert.strictEqual((await c('GET', '/api/auth/eu', undefined, com)).status, 200);
  assert.strictEqual((await c('POST', '/api/auth/sair', undefined, com)).status, 204);
  assert.strictEqual((await c('GET', '/api/auth/eu', undefined, com)).status, 401);
});

test('poda falhas vencidas ao registrar nova falha', () => {
  mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  auth.registrarFalha('a|1');
  mock.timers.tick(16 * 60 * 1000);
  auth.registrarFalha('b|1');
  assert.strictEqual(auth.totalFalhas(), 1);
  mock.timers.reset();
  auth.zerarTentativas();
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test --test-concurrency=1 tests/seguranca-login.test.js`
Expected: FAIL (contagem 0 chamadas; `auth.totalFalhas is not a function`; `/sair` ainda dá 200 depois).

- [ ] **Step 3: Implementar em `src/services/auth.js`**

Acrescentar logo abaixo de `const hashSenha ...`:

```js
// Hash de uma senha que ninguém tem: gasta o mesmo tempo do bcrypt quando o login não existe.
const hashFalso = bcrypt.hash('senha-que-ninguem-tem', 12);
```

Substituir `registrarFalha` por:

```js
const registrarFalha = (id) => {
  for (const [chave, f] of falhas) if (Date.now() - f.desde >= JANELA) falhas.delete(chave);
  const f = falhas.get(id);
  if (!f) falhas.set(id, { total: 1, desde: Date.now() });
  else f.total += 1;
};
const totalFalhas = () => falhas.size;
```

E no `module.exports`:

```js
module.exports = {
  hashSenha, conferirSenha, hashFalso, senhaTemporaria, emitirToken, lerToken,
  bloqueado, registrarFalha, limparFalhas, zerarTentativas, totalFalhas,
};
```

- [ ] **Step 4: Implementar em `src/http.js`**

Acrescentar acima de `exigirSessao`:

```js
const tokenDoCookie = (req) => /(?:^|;\s*)sessao=([^;]+)/.exec(req.headers.cookie || '')?.[1];
```

Em `exigirSessao`, trocar a linha `const token = ...` por `const token = tokenDoCookie(req);`. Incluir `tokenDoCookie` no `module.exports`.

- [ ] **Step 5: Implementar em `src/routes/auth.js`**

Importar `tokenDoCookie`: `const { Erro, validar, publico, abrirSessao, exigirSessao, tokenDoCookie } = require('../http');`

Em `/entrar`, trocar o bloco da conferência por:

```js
  const usuario = await Usuario.findOne({ where: { login } });
  // Sempre confere uma senha: o tempo não revela se o login existe.
  const certa = await auth.conferirSenha(senha, usuario?.senhaHash ?? await auth.hashFalso);
  if (!usuario?.ativo || !certa) {
    auth.registrarFalha(id);
    throw new Erro(401, 'Login ou senha inválidos');
  }
```

Substituir a rota `/sair` por:

```js
rotas.post('/sair', async (req, res) => {
  try {
    const dados = auth.lerToken(tokenDoCookie(req));
    const u = await Usuario.findByPk(dados.sub);
    // encerra a sessão em todos os dispositivos: o cookie copiado antes deixa de valer
    if (u && u.sessaoVersao === dados.v) await u.update({ sessaoVersao: u.sessaoVersao + 1 });
  } catch { /* sem sessão válida: só apaga o cookie */ }
  res.clearCookie('sessao');
  res.status(204).end();
});
```

- [ ] **Step 6: Rodar e ver passar, depois a suíte**

Run: `node --test --test-concurrency=1 tests/seguranca-login.test.js`
Expected: PASS (4 testes).
Run: `npm test`
Expected: tudo passa (inclui os 67 anteriores).

- [ ] **Step 7: Commit**

```bash
git add src/services/auth.js src/http.js src/routes/auth.js tests/seguranca-login.test.js
git commit -m "fix: login com tempo uniforme, sair invalida token, poda de falhas"
```

---

### Task 3: Anonimização dos nomes nas listas

**Files:**
- Create: `src/services/anonimizar.js`
- Create: `tests/anonimizar.test.js`
- Modify: `src/routes/manifestacoes.js:64-78`
- Modify: `frontend/src/components/CartaoRegistro.tsx`

- [ ] **Step 1: Escrever os testes que falham**

`tests/anonimizar.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { nomeParaLista } = require('../src/services/anonimizar');

test('iniciais, ignorando partículas', () => {
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: 'Maria da Silva Souza' }), 'M. S. S.');
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: 'Ana' }), 'A.');
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: '  joão   dos  santos ' }), 'J. S.');
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: 'Érica Lima' }), 'É. L.');
});

test('vazio, Sigilo e Anônimo', () => {
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: '' }), null);
  assert.strictEqual(nomeParaLista({ identificacao: null, nome: null }), null);
  assert.strictEqual(nomeParaLista({ identificacao: 'Sigilo', nome: 'Fulano de Exemplo' }), 'XXXX');
  assert.strictEqual(nomeParaLista({ identificacao: 'Anônimo', nome: 'Fulano de Exemplo' }), null);
});

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

test('a lista nunca devolve o nome completo; a ficha devolve', async () => {
  await criarUsuario();
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'teste', senha: SENHA });
  const ident = await c('POST', '/api/manifestacoes', { identificacao: 'Identificado', nome: 'Maria da Silva Souza' });
  await c('POST', '/api/manifestacoes', { identificacao: 'Sigilo', nome: 'Fulano de Exemplo' });
  await c('POST', '/api/manifestacoes', { identificacao: 'Anônimo', nome: 'Beltrano de Exemplo' });

  const lista = await c('GET', '/api/manifestacoes');
  assert.deepStrictEqual(lista.corpo.itens.map((i) => i.nome), [null, 'XXXX', 'M. S. S.']);
  const bruto = JSON.stringify(lista.corpo);
  for (const nome of ['Maria', 'Silva', 'Souza', 'Fulano', 'Beltrano']) assert.ok(!bruto.includes(nome), nome);

  const achada = await c('GET', '/api/manifestacoes?q=Fulano');
  assert.deepStrictEqual(achada.corpo.itens.map((i) => i.nome), ['XXXX']);

  const ficha = await c('GET', `/api/manifestacoes/${ident.corpo.id}`);
  assert.strictEqual(ficha.corpo.nome, 'Maria da Silva Souza');
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test --test-concurrency=1 tests/anonimizar.test.js`
Expected: FAIL com `Cannot find module '../src/services/anonimizar'`.

- [ ] **Step 3: Implementar**

`src/services/anonimizar.js`:

```js
// Nome que pode aparecer em listas: o nome inteiro só existe na ficha aberta.
const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function iniciais(nome) {
  const letras = String(nome ?? '').trim().split(/\s+/)
    .filter((p) => p && !PARTICULAS.has(p.toLowerCase()))
    .map((p) => `${[...p][0].toUpperCase()}.`);
  return letras.length ? letras.join(' ') : null;
}

function nomeParaLista(m) {
  if (m.identificacao === 'Sigilo') return 'XXXX';
  if (m.identificacao === 'Anônimo') return null;
  return iniciais(m.nome);
}

module.exports = { nomeParaLista };
```

`src/routes/manifestacoes.js`: acrescentar o import `const { nomeParaLista } = require('../services/anonimizar');` junto dos outros e trocar a linha final da rota `GET /` (`res.json({ total: count, itens: rows });`) por:

```js
  res.json({ total: count, itens: rows.map((r) => ({ ...r.toJSON(), nome: nomeParaLista(r) })) });
```

`frontend/src/components/CartaoRegistro.tsx`: remover a linha `const oculto = ...` e trocar a linha de `pessoa` por:

```tsx
  const pessoa = (m.identificacao === 'Anônimo' ? 'Anônimo' : m.nome) || 'Sem nome'
```

- [ ] **Step 4: Rodar e ver passar, depois a suíte e o build**

Run: `node --test --test-concurrency=1 tests/anonimizar.test.js`
Expected: PASS (3 testes).
Run: `npm test && npm --prefix frontend run build`
Expected: testes passam; `tsc` e `vite build` sem erro.

- [ ] **Step 5: Commit**

```bash
git add src/services/anonimizar.js tests/anonimizar.test.js src/routes/manifestacoes.js frontend/src/components/CartaoRegistro.tsx
git commit -m "feat: nomes anonimizados nas listas (iniciais, XXXX para sigilo)"
```

---

### Task 4: Senha forte

**Files:**
- Create: `src/services/senha.js`
- Create: `tests/senha.test.js`
- Modify: `src/routes/auth.js`
- Modify: `frontend/src/pages/TrocarSenha.tsx`

- [ ] **Step 1: Escrever os testes que falham**

`tests/senha.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { problema } = require('../src/services/senha');

const eu = { login: 'maria.souza', nome: 'Maria Aparecida Souza' };

test('recusa as senhas fracas', () => {
  const fracas = [
    'senha1234567', 'Password12345', 'qwertyuiop123', 'ouvidoria2026',
    'maria.souza#2026', 'mariaaparecida99', 'aaaaaaaaaaaa', 'abcdef-xyz-pq', '1234567890ab', 'zyxwvu-boa-tarde',
  ];
  for (const f of fracas) assert.ok(problema(f, eu), f);
});

test('aceita frases longas', () => {
  for (const ok of ['cafe-com-pao-na-chapa', 'Minha gata dorme no sofa', 'outra-senha-boa']) {
    assert.strictEqual(problema(ok, eu), null, ok);
  }
});

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

test('a troca de senha recusa a fraca com 400 e a mensagem', async () => {
  await criarUsuario({ login: 'ana', nome: 'Ana Maria Lima' });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'ana', senha: SENHA });
  const curta = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'curta' });
  assert.strictEqual(curta.status, 400);
  const comum = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'senha1234567' });
  assert.strictEqual(comum.status, 400);
  assert.match(comum.corpo.erro, /comum/);
  const nome = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'lima-e-maria-1' });
  assert.strictEqual(nome.status, 400);
  assert.strictEqual((await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'cafe-com-pao-na-chapa' })).status, 200);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test --test-concurrency=1 tests/senha.test.js`
Expected: FAIL com `Cannot find module '../src/services/senha'`.

- [ ] **Step 3: Implementar `src/services/senha.js`**

```js
// Regras da senha nova. A senha temporária gerada pelo sistema não passa por aqui.
const sem = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const soAlfaNum = (t) => sem(t).replace(/[^a-z0-9]/g, '');

// ponytail: lista curta, só os campeões de pt-BR e en; trocar por lista maior se o DPO pedir.
const COMUNS = [
  'password', 'senha123', 'senha1234', 'senhaforte', 'minhasenha', 'mudar123', 'trocar123', 'admin123', 'administrador',
  '12345678', '123456789', '1234567890', '0123456789', '987654321', '11111111', '00000000',
  'qwerty', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'abc12345', 'abcd1234', 'iloveyou', 'welcome', 'letmein',
  'americana', 'ouvidoria', 'prefeitura', 'saudesus', 'brasil', 'santos', 'corinthians', 'palmeiras', 'flamengo',
  'saopaulo', 'gremio', 'cruzeiro', 'vasco', 'botafogo', 'deusefiel', 'jesus123', 'amor1234', 'familia',
  'usuario', 'ouvidor', 'teste123', 'sistema', 'hospital', 'secretaria',
];

function comSequencia(s, n = 6) {
  let run = 1;
  let dir = 0;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    if (Math.abs(d) === 1 && (dir === 0 || d === dir)) {
      run += 1;
      dir = d;
    } else {
      run = Math.abs(d) === 1 ? 2 : 1;
      dir = Math.abs(d) === 1 ? d : 0;
    }
    if (run >= n) return true;
  }
  return false;
}

function problema(senha, { login = '', nome = '' } = {}) {
  const t = soAlfaNum(senha);
  if (COMUNS.some((c) => t.includes(c) && t.length - c.length <= 4)) {
    return 'Essa senha é muito comum. Use uma frase com várias palavras.';
  }
  const meuLogin = soAlfaNum(login);
  const partes = sem(nome).split(/[^a-z]+/).filter((p) => p.length >= 4);
  if ((meuLogin.length >= 3 && t.includes(meuLogin)) || partes.some((p) => t.includes(p))) {
    return 'A senha não pode conter o seu login nem o seu nome.';
  }
  if (/(.)\1{5,}/.test(t) || comSequencia(t)) {
    return 'Evite letras ou números repetidos ou em sequência (aaaaaa, 123456, abcdef).';
  }
  return null;
}

module.exports = { problema };
```

- [ ] **Step 4: Ligar na rota**

`src/routes/auth.js`: importar `const senhaForte = require('../services/senha');`, trocar a constante `senhaNova` por:

```js
const senhaNova = z.string().min(12, 'A senha deve ter 12 ou mais caracteres').max(72, 'A senha deve ter até 72 caracteres');
```

e em `rotas.post('/senha', ...)`, logo depois de `const u = req.usuario;` acrescentar:

```js
  const motivo = senhaForte.problema(nova, { login: u.login, nome: u.nome });
  if (motivo) throw new Erro(400, motivo);
```

- [ ] **Step 5: Tela de troca de senha**

`frontend/src/pages/TrocarSenha.tsx`: trocar o rótulo e os limites do campo `nova` por:

```tsx
      <label>Senha nova (12 ou mais caracteres)<input name="nova" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
```

e acrescentar, logo antes de `{erro && ...}`:

```tsx
      <ul className="list-disc pl-6 text-fraco">
        <li>Use uma frase longa que só você conhece.</li>
        <li>Não repita a senha de e-mail, banco ou outros sistemas.</li>
        <li>Não use seu nome, seu login nem 123456.</li>
        <li>Não compartilhe nem anote à vista. Um gerenciador de senhas ajuda.</li>
      </ul>
```

- [ ] **Step 6: Rodar e ver passar**

Run: `node --test --test-concurrency=1 tests/senha.test.js`
Expected: PASS (3 testes). Se uma senha da lista "fracas" passar, ajustar a lista `COMUNS` ou a regra e não o teste.
Run: `npm test && npm --prefix frontend run build`
Expected: tudo passa.

- [ ] **Step 7: Commit**

```bash
git add src/services/senha.js tests/senha.test.js src/routes/auth.js frontend/src/pages/TrocarSenha.tsx
git commit -m "feat: senha forte (12 caracteres, recusa comuns, nome, login e sequencias)"
```

---

### Task 5: Sessão por inatividade

**Files:**
- Modify: `src/services/auth.js`
- Modify: `src/http.js`
- Modify: `.env.example`
- Create: `tests/sessao.test.js`

- [ ] **Step 1: Escrever os testes que falham**

`tests/sessao.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const { iniciar, criarUsuario, limpar } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

const agora = () => Math.floor(Date.now() / 1000);
const token = (u, extra, opcoes = { expiresIn: '30m' }) =>
  jwt.sign({ sub: String(u.id), v: u.sessaoVersao, ...extra }, process.env.JWT_SECRET, opcoes);
const eu = (t) => fetch(`${s.base}/api/auth/eu`, { headers: { Cookie: `sessao=${t}`, 'X-Ouvidoria': '1' } });

test('sessão válida é reemitida a cada requisição com o mesmo início', async () => {
  const u = await criarUsuario();
  const ini = agora() - 3600;
  const res = await eu(token(u, { ini }));
  assert.strictEqual(res.status, 200);
  const novo = res.headers.getSetCookie()[0].split(';')[0].replace('sessao=', '');
  assert.strictEqual(jwt.verify(novo, process.env.JWT_SECRET).ini, ini);
});

test('passou de 8 horas desde o início: cai, mesmo ativo', async () => {
  const u = await criarUsuario();
  assert.strictEqual((await eu(token(u, { ini: agora() - 9 * 3600 }))).status, 401);
});

test('token vencido por inatividade cai', async () => {
  const u = await criarUsuario();
  const vencido = token(u, { ini: agora() - 3600, exp: agora() - 10 }, {});
  assert.strictEqual((await eu(vencido)).status, 401);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test --test-concurrency=1 tests/sessao.test.js`
Expected: FAIL (o primeiro teste não acha `ini` no token reemitido; o segundo recebe 200).

- [ ] **Step 3: Implementar em `src/services/auth.js`**

Trocar `emitirToken` por:

```js
// Sessão deslizante: o token vale INATIVIDADE_MIN minutos e é reemitido a cada requisição.
// `ini` é o início da sessão e nunca muda: depois de TETO_S, entra de novo.
const minutosInatividade = () => Number(process.env.INATIVIDADE_MIN || 30);
const TETO_S = 8 * 60 * 60;

const emitirToken = (u, ini = Math.floor(Date.now() / 1000)) => jwt.sign(
  { sub: String(u.id), v: u.sessaoVersao, ini },
  process.env.JWT_SECRET,
  { expiresIn: `${minutosInatividade()}m` },
);
```

e incluir `minutosInatividade, TETO_S` no `module.exports`.

- [ ] **Step 4: Implementar em `src/http.js`**

Importar: `const { lerToken, emitirToken, minutosInatividade, TETO_S } = require('./services/auth');`

Trocar `abrirSessao` por:

```js
function abrirSessao(res, usuario, ini) {
  res.cookie('sessao', emitirToken(usuario, ini), {
    httpOnly: true,
    sameSite: 'strict',
    // seguro por padrão em produção; COOKIE_SECURE=false só se realmente sem HTTPS
    secure: (process.env.COOKIE_SECURE ?? String(process.env.NODE_ENV === 'production')) === 'true',
    maxAge: minutosInatividade() * 60 * 1000,
  });
}
```

Em `exigirSessao`, depois de `if (!usuario?.ativo || usuario.sessaoVersao !== dados.v) throw ...;` e antes de `req.usuario = usuario;`, acrescentar:

```js
  const ini = dados.ini ?? dados.iat;
  if (Date.now() / 1000 - ini > TETO_S) throw new Erro(401, 'Entre novamente');
  abrirSessao(res, usuario, ini);
```

`.env.example`: acrescentar `# minutos sem uso até a sessão cair (padrão 30)` e `INATIVIDADE_MIN=30`.

- [ ] **Step 5: Rodar e ver passar, depois a suíte**

Run: `node --test --test-concurrency=1 tests/sessao.test.js`
Expected: PASS (3 testes).
Run: `npm test`
Expected: tudo passa.

- [ ] **Step 6: Commit**

```bash
git add src/services/auth.js src/http.js .env.example tests/sessao.test.js
git commit -m "feat: sessao expira por inatividade (30 min deslizantes, teto de 8 h)"
```

---

### Task 6: Termo de uso (backend)

**Files:**
- Create: `src/db/migrations/008-aceite-termo.js`
- Create: `src/termo/conteudo.js`
- Create: `src/services/termo.js`
- Create: `src/routes/termo.js`
- Create: `tests/termo.test.js`
- Modify: `src/models.js`, `src/http.js`, `src/app.js`, `src/index.js`
- Modify: `src/routes/auth.js`, `src/routes/usuarios.js`, `src/routes/aparencia.js`
- Modify: `tests/helpers.js`
- Modify: `.env.example`

- [ ] **Step 1: Migração**

`src/db/migrations/008-aceite-termo.js`:

```js
// Histórico de aceites do termo: só inserção, uma linha por aceite.
module.exports = {
  async up(q, S) {
    await q.createTable('aceite_termo', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      usuario_id: {
        type: S.INTEGER, allowNull: false, references: { model: 'usuario', key: 'id' }, onDelete: 'CASCADE',
      },
      versao: { type: S.STRING(20), allowNull: false },
      aceito_em: { type: S.DATE, allowNull: false },
      ip: S.STRING(45),
    });
    await q.addIndex('aceite_termo', ['usuario_id', 'aceito_em']);
  },
  down: (q) => q.dropTable('aceite_termo'),
};
```

- [ ] **Step 2: Modelo**

`src/models.js`: acrescentar antes do `module.exports`:

```js
const AceiteTermo = sequelize.define('aceite_termo', {
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  versao: { type: DataTypes.STRING(20), allowNull: false },
  aceitoEm: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  ip: DataTypes.STRING(45),
}, { timestamps: false });
```

e incluir `AceiteTermo` no `module.exports`.

- [ ] **Step 3: Texto do termo**

`src/termo/conteudo.js`:

```js
// Texto do termo e das orientações. Mudou o termo? Suba VERSAO: todos aceitam de novo.
// {controlador}, {encarregado}, {contato} e {incidente} vêm do .env (ver services/termo.js).
// Minuta: o DPO e o jurídico validam antes da produção.
const VERSAO = '2026-12-1';

const termo = [
  { titulo: '1. Quem é quem', itens: [
    'Controlador dos dados: {controlador}.',
    'Encarregado pelo tratamento de dados pessoais (DPO): {encarregado}. Contato: {contato}.',
    'Você é uma pessoa autorizada a usar este sistema para o trabalho da Ouvidoria.',
  ] },
  { titulo: '2. Para que os dados são usados', itens: [
    'O sistema guarda manifestações de cidadãos (reclamações, elogios, denúncias, solicitações). Elas podem trazer dados pessoais e dados de saúde, que a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018) considera sensíveis.',
    'O tratamento tem como base a execução de política pública de saúde e de ouvidoria pelo órgão público (LGPD, arts. 7º, III, 11, II, "b", e 23; Lei 13.460/2017).',
    'Os dados só podem ser usados para registrar, encaminhar, acompanhar e responder a manifestação. Nenhum outro uso é permitido.',
  ] },
  { titulo: '3. O que você pode fazer', itens: [
    'Abrir somente as manifestações de que precisa para o seu trabalho.',
    'Copiar texto do sistema apenas para o OuvidorSUS ou para a resposta ao cidadão, que são os destinos previstos.',
    'Pedir ao administrador a correção ou a atualização de dados.',
  ] },
  { titulo: '4. O que você não pode fazer', itens: [
    'Compartilhar seu login ou sua senha, ou deixar outra pessoa usar o sistema em seu nome.',
    'Tirar foto, print ou gravar a tela, nem enviar dados de cidadãos por WhatsApp, e-mail pessoal ou outro aplicativo fora do trabalho.',
    'Consultar manifestação por curiosidade, por interesse pessoal ou a pedido de quem não passou pela Ouvidoria.',
    'Usar o sistema em computador que não seja de confiança, ou deixar a tela aberta sem ninguém por perto.',
    'Levar dados para fora do trabalho, em papel, pen drive ou nuvem pessoal.',
  ] },
  { titulo: '5. Anônimo e sigilo', itens: [
    'Manifestação Anônima ou com Sigilo nunca pode ter o cidadão identificado em texto copiado, impresso ou falado.',
    'O sistema tira o nome desses textos, mas não encontra tudo: confira o relato antes de copiar.',
  ] },
  { titulo: '6. Senha e acesso', itens: [
    'A senha é pessoal e intransferível. Use 12 caracteres ou mais, de preferência uma frase.',
    'Troque a senha na hora se suspeitar que alguém a conhece.',
    'Clique em Sair ao terminar. O sistema também encerra a sessão depois de 30 minutos sem uso.',
  ] },
  { titulo: '7. O que o sistema registra', itens: [
    'Quem criou e alterou cada manifestação, e o que mudou.',
    'Quem abriu cada manifestação e quando. O administrador e o encarregado podem consultar esse registro para verificar o uso correto do sistema.',
    'O aceite deste termo: versão, data e endereço de rede.',
  ] },
  { titulo: '8. Incidentes', itens: [
    'Avise imediatamente {incidente} se perder equipamento, se suspeitar que sua senha vazou, se alguém acessou sem autorização ou se um dado for enviado à pessoa errada.',
    'Avisar rápido permite tomar providências e cumprir os prazos legais de comunicação. Não tente resolver sozinho nem esconder o fato.',
  ] },
  { titulo: '9. Responsabilidade', itens: [
    'O dever de sigilo continua depois que você deixar a Ouvidoria ou o cargo.',
    'O uso indevido pode gerar responsabilização administrativa, civil e penal, conforme a lei.',
  ] },
  { titulo: '10. Validade', itens: [
    'Este aceite vale por 12 meses ou até o termo mudar. Depois disso o sistema pede um novo aceite.',
  ] },
];

const orientacoes = [
  { titulo: 'Ao registrar e copiar', itens: [
    'Escolha a identificação certa: Identificado, Anônimo ou Sigilo.',
    'Nas listas, o nome aparece só com as iniciais, e em Sigilo aparece XXXX. Abra o registro apenas quando precisar.',
    'Antes de copiar um texto de Anônimo ou Sigilo, leia o relato e retire qualquer dado que identifique a pessoa.',
    'Depois de colar no OuvidorSUS, não guarde o texto em outro lugar. O que você copia fica na área de transferência até copiar outra coisa.',
  ] },
  { titulo: 'Sua senha', itens: [
    'Use uma frase longa que só você conhece (12 caracteres ou mais).',
    'Não repita a senha de e-mail, banco ou outros sistemas.',
    'Não anote à vista nem em arquivo no computador. Um gerenciador de senhas é uma boa opção.',
    'O sistema recusa senhas fáceis, como 123456, o seu nome ou o seu login.',
  ] },
  { titulo: 'Tela e computador', itens: [
    'A tela se cobre sozinha depois de 3 minutos parada. Para esconder na hora, use o botão Ocultar tela no menu.',
    'Bloqueie o computador (tecla Windows + L) quando se levantar.',
    'Não use o sistema em computador de uso público.',
  ] },
  { titulo: 'Golpes e cuidados', itens: [
    'Desconfie de mensagens, ligações ou e-mails que peçam sua senha. Ninguém da equipe precisa dela.',
    'Não instale programas ou extensões estranhas no computador de trabalho.',
  ] },
  { titulo: 'Se algo der errado', itens: [
    'Errou o destino de um texto, perdeu a senha ou viu algo estranho? Avise {incidente} na hora.',
    'Se esquecer a senha, peça ao administrador para criar outra.',
    'Dúvidas sobre dados pessoais: {encarregado}, {contato}.',
  ] },
];

module.exports = { VERSAO, termo, orientacoes };
```

- [ ] **Step 4: Escrever os testes que falham**

Primeiro `tests/helpers.js`: trocar o `require` de models por `const { sequelize, Usuario, AceiteTermo } = require('../src/models');`, acrescentar abaixo do `require('../src/services/auth')`:

```js
const { VERSAO } = require('../src/termo/conteudo');
```

Trocar `criarUsuario` por:

```js
// termo: false cria a pessoa sem aceite (para testar o bloqueio)
async function criarUsuario({ termo = true, ...dados } = {}) {
  const u = await Usuario.create({
    nome: 'Pessoa Teste',
    login: 'teste',
    perfil: 'ouvidor',
    trocarSenha: false,
    senhaHash: await auth.hashSenha(SENHA),
    ...dados,
  });
  if (termo) await AceiteTermo.create({ usuarioId: u.id, versao: VERSAO, ip: '127.0.0.1' });
  return u;
}
```

e em `limpar`, antes de `await Usuario.destroy(...)`, acrescentar `await sequelize.query('DELETE FROM aceite_termo');`.

`tests/termo.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { AceiteTermo } = require('../src/models');
const termo = require('../src/services/termo');
const { VERSAO, termo: secoes, orientacoes } = require('../src/termo/conteudo');

const DIA = 24 * 3600 * 1000;
let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

async function logado(dados = {}) {
  const u = await criarUsuario(dados);
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: u.login, senha: SENHA });
  return { c, u };
}

test('situacao: nunca, versão antiga, vencido e em dia', () => {
  const agora = Date.now();
  assert.strictEqual(termo.situacao(null), 'nunca');
  assert.strictEqual(termo.situacao({ versao: '0', aceitoEm: new Date(agora) }, agora), 'versão antiga');
  assert.strictEqual(termo.situacao({ versao: VERSAO, aceitoEm: new Date(agora - 366 * DIA) }, agora), 'vencido');
  assert.strictEqual(termo.situacao({ versao: VERSAO, aceitoEm: new Date(agora - 364 * DIA) }, agora), 'em dia');
});

test('o texto só usa marcadores conhecidos', () => {
  for (const sec of [...secoes, ...orientacoes]) {
    assert.ok(sec.titulo && sec.itens.length);
    for (const item of sec.itens) {
      for (const m of item.matchAll(/\{(\w+)\}/g)) assert.ok(['controlador', 'encarregado', 'contato', 'incidente'].includes(m[1]), m[1]);
    }
  }
});

test('sem aceite, o sistema bloqueia e o aceite libera', async () => {
  const { c } = await logado({ termo: false });
  const bloqueado = await c('GET', '/api/manifestacoes');
  assert.strictEqual(bloqueado.status, 403);
  assert.strictEqual(bloqueado.corpo.codigo, 'termo');
  assert.strictEqual((await c('GET', '/api/auth/eu')).corpo.termoPendente, true);
  assert.strictEqual((await c('GET', '/api/termo')).status, 200);

  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO, confirmo: true })).status, 204);
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 200);
  assert.strictEqual((await c('GET', '/api/auth/eu')).corpo.termoPendente, false);
  const linha = await AceiteTermo.findOne();
  assert.strictEqual(linha.versao, VERSAO);
  assert.ok(linha.ip);
});

test('recusa aceite sem confirmar ou com versão errada', async () => {
  const { c } = await logado({ termo: false });
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO })).status, 400);
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO, confirmo: false })).status, 400);
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: '0', confirmo: true })).status, 409);
  assert.strictEqual(await AceiteTermo.count(), 0);
});

test('aceite antigo, vencido ou de versão antiga volta a bloquear', async () => {
  const { c, u } = await logado({ termo: false });
  await AceiteTermo.create({ usuarioId: u.id, versao: VERSAO, aceitoEm: new Date(Date.now() - 366 * DIA) });
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 403);
  await AceiteTermo.create({ usuarioId: u.id, versao: '0', aceitoEm: new Date() });
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 403);
  await AceiteTermo.create({ usuarioId: u.id, versao: VERSAO, aceitoEm: new Date(Date.now() - 364 * DIA) });
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 200);
});

test('contatos vazios aparecem como não informado, preenchidos entram no texto', async () => {
  const { c } = await logado();
  const antes = { ...process.env };
  for (const k of ['LGPD_CONTROLADOR', 'LGPD_ENCARREGADO_NOME', 'LGPD_ENCARREGADO_CONTATO', 'LGPD_INCIDENTE_CONTATO']) delete process.env[k];
  let r = await c('GET', '/api/termo');
  assert.match(JSON.stringify(r.corpo.termo), /não informado/);
  process.env.LGPD_ENCARREGADO_NOME = 'Fulana Encarregada';
  process.env.LGPD_ENCARREGADO_CONTATO = 'dpo@exemplo.test';
  r = await c('GET', '/api/termo');
  const texto = JSON.stringify(r.corpo.termo);
  assert.match(texto, /Fulana Encarregada/);
  assert.match(texto, /dpo@exemplo\.test/);
  assert.deepStrictEqual(termo.contatosFaltando({ LGPD_CONTROLADOR: 'x' }).sort(), ['LGPD_ENCARREGADO_CONTATO', 'LGPD_ENCARREGADO_NOME']);
  Object.assign(process.env, antes);
});

test('administrador vê a situação do aceite de cada pessoa', async () => {
  const { c } = await logado({ login: 'adm', perfil: 'administrador' });
  await criarUsuario({ login: 'novo', termo: false });
  const lista = (await c('GET', '/api/usuarios')).corpo;
  assert.strictEqual(lista.find((u) => u.login === 'adm').termo.situacao, 'em dia');
  assert.strictEqual(lista.find((u) => u.login === 'novo').termo.situacao, 'nunca');
});
```

- [ ] **Step 5: Rodar e ver falhar**

Run: `npx sequelize-cli db:migrate --env test && node --test --test-concurrency=1 tests/termo.test.js`
Expected: FAIL com `Cannot find module '../src/services/termo'`.

- [ ] **Step 6: Serviço do termo**

`src/services/termo.js`:

```js
const { AceiteTermo } = require('../models');
const { VERSAO } = require('../termo/conteudo');

const VALIDADE_MS = 365 * 24 * 60 * 60 * 1000;
const NAO_INFORMADO = 'não informado (avise o administrador)';

const ultimo = (usuarioId) => AceiteTermo.findOne({ where: { usuarioId }, order: [['aceitoEm', 'DESC'], ['id', 'DESC']] });

function situacao(aceite, agora = Date.now()) {
  if (!aceite) return 'nunca';
  if (aceite.versao !== VERSAO) return 'versão antiga';
  return agora - new Date(aceite.aceitoEm).getTime() > VALIDADE_MS ? 'vencido' : 'em dia';
}

const pendente = async (usuarioId) => situacao(await ultimo(usuarioId)) !== 'em dia';
const aceitar = (usuarioId, ip) => AceiteTermo.create({ usuarioId, versao: VERSAO, ip });

const VARIAVEIS = {
  controlador: 'LGPD_CONTROLADOR',
  encarregado: 'LGPD_ENCARREGADO_NOME',
  contato: 'LGPD_ENCARREGADO_CONTATO',
};

function contatos(env = process.env) {
  const c = Object.fromEntries(Object.entries(VARIAVEIS).map(([k, v]) => [k, env[v] || NAO_INFORMADO]));
  c.incidente = env.LGPD_INCIDENTE_CONTATO || (env.LGPD_ENCARREGADO_CONTATO ? `${c.encarregado} (${c.contato})` : NAO_INFORMADO);
  return c;
}

const contatosFaltando = (env = process.env) => Object.values(VARIAVEIS).filter((v) => !env[v]);

const preencher = (secoes, c) => secoes.map((s) => ({
  titulo: s.titulo,
  itens: s.itens.map((t) => t.replace(/\{(\w+)\}/g, (_, k) => c[k] ?? '')),
}));

module.exports = { ultimo, situacao, pendente, aceitar, contatos, contatosFaltando, preencher };
```

- [ ] **Step 7: Rotas, middleware e ligações**

`src/routes/termo.js`:

```js
const { Router } = require('express');
const { z } = require('zod');
const { Erro, validar } = require('../http');
const termo = require('../services/termo');
const conteudo = require('../termo/conteudo');

const rotas = Router();

rotas.get('/', async (req, res) => {
  const c = termo.contatos();
  const aceite = await termo.ultimo(req.usuario.id);
  res.json({
    versao: conteudo.VERSAO,
    termo: termo.preencher(conteudo.termo, c),
    orientacoes: termo.preencher(conteudo.orientacoes, c),
    contatos: c,
    aceite: aceite && { versao: aceite.versao, aceitoEm: aceite.aceitoEm, situacao: termo.situacao(aceite) },
  });
});

rotas.post('/aceitar', async (req, res) => {
  const dados = validar(z.object({ versao: z.string(), confirmo: z.literal(true) }), req.body);
  if (dados.versao !== conteudo.VERSAO) throw new Erro(409, 'O termo mudou. Recarregue a página e leia de novo.');
  await termo.aceitar(req.usuario.id, req.ip);
  res.status(204).end();
});

module.exports = rotas;
```

`src/http.js`: importar `const termo = require('./services/termo');`, trocar a classe `Erro` por:

```js
class Erro extends Error {
  constructor(status, mensagem, codigo) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}
```

acrescentar depois de `exigirSenhaTrocada`:

```js
async function exigirTermo(req, res, next) {
  if (await termo.pendente(req.usuario.id)) throw new Erro(403, 'Leia e aceite o termo de uso para continuar', 'termo');
  next();
}
```

em `tratarErro`, trocar o `return res.status(status).json(...)` por:

```js
  return res.status(status).json({ erro: status === 500 ? 'Erro interno' : erro.message, ...(erro.codigo && { codigo: erro.codigo }) });
```

e incluir `exigirTermo` no `module.exports`.

`src/app.js`: importar `exigirTermo` junto dos outros e trocar as linhas das rotas por:

```js
app.use('/api/termo', exigirSessao, require('./routes/termo'));
app.use('/api/unidades', exigirSessao, exigirSenhaTrocada, exigirTermo, require('./routes/unidades'));
app.use('/api/usuarios', exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin, require('./routes/usuarios'));
app.use('/api/manifestacoes', exigirSessao, exigirSenhaTrocada, exigirTermo, require('./routes/manifestacoes'));
app.use('/api/painel', exigirSessao, exigirSenhaTrocada, exigirTermo, require('./routes/painel'));
```

`src/routes/aparencia.js`: importar `exigirTermo` na linha do `require('../http')` e trocar `rotas.use(exigirSessao, exigirSenhaTrocada, exigirAdmin);` por `rotas.use(exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin);`.

`src/routes/auth.js`: importar `const termo = require('../services/termo');`, definir logo abaixo de `senhaNova`:

```js
const completo = async (u) => ({ ...publico(u), termoPendente: await termo.pendente(u.id) });
```

e trocar os quatro `res.json(publico(...))` por `res.json(await completo(...))`: em `/entrar` (`usuario`), `/eu` (`req.usuario`; a rota passa a ser `async (req, res) => res.json(await completo(req.usuario))`), `/senha` (`u`) e `/preferencias` (`req.usuario`).

`src/routes/usuarios.js`: importar `const { AceiteTermo } = require('../models');` (junto do `Usuario`) e `const termo = require('../services/termo');`, e trocar a rota `GET /` por:

```js
rotas.get('/', async (req, res) => {
  const usuarios = await Usuario.findAll({ order: [['nome', 'ASC']] });
  // ponytail: poucas pessoas, poucos aceites; lê tudo e fica com o último de cada uma.
  const ultimos = new Map();
  const aceites = await AceiteTermo.findAll({ order: [['aceitoEm', 'DESC'], ['id', 'DESC']], raw: true });
  for (const a of aceites) if (!ultimos.has(a.usuarioId)) ultimos.set(a.usuarioId, a);
  res.json(usuarios.map((u) => {
    const a = ultimos.get(u.id);
    return { ...publico(u), termo: { versao: a?.versao ?? null, aceitoEm: a?.aceitoEm ?? null, situacao: termo.situacao(a) } };
  }));
});
```

`src/index.js`: depois de `validarAmbiente();` acrescentar:

```js
const faltando = require('./services/termo').contatosFaltando();
if (faltando.length) console.warn(`LGPD: defina ${faltando.join(', ')} no .env (o termo mostra "não informado")`);
```

`.env.example`: acrescentar:

```
# contatos que aparecem no termo de uso (LGPD)
LGPD_CONTROLADOR=
LGPD_ENCARREGADO_NOME=
LGPD_ENCARREGADO_CONTATO=
# se vazio, vale o contato do encarregado
LGPD_INCIDENTE_CONTATO=
```

- [ ] **Step 8: Rodar e ver passar, depois a suíte**

Run: `node --test --test-concurrency=1 tests/termo.test.js`
Expected: PASS (7 testes).
Run: `npm test`
Expected: tudo passa. Se algum teste antigo falhar com 403 `termo`, ele cria usuário sem passar por `criarUsuario`: ajustar para usar o helper, nunca desligar `exigirTermo`.

- [ ] **Step 9: Commit**

```bash
git add src tests .env.example
git commit -m "feat: termo de uso versionado com aceite anual e bloqueio ate aceitar"
```

---

### Task 7: Trilha de acesso aos registros

**Files:**
- Create: `src/db/migrations/009-acesso-registro.js`
- Create: `src/services/acesso.js`
- Create: `src/routes/acessos.js`
- Create: `tests/acessos.test.js`
- Modify: `src/models.js`, `src/app.js`, `src/routes/manifestacoes.js`, `tests/helpers.js`

- [ ] **Step 1: Migração e modelo**

`src/db/migrations/009-acesso-registro.js`:

```js
// Trilha de quem abriu cada manifestação: só inserção.
module.exports = {
  async up(q, S) {
    const ref = (model) => ({
      type: S.INTEGER, allowNull: false, references: { model, key: 'id' }, onDelete: 'CASCADE',
    });
    await q.createTable('acesso_registro', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      usuario_id: ref('usuario'),
      manifestacao_id: ref('manifestacao'),
      acao: { type: S.ENUM('ver', 'copiar'), allowNull: false },
      em: { type: S.DATE, allowNull: false },
      ip: S.STRING(45),
    });
    await q.addIndex('acesso_registro', ['em']);
    await q.addIndex('acesso_registro', ['usuario_id', 'manifestacao_id', 'acao', 'em']);
  },
  down: (q) => q.dropTable('acesso_registro'),
};
```

`src/models.js`: acrescentar antes do `module.exports`:

```js
const AcessoRegistro = sequelize.define('acesso_registro', {
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  manifestacaoId: { type: DataTypes.INTEGER, allowNull: false },
  acao: { type: DataTypes.ENUM('ver', 'copiar'), allowNull: false },
  em: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  ip: DataTypes.STRING(45),
}, { timestamps: false });

AcessoRegistro.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });
AcessoRegistro.belongsTo(Manifestacao, { as: 'manifestacao', foreignKey: 'manifestacaoId' });
```

e incluir `AcessoRegistro` no `module.exports`.

`tests/helpers.js`: em `limpar`, antes de `DELETE FROM manifestacao`, acrescentar `await sequelize.query('DELETE FROM acesso_registro');`.

- [ ] **Step 2: Escrever os testes que falham**

`tests/acessos.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { AcessoRegistro } = require('../src/models');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

async function logado(login, perfil = 'ouvidor') {
  await criarUsuario({ login, perfil });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login, senha: SENHA });
  return c;
}

test('abrir grava ver, copiar grava copiar, lista não grava, repetição em 10 min não duplica', async () => {
  const c = await logado('ana');
  const { corpo: m } = await c('POST', '/api/manifestacoes', { identificacao: 'Identificado', nome: 'Fulano de Exemplo' });

  await c('GET', '/api/manifestacoes');
  assert.strictEqual(await AcessoRegistro.count(), 0);

  await c('GET', `/api/manifestacoes/${m.id}`);
  await c('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 1);

  await c('GET', `/api/manifestacoes/${m.id}/textos`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'copiar' } }), 1);

  await AcessoRegistro.update({ em: new Date(Date.now() - 11 * 60 * 1000) }, { where: { acao: 'ver' } });
  await c('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 2);
});

test('registro inexistente não grava nada', async () => {
  const c = await logado('ana');
  assert.strictEqual((await c('GET', '/api/manifestacoes/999999')).status, 404);
  assert.strictEqual(await AcessoRegistro.count(), 0);
});

test('só o administrador lê a trilha, sem nome do cidadão', async () => {
  const ouvidora = await logado('ana');
  const { corpo: m } = await ouvidora('POST', '/api/manifestacoes', { identificacao: 'Identificado', nome: 'Fulano de Exemplo' });
  await ouvidora('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual((await ouvidora('GET', '/api/acessos')).status, 403);

  const adm = await logado('adm', 'administrador');
  const r = await adm('GET', '/api/acessos');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.corpo.total, 1);
  assert.deepStrictEqual(Object.keys(r.corpo.itens[0]).sort(), ['acao', 'em', 'id', 'reg', 'usuario']);
  assert.strictEqual(r.corpo.itens[0].usuario, 'Pessoa Teste');
  assert.ok(!JSON.stringify(r.corpo).includes('Fulano'));

  const filtrado = await adm('GET', '/api/acessos?usuario=999999');
  assert.strictEqual(filtrado.corpo.total, 0);
});
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `npx sequelize-cli db:migrate --env test && node --test --test-concurrency=1 tests/acessos.test.js`
Expected: FAIL (nenhuma linha gravada; `/api/acessos` dá 404).

- [ ] **Step 4: Serviço e rotas**

`src/services/acesso.js`:

```js
const { Op } = require('sequelize');
const { AcessoRegistro } = require('../models');

const JANELA_MS = 10 * 60 * 1000;

// Mesma pessoa, mesmo registro e mesma ação em 10 minutos contam uma vez só.
async function registrar(usuarioId, manifestacaoId, acao, ip) {
  const recente = await AcessoRegistro.findOne({
    where: { usuarioId, manifestacaoId, acao, em: { [Op.gt]: new Date(Date.now() - JANELA_MS) } },
  });
  if (!recente) await AcessoRegistro.create({ usuarioId, manifestacaoId, acao, ip });
}

module.exports = { registrar };
```

`src/routes/manifestacoes.js`: importar `const acesso = require('../services/acesso');` e trocar as duas rotas de leitura por:

```js
rotas.get('/:id/textos', async (req, res) => {
  const m = (await servico.completa(req.params.id)).toJSON();
  await acesso.registrar(req.usuario.id, m.id, 'copiar', req.ip);
  res.json({ completo: textoCompleto(m), carta: montarCarta(m, hoje()) });
});

rotas.get('/:id', async (req, res) => {
  const m = await servico.completa(req.params.id);
  await acesso.registrar(req.usuario.id, m.id, 'ver', req.ip);
  res.json(m);
});
```

`src/routes/acessos.js`:

```js
const { Router } = require('express');
const { z } = require('zod');
const { Op } = require('sequelize');
const { AcessoRegistro, Usuario, Manifestacao } = require('../models');
const { validar } = require('../http');

const rotas = Router();
const dia = z.union([z.iso.date(), z.literal('')]).optional();
const filtros = z.object({
  usuario: z.coerce.number().int().optional(),
  de: dia,
  ate: dia,
  pagina: z.coerce.number().int().min(1).default(1),
});

// Nunca devolve nome do cidadão: só o REG.
rotas.get('/', async (req, res) => {
  const f = validar(filtros, req.query);
  const where = {};
  if (f.usuario) where.usuarioId = f.usuario;
  if (f.de || f.ate) {
    where.em = {
      ...(f.de && { [Op.gte]: new Date(`${f.de}T00:00:00-03:00`) }),
      ...(f.ate && { [Op.lte]: new Date(`${f.ate}T23:59:59-03:00`) }),
    };
  }
  const { rows, count } = await AcessoRegistro.findAndCountAll({
    where,
    include: [
      { model: Usuario, as: 'usuario', attributes: ['nome'] },
      { model: Manifestacao, as: 'manifestacao', attributes: ['reg'] },
    ],
    order: [['id', 'DESC']],
    limit: 50,
    offset: (f.pagina - 1) * 50,
  });
  res.json({
    total: count,
    itens: rows.map((a) => ({ id: a.id, em: a.em, acao: a.acao, usuario: a.usuario.nome, reg: a.manifestacao.reg })),
  });
});

module.exports = rotas;
```

`src/app.js`: acrescentar depois da linha do painel:

```js
app.use('/api/acessos', exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin, require('./routes/acessos'));
```

- [ ] **Step 5: Rodar e ver passar, depois a suíte**

Run: `node --test --test-concurrency=1 tests/acessos.test.js`
Expected: PASS (3 testes).
Run: `npm test`
Expected: tudo passa.

- [ ] **Step 6: Commit**

```bash
git add src tests
git commit -m "feat: trilha de acesso aos registros (quem abriu, quando) para o administrador"
```

---

### Task 8: Frontend (Termo, Orientações, Acessos, tela protegida)

**Files:**
- Modify: `frontend/src/api.ts`, `frontend/src/App.tsx`, `frontend/src/pages/Usuarios.tsx`
- Create: `frontend/src/components/Secoes.tsx`, `frontend/src/components/ProtecaoTela.tsx`
- Create: `frontend/src/pages/Termo.tsx`, `frontend/src/pages/Orientacoes.tsx`, `frontend/src/pages/Acessos.tsx`

O frontend não tem testes automatizados: a verificação é `tsc`/build e conferência no navegador (Step 9).

- [ ] **Step 1: `frontend/src/api.ts`**

Acrescentar campos ao tipo `Usuario`:

```ts
export type Usuario = {
  id: number
  nome: string
  login: string
  perfil: 'administrador' | 'ouvidor'
  ativo: boolean
  trocarSenha: boolean
  tamanhoLetra: number
  termoPendente?: boolean
  termo?: { versao: string | null; aceitoEm: string | null; situacao: string }
}
```

e trocar a linha `if (!res.ok) throw new Error(dados.erro)` por:

```ts
  if (!res.ok) {
    // o termo venceu no meio do trabalho: o App relê a conta e mostra a tela do termo
    if (res.status === 403 && dados.codigo === 'termo') window.dispatchEvent(new Event('termo-pendente'))
    throw new Error(dados.erro)
  }
```

- [ ] **Step 2: Seções de texto**

`frontend/src/components/Secoes.tsx`:

```tsx
export type Secao = { titulo: string; itens: string[] }

// Só texto: nada de HTML vindo do servidor.
export default function Secoes({ secoes }: { secoes: Secao[] }) {
  return (
    <div className="flex flex-col gap-5">
      {secoes.map((s) => (
        <section key={s.titulo}>
          <h3 className="text-xl font-bold">{s.titulo}</h3>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-6">
            {s.itens.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Tela do termo**

`frontend/src/pages/Termo.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { api } from '../api'
import Secoes, { type Secao } from '../components/Secoes'

type Dados = { versao: string; termo: Secao[] }

export default function Termo({ aoAceitar }: { aoAceitar: () => void }) {
  const [dados, setDados] = useState<Dados>()
  const [confirmo, setConfirmo] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => { api<Dados>('/termo').then(setDados).catch((x) => setErro(x.message)) }, [])

  async function aceitar() {
    setErro('')
    try {
      await api('/termo/aceitar', 'POST', { versao: dados!.versao, confirmo: true })
      aoAceitar()
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  const sair = () => api('/auth/sair', 'POST').then(() => window.location.replace('/'))

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4 py-10">
      <h1 className="text-4xl font-bold">Termo de uso e confidencialidade</h1>
      <p className="text-fraco">Leia com atenção antes de usar o sistema. Ele guarda dados de saúde de cidadãos. Versão {dados?.versao ?? '…'}.</p>
      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {dados && (
        <div tabIndex={0} aria-label="Texto do termo" className="cartao max-h-[55vh] overflow-y-auto">
          <Secoes secoes={dados.termo} />
        </div>
      )}
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-6" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
        Li o termo e me comprometo a cumpri-lo.
      </label>
      <div className="flex flex-wrap gap-3">
        <button className="botao" disabled={!confirmo || !dados} onClick={aceitar}>Aceito e quero continuar</button>
        <button className="botao-leve" onClick={sair}>Não aceito, sair</button>
      </div>
    </main>
  )
}
```

- [ ] **Step 4: Orientações**

`frontend/src/pages/Orientacoes.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { api } from '../api'
import Secoes, { type Secao } from '../components/Secoes'

type Dados = {
  versao: string
  termo: Secao[]
  orientacoes: Secao[]
  contatos: { controlador: string; encarregado: string; contato: string }
  aceite: { versao: string; aceitoEm: string; situacao: string } | null
}

export default function Orientacoes() {
  const [dados, setDados] = useState<Dados>()
  const [erro, setErro] = useState('')
  useEffect(() => { api<Dados>('/termo').then(setDados).catch((x) => setErro(x.message)) }, [])

  if (erro) return <p role="alert" className="font-bold">{erro}</p>
  if (!dados) return <p role="status">Carregando…</p>
  const { contatos, aceite } = dados

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-4xl font-bold">Orientações de uso</h1>
      <div className="cartao">
        <h2 className="text-[1.625rem] font-bold">Dúvidas ou problema com dados</h2>
        <p>Encarregado (DPO): <strong>{contatos.encarregado}</strong></p>
        <p>Contato: <strong>{contatos.contato}</strong></p>
        {aceite && (
          <p className="text-fraco">Seu último aceite do termo: {new Date(aceite.aceitoEm).toLocaleDateString('pt-BR')} (versão {aceite.versao}).</p>
        )}
      </div>
      <div className="cartao"><Secoes secoes={dados.orientacoes} /></div>
      <details className="cartao">
        <summary className="cursor-pointer text-[1.625rem] font-bold">Termo de uso e confidencialidade (versão {dados.versao})</summary>
        <div className="mt-4"><Secoes secoes={dados.termo} /></div>
      </details>
    </section>
  )
}
```

- [ ] **Step 5: Tela protegida**

`frontend/src/components/ProtecaoTela.tsx`:

```tsx
import { useEffect } from 'react'
import { api } from '../api'

const PARADO_MS = 3 * 60 * 1000
const PING_MS = 4 * 60 * 1000
const EVENTOS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

// Cobre a tela depois de 3 min sem uso. Enquanto a pessoa trabalha, avisa o servidor de tempos em tempos
// (a sessão cai com 30 min sem requisição, mesmo com alguém digitando um registro longo).
export default function ProtecaoTela({ coberta, aoMudar }: { coberta: boolean; aoMudar: (c: boolean) => void }) {
  useEffect(() => {
    let timer = 0
    let ultimoPing = Date.now()
    const armar = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => aoMudar(true), PARADO_MS)
    }
    const atividade = () => {
      if (coberta) return
      armar()
      if (Date.now() - ultimoPing > PING_MS) {
        ultimoPing = Date.now()
        api('/auth/eu').catch(() => {})
      }
    }
    if (!coberta) armar()
    EVENTOS.forEach((e) => window.addEventListener(e, atividade, { passive: true }))
    return () => {
      window.clearTimeout(timer)
      EVENTOS.forEach((e) => window.removeEventListener(e, atividade))
    }
  }, [coberta, aoMudar])

  if (!coberta) return null
  const descobrir = () => aoMudar(false)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tela protegida"
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg p-6 text-center"
      onClick={descobrir}
      onKeyDown={descobrir}
    >
      <div className="flex max-w-md flex-col items-center gap-4">
        <h2 className="text-3xl font-bold">Tela protegida</h2>
        <p className="text-fraco">Ficou um tempo sem uso, então os dados foram escondidos. Nada foi perdido.</p>
        <button className="botao" autoFocus onClick={descobrir}>Mostrar a tela</button>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Acessos (administrador)**

`frontend/src/pages/Acessos.tsx`:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

type Item = { id: number; em: string; acao: 'ver' | 'copiar'; usuario: string; reg: string | null }
const ACOES = { ver: 'Abriu', copiar: 'Copiou texto' }

export default function Acessos() {
  const [pessoas, setPessoas] = useState<Usuario[]>([])
  const [filtro, setFiltro] = useState({ usuario: '', de: '', ate: '' })
  const [pagina, setPagina] = useState(1)
  const [dados, setDados] = useState<{ total: number; itens: Item[] }>()
  const [erro, setErro] = useState('')

  useEffect(() => { api<Usuario[]>('/usuarios').then(setPessoas).catch(() => {}) }, [])
  useEffect(() => {
    const qs = new URLSearchParams({ ...filtro, pagina: String(pagina) })
    api<{ total: number; itens: Item[] }>(`/acessos?${qs}`).then(setDados).catch((x) => setErro(x.message))
  }, [filtro, pagina])

  function filtrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as typeof filtro
    setPagina(1)
    setFiltro(f)
  }

  const paginas = Math.max(1, Math.ceil((dados?.total ?? 0) / 50))

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-4xl font-bold">Acessos aos registros</h1>
        <p className="text-fraco">Quem abriu ou copiou cada registro e quando. Mostra o REG, nunca o nome do cidadão.</p>
      </div>
      <form onSubmit={filtrar} className="cartao grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] items-end gap-4">
        <label>Pessoa
          <select name="usuario" defaultValue="">
            <option value="">Todas</option>
            {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
        <label>De<input name="de" type="date" /></label>
        <label>Até<input name="ate" type="date" /></label>
        <button className="botao">Filtrar</button>
      </form>
      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {!dados ? <p role="status">Carregando…</p> : dados.total === 0 ? <p role="status" className="cartao">Nenhum acesso nesse período.</p> : (
        <ul className="flex flex-col gap-3">
          {dados.itens.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-[14px] border-2 border-borda bg-papel px-5 py-3">
              <strong className="w-32 tabular-nums">{a.reg ?? 'rascunho'}</strong>
              <span className="min-w-0 flex-[1_1_12rem] break-words">{a.usuario}</span>
              <span>{ACOES[a.acao]}</span>
              <span className="text-fraco tabular-nums">{new Date(a.em).toLocaleString('pt-BR')}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3">
        <button className="botao-leve" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina} de {paginas}</span>
        <button className="botao-leve" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>
    </section>
  )
}
```

- [ ] **Step 7: Usuários mostram o aceite**

`frontend/src/pages/Usuarios.tsx`: acrescentar logo acima do componente:

```tsx
const TERMO: Record<string, string> = {
  'em dia': 'Termo em dia', nunca: 'Termo não aceito', 'versão antiga': 'Termo desatualizado', vencido: 'Termo vencido',
}
```

e, logo depois do `<span>` do selo Ativo/Inativo, acrescentar:

```tsx
            {u.termo && (
              <span
                title={u.termo.aceitoEm ? `Último aceite: ${new Date(u.termo.aceitoEm).toLocaleDateString('pt-BR')} (versão ${u.termo.versao})` : 'Nunca aceitou'}
                className={`rounded-full px-4 py-1 font-bold ${u.termo.situacao === 'em dia' ? 'bg-suave text-suave-txt' : 'bg-aviso text-aviso-txt'}`}
              >
                {TERMO[u.termo.situacao]}
              </span>
            )}
```

- [ ] **Step 8: `App.tsx`**

Importar `Acessos`, `Orientacoes`, `ProtecaoTela`, `Termo`. Dentro de `App`, logo depois do `useState` de `usuario`, acrescentar `const [coberta, setCoberta] = useState(false)` e, depois do `useEffect` do `/auth/eu`:

```tsx
  // o termo venceu com a pessoa já dentro: relê a conta e cai na tela do termo
  useEffect(() => {
    const reler = () => api<Usuario>('/auth/eu').then(setUsuario).catch(() => {})
    window.addEventListener('termo-pendente', reler)
    return () => window.removeEventListener('termo-pendente', reler)
  }, [])
```

Trocar as linhas de gate e a função `sair` por:

```tsx
  if (usuario === undefined) return <p className="p-6">Carregando…</p>
  if (!usuario) return <Entrar aoEntrar={setUsuario} />
  if (usuario.termoPendente) return <Termo aoAceitar={() => api<Usuario>('/auth/eu').then(setUsuario)} />
  if (usuario.trocarSenha) return <TrocarSenha aoTrocar={setUsuario} />

  const sair = () => {
    if (telaComAlteracao() && !window.confirm('Você ainda não salvou. Sair e perder o que digitou?')) return
    // recarrega a página: nada da sessão anterior fica na memória
    api('/auth/sair', 'POST').then(() => window.location.replace('/'))
  }
```

No retorno principal, envolver tudo em fragmento, aplicar `inert` ao layout e renderizar a proteção ao lado (fora do `inert`):

```tsx
  return (
    <>
      <div className="flex min-h-screen flex-wrap" inert={coberta}>
        {/* nav e main como estão, com as mudanças abaixo */}
      </div>
      <ProtecaoTela coberta={coberta} aoMudar={setCoberta} />
    </>
  )
```

No `<nav>`: depois do link `Painel`, acrescentar `<NavLink to="/orientacoes" className={item}>Orientações</NavLink>`; depois do link `Aparência` (só administrador), acrescentar `{usuario.perfil === 'administrador' && <NavLink to="/acessos" className={item}>Acessos</NavLink>}`; e antes do botão `Sair`, acrescentar:

```tsx
        <button className="min-h-[3.4375rem] cursor-pointer rounded-[10px] border-2 border-menu-txt max-[860px]:flex-auto" onClick={() => setCoberta(true)}>Ocultar tela</button>
```

Nas rotas, acrescentar `{usuario.perfil === 'administrador' && <Route path="/acessos" element={<Acessos />} />}` e `<Route path="/orientacoes" element={<Orientacoes />} />`.

- [ ] **Step 9: Build e conferência no navegador**

Run: `npm --prefix frontend run build`
Expected: `tsc` e `vite build` sem erro.

Conferir em http://localhost:8085 (com os dois servidores de desenvolvimento rodando). Atenção: o banco de desenvolvimento tem dados reais; não copiar nomes para conversa nem commit.
1. Entrar com a conta do dono: aparece a tela **Termo**, botão desabilitado até marcar a caixa; **Não aceito, sair** volta ao login; aceitar leva ao Início.
2. Início: nomes aparecem como iniciais; Sigilo como `XXXX`; Anônimo como "Anônimo". Abrir um registro mostra o nome completo.
3. Menu: **Orientações** abre o guia, contatos e o termo; **Ocultar tela** cobre tudo com camada opaca, e clicar descobre.
4. Parar 3 minutos: a tela se cobre sozinha (para acelerar, em `ProtecaoTela.tsx` troque `PARADO_MS` por `10 * 1000`, confira e desfaça).
5. Administrador: **Usuários** mostra o selo do termo; **Acessos** lista a abertura feita no passo 2 com REG e sem nome.
6. Trocar senha: recusa `senha1234567` com a mensagem de senha comum.
7. Claro e escuro (Aparência): as telas novas ficam legíveis nos dois.

- [ ] **Step 10: Commit**

```bash
git add frontend/src
git commit -m "feat: telas do termo, orientacoes, acessos e protecao de tela"
```

---

### Task 9: Documentação e verificação final

**Files:**
- Modify: `docs/CONTEXTO.md`, `docs/DEPLOY.md`

- [ ] **Step 1: `docs/DEPLOY.md`**

Acrescentar ao fim:

```markdown
## Acesso seguro (LGPD)

- `.env` de produção também precisa de `LGPD_CONTROLADOR`, `LGPD_ENCARREGADO_NOME`, `LGPD_ENCARREGADO_CONTATO` (e `LGPD_INCIDENTE_CONTATO`, opcional). Sem elas o termo mostra "não informado" e a API avisa na subida.
- `HOST=0.0.0.0` só dentro do container; em desenvolvimento a API e o Vite escutam apenas em 127.0.0.1.
- `INATIVIDADE_MIN` (padrão 30) é o tempo sem uso até a sessão cair; o teto absoluto é 8 h.
- `JWT_SECRET` com 32 caracteres ou mais; a API recusa subir com menos.
- O servidor web não pode publicar `.env`, planilhas nem dumps (hoje, `.htaccess` em `E:\xampp\htdocs`; no nginx, `deny`). Em produção, servir só o `dist/` do frontend.
- Discos, dumps e backups com dado de saúde: disco cifrado (BitLocker), backup cifrado e cópia fora da máquina; descartar o que não for mais necessário.
- Mudar o texto do termo: editar `src/termo/conteudo.js` e subir `VERSAO`. Todos aceitam de novo no próximo acesso.
```

- [ ] **Step 2: `docs/CONTEXTO.md`**

Em "Onde estamos", acrescentar uma linha ao quadro de fases: `| LGPD: termo, senha, sessão, anonimização, trilha | concluída em <data> ([plano](superpowers/plans/2026-12-22-lgpd-acesso.md)) |` (usar a data real da conclusão). Em "Decisões", acrescentar:

```markdown
- **LGPD (22/12/2026):** termo versionado com aceite anual (`aceite_termo`), trilha de quem abriu cada registro (`acesso_registro`, só o administrador lê), nomes anonimizados nas listas (iniciais; `XXXX` em Sigilo), tela protegida após 3 min parado, sessão de 30 min deslizantes (teto 8 h), senha de 12+ caracteres com regras. Spec: `superpowers/specs/2026-12-22-lgpd-acesso-design.md`. Texto do termo é minuta: o DPO e o jurídico validam antes da produção.
- **Pendências do DPO:** prazo de retenção da trilha de acesso, ROPA/RIPD, política de descarte, direitos dos titulares (tramitam pelo OuvidorSUS).
- **Apache do `E:\docker`** monta `E:\xampp\htdocs` inteiro; `.htaccess` no projeto e na raiz do htdocs dão 403 em `.env`, planilha e dumps. Conferir com `curl` ao criar dump novo.
```

- [ ] **Step 3: Verificação final**

Run: `npm test && npm --prefix frontend run build`
Expected: todos os testes passam (os 67 anteriores mais os novos) e o build termina sem erro.

Run: `for u in "Ouvidoria/.env" "Ouvidoria/tabela%20registro_2026.xlsx" "ouvidoria-antes-da-fase3b.sql"; do echo "$u -> $(curl -s -o /dev/null -w '%{http_code}' http://localhost/$u)"; done`
Expected: três linhas `-> 403`.

Run: `netstat -ano | grep -E ":(3012|8085) .*LISTENING"`
Expected: só endereços `127.0.0.1`.

- [ ] **Step 4: Commit**

```bash
git add docs/CONTEXTO.md docs/DEPLOY.md
git commit -m "docs: LGPD no contexto e no deploy"
```

---

## Auto-revisão (cobertura da spec)

| Seção da spec | Tarefa |
|---|---|
| Fluxo (termo antes da troca de senha, pendência, revalidação) | 6 (backend), 8 (App: gate `termoPendente` antes de `trocarSenha`) |
| Dados `aceite_termo` | 6 |
| `conteudo.js`, serviço, rotas, `exigirTermo`, `termoPendente`, lista de usuários, contatos e aviso na subida | 6 |
| Senha forte | 4 |
| Sessão por inatividade | 5 (servidor), 8 (ping em `ProtecaoTela`) |
| Anonimização das listas | 3 |
| Cobertura de privacidade | 8 |
| Trilha de acesso (tabela, registrar, endpoint, tela) | 7, 8 |
| Falha 1 (Apache) | já aplicado (commit 664b5c2); conferido na Task 9 |
| Falha 2 (HOST/Vite) | 1 |
| Falha 3 (nome na lista) | 3 |
| Falhas 4, 5, 8 (sair, tempo de login, poda) | 2 |
| Falha 6 (`JWT_SECRET`) | 1 |
| Falha 7 (`autoComplete`) | 1 |
| Falha 9 (recarregar ao sair) | 8 |
| Falha 10 (painel pequeno) | sem mudança, por decisão da spec |
| Falha 11 (disco e backups) | 9 (DEPLOY.md) |
| Documentação | 9 |

Nomes conferidos entre tarefas: `nomeParaLista`, `problema`, `hashFalso`, `totalFalhas`, `minutosInatividade`, `TETO_S`, `tokenDoCookie`, `exigirTermo`, `termoPendente`, `AceiteTermo`, `AcessoRegistro`, `VERSAO`, `contatosFaltando`, `registrar`.
