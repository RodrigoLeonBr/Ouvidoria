# Aplicar o design ao sistema — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As telas existentes passam a seguir o guia de design, com perfil de aparência definido pelo administrador.

**Architecture:** Cores são variáveis CSS (`tema.css`) escolhidas por dois atributos no `<html>`. A tabela `aparencia` guarda os perfis; um fica em uso e o navegador o aplica ao carregar.

**Tech Stack:** React 19, Tailwind 4, Express 5, Sequelize, zod, `node:test`.

**Guia:** [docs/design/README.md](../../design/README.md). **Fora deste plano** (fase 3b/4): registro em blocos, "O que fazer agora", cartões na lista, tela Início, painel.

Antes de começar: `App.tsx`, `main.tsx` e `Registro.tsx` têm alterações não commitadas (aviso de sair sem salvar). Commitar essas primeiro.

---

### Task 1: Tema e estilos base

**Files:** Create `frontend/src/tema.css` · Modify `frontend/src/index.css`

- [ ] **Step 1:** `cp docs/design/tema.css frontend/src/tema.css`. No topo de `docs/design/tema.css`, acrescentar o comentário `/* Cópia em uso: frontend/src/tema.css. Mudar os dois. */`.
- [ ] **Step 2:** Substituir `frontend/src/index.css` por:

```css
@import "tailwindcss";
@import "./tema.css";

@layer base {
  body { @apply bg-bg text-texto; font: 19px/1.45 'Segoe UI', system-ui, sans-serif; }
  input, select, textarea { @apply w-full rounded-[10px] border-2 border-borda bg-papel px-3 text-texto; min-height: 55px; }
  textarea { @apply py-3; }
  input[type='checkbox'], input[type='radio'] { @apply w-auto; min-height: 0; }
  label { @apply flex flex-col gap-1 font-bold; }
  th, td { @apply border-b border-linha px-2 py-2 text-left align-top; }
  a { @apply text-forte; }
  :focus-visible { outline: 4px solid var(--foco); outline-offset: 2px; }
}

@utility botao {
  @apply inline-flex min-h-[55px] cursor-pointer items-center justify-center rounded-[10px] bg-pri px-6 font-bold text-pri-txt no-underline hover:brightness-110 disabled:opacity-50;
}

@utility botao-leve {
  @apply inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[10px] border-2 border-borda bg-papel px-4 font-bold text-forte disabled:opacity-50;
}

@utility cartao {
  @apply flex flex-col gap-4 rounded-[14px] border-2 border-borda bg-papel p-6;
}
```

- [ ] **Step 3:** `npm --prefix frontend run build` — esperado: sem erro.
- [ ] **Step 4:** Commit: `git add frontend/src/tema.css frontend/src/index.css docs/design/tema.css` e `git commit -m "feat: tema e estilos base do design"`.

### Task 2: API de aparência

**Files:** Create `src/db/migrations/005-aparencia.js` (usar o próximo número livre), `src/routes/aparencia.js`, `tests/aparencia.test.js` · Modify `src/models.js`, `src/app.js`

- [ ] **Step 1:** Criar `tests/aparencia.test.js`:

```js
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { Op } = require('sequelize');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { Aparencia } = require('../src/models');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(async () => {
  await limpar();
  await Aparencia.destroy({ where: { nome: { [Op.ne]: 'Azul Ouvidoria' } } });
  await Aparencia.update({ emUso: true }, { where: { nome: 'Azul Ouvidoria' } });
});

async function logado(perfil) {
  await criarUsuario({ perfil, login: perfil });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: perfil, senha: SENHA });
  return c;
}

test('perfil em uso é público: a tela de entrar precisa dele', async () => {
  const r = await s.cliente()('GET', '/api/aparencia/atual');
  assert.deepStrictEqual(r.corpo, { paleta: 'azul', fundo: 'claro' });
});

test('ouvidor não lista nem altera', async () => {
  const c = await logado('ouvidor');
  assert.strictEqual((await c('GET', '/api/aparencia')).status, 403);
  assert.strictEqual((await c('POST', '/api/aparencia', { nome: 'X1', paleta: 'verde', fundo: 'claro' })).status, 403);
});

test('administrador cria e aplica; só um fica em uso', async () => {
  const c = await logado('administrador');
  const novo = await c('POST', '/api/aparencia', { nome: 'Noite', paleta: 'roxo', fundo: 'escuro' });
  assert.strictEqual(novo.status, 201);
  assert.strictEqual((await c('POST', `/api/aparencia/${novo.corpo.id}/aplicar`)).status, 204);
  assert.deepStrictEqual((await c('GET', '/api/aparencia/atual')).corpo, { paleta: 'roxo', fundo: 'escuro' });
  assert.strictEqual(await Aparencia.count({ where: { emUso: true } }), 1);
});

test('recusa paleta desconhecida e perfil inexistente', async () => {
  const c = await logado('administrador');
  assert.strictEqual((await c('POST', '/api/aparencia', { nome: 'Y1', paleta: 'rosa', fundo: 'claro' })).status, 400);
  assert.strictEqual((await c('POST', '/api/aparencia/999999/aplicar')).status, 404);
});
```

- [ ] **Step 2:** `npm test` — esperado: FALHA (`Aparencia` não existe).
- [ ] **Step 3:** Criar `src/db/migrations/005-aparencia.js`:

```js
module.exports = {
  async up(q, S) {
    await q.createTable('aparencia', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      nome: { type: S.STRING(60), allowNull: false, unique: true },
      paleta: { type: S.STRING(20), allowNull: false },
      fundo: { type: S.STRING(10), allowNull: false },
      em_uso: { type: S.BOOLEAN, allowNull: false, defaultValue: false },
      criado_em: { type: S.DATE, allowNull: false },
      atualizado_em: { type: S.DATE, allowNull: false },
    });
    const agora = new Date();
    await q.bulkInsert('aparencia', [
      { nome: 'Azul Ouvidoria', paleta: 'azul', fundo: 'claro', em_uso: true, criado_em: agora, atualizado_em: agora },
    ]);
  },
  async down(q) {
    await q.dropTable('aparencia');
  },
};
```

- [ ] **Step 4:** Em `src/models.js`, antes de `module.exports`, e incluir `Aparencia` na lista exportada:

```js
const Aparencia = sequelize.define('aparencia', {
  nome: { type: DataTypes.STRING(60), allowNull: false, unique: true },
  paleta: { type: DataTypes.STRING(20), allowNull: false },
  fundo: { type: DataTypes.STRING(10), allowNull: false },
  emUso: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});
```

- [ ] **Step 5:** Criar `src/routes/aparencia.js`:

```js
const { Router } = require('express');
const { z } = require('zod');
const { sequelize, Aparencia } = require('../models');
const { Erro, validar, exigirSessao, exigirSenhaTrocada, exigirAdmin } = require('../http');

const rotas = Router();
const dados = z.object({
  nome: z.string().trim().min(2).max(60),
  paleta: z.enum(['azul', 'verde', 'roxo', 'grafite']),
  fundo: z.enum(['claro', 'escuro']),
});

rotas.get('/atual', async (req, res) => {
  const a = await Aparencia.findOne({ where: { emUso: true } });
  res.json({ paleta: a?.paleta ?? 'azul', fundo: a?.fundo ?? 'claro' });
});

rotas.use(exigirSessao, exigirSenhaTrocada, exigirAdmin);

async function buscar(id) {
  const a = await Aparencia.findByPk(id);
  if (!a) throw new Erro(404, 'Perfil não encontrado');
  return a;
}

rotas.get('/', async (req, res) => {
  res.json(await Aparencia.findAll({ order: [['nome', 'ASC']] }));
});

rotas.post('/', async (req, res) => {
  res.status(201).json(await Aparencia.create(validar(dados, req.body)));
});

rotas.patch('/:id', async (req, res) => {
  const novos = validar(dados.partial(), req.body);
  res.json(await (await buscar(req.params.id)).update(novos));
});

rotas.post('/:id/aplicar', async (req, res) => {
  const a = await buscar(req.params.id);
  await sequelize.transaction(async (transaction) => {
    await Aparencia.update({ emUso: false }, { where: { emUso: true }, transaction });
    await a.update({ emUso: true }, { transaction });
  });
  res.status(204).end();
});

module.exports = rotas;
```

- [ ] **Step 6:** Em `src/app.js`, depois da linha de `/api/auth`: `app.use('/api/aparencia', require('./routes/aparencia'));`
- [ ] **Step 7:** `npm test` — esperado: tudo passa. `npm run migrar`.
- [ ] **Step 8:** Commit: `feat: perfis de aparencia na API`.

### Task 3: Aplicar o perfil e tela Aparência

**Files:** Create `frontend/src/tema.ts`, `frontend/src/pages/Aparencia.tsx` · Modify `frontend/src/main.tsx`, `frontend/src/App.tsx`

- [ ] **Step 1:** Criar `frontend/src/tema.ts`:

```ts
import { api } from './api'

export type Aparencia = { paleta: string; fundo: string }

export function aplicarTema({ paleta, fundo }: Aparencia) {
  Object.assign(document.documentElement.dataset, { paleta, fundo })
}

export const carregarTema = () => api<Aparencia>('/aparencia/atual').then(aplicarTema).catch(() => {})
```

- [ ] **Step 2:** Em `main.tsx`: `import { carregarTema } from './tema'` e chamar `carregarTema()` antes de `createRoot`.
- [ ] **Step 3:** Criar `frontend/src/pages/Aparencia.tsx`:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { carregarTema, type Aparencia as Tema } from '../tema'

type Perfil = Tema & { id: number; nome: string; emUso: boolean }
const PALETAS = { azul: 'Azul', verde: 'Verde', roxo: 'Roxo', grafite: 'Grafite' }
const NOVO = { nome: '', paleta: 'azul', fundo: 'claro' }

export default function Aparencia() {
  const [perfis, setPerfis] = useState<Perfil[]>([])
  const [form, setForm] = useState<Tema & { id?: number; nome: string }>(NOVO)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  const listar = () => api<Perfil[]>('/aparencia').then(setPerfis)
  useEffect(() => { listar().catch((x) => setErro(x.message)) }, [])

  async function fazer(acao: () => Promise<unknown>, mensagem: string) {
    setErro(''); setAviso('')
    try {
      await acao()
      await listar()
      await carregarTema()
      setAviso(mensagem)
    } catch (x) { setErro((x as Error).message) }
  }

  function salvar(e: FormEvent) {
    e.preventDefault()
    const { id, nome, paleta, fundo } = form
    fazer(async () => {
      const salvo = await api<Perfil>(id ? `/aparencia/${id}` : '/aparencia', id ? 'PATCH' : 'POST', { nome, paleta, fundo })
      setForm(salvo)
    }, '✔ Perfil salvo')
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-4xl font-bold">Aparência do sistema</h1>
      <p className="text-fraco">O perfil aplicado vale para todas as pessoas, em todas as telas.</p>

      <div className="cartao">
        <h2 className="text-2xl font-bold">Perfis salvos</h2>
        {perfis.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3">
            <span className="mr-auto"><strong>{p.nome}</strong> — {PALETAS[p.paleta as keyof typeof PALETAS]}, fundo {p.fundo}</span>
            {p.emUso
              ? <strong>✔ Em uso</strong>
              : <button className="botao" onClick={() => fazer(() => api(`/aparencia/${p.id}/aplicar`, 'POST'), '✔ Aplicado para todos')}>Aplicar para todos</button>}
            <button className="botao-leve" onClick={() => setForm(p)}>Editar</button>
          </div>
        ))}
      </div>

      <form onSubmit={salvar} className="cartao">
        <h2 className="text-2xl font-bold">{form.id ? 'Editar perfil' : 'Novo perfil'}</h2>
        <label>Nome do perfil<input required minLength={2} maxLength={60} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
        <label>Cor principal
          <select value={form.paleta} onChange={(e) => setForm({ ...form, paleta: e.target.value })}>
            {Object.entries(PALETAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </label>
        <label>Fundo
          <select value={form.fundo} onChange={(e) => setForm({ ...form, fundo: e.target.value })}>
            <option value="claro">Claro</option>
            <option value="escuro">Escuro</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-3">
          <button className="botao">Salvar perfil</button>
          {form.id && <button type="button" className="botao-leve" onClick={() => setForm(NOVO)}>Criar outro</button>}
        </div>
      </form>
      <p role="status" className="font-bold">{aviso}</p>
      {erro && <p role="alert" className="font-bold">{erro}</p>}
    </section>
  )
}
```

A prévia do protótipo fica de fora: as variáveis de `tema.css` só resolvem no `<html>`. Acrescentar quando pedirem.

- [ ] **Step 4:** Em `App.tsx`: `import Aparencia from './pages/Aparencia'` e, junto das rotas de administrador, `{usuario.perfil === 'administrador' && <Route path="/aparencia" element={<Aparencia />} />}`.
- [ ] **Step 5:** `npm --prefix frontend run build` — sem erro. Commit: `feat: tela de aparencia`.

### Task 4: Menu lateral

**Files:** Modify `frontend/src/App.tsx`

- [ ] **Step 1:** `import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'` (tirar `Link` se o build acusar sem uso).
- [ ] **Step 2:** Substituir o `return (...)` final, mantendo as `<Route>` como estão, por:

```tsx
  const item = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[55px] items-center rounded-[10px] px-4 no-underline ${isActive ? 'bg-ativo font-bold text-ativo-txt' : 'text-menu-txt'}`

  return (
    <div className="flex min-h-screen flex-wrap">
      <nav aria-label="Menu principal" className="flex flex-[1_0_250px] flex-col gap-2 bg-menu p-4 text-menu-txt print:hidden">
        <strong className="px-3 pb-4 text-2xl">Ouvidoria SUS</strong>
        <NavLink to="/registros" className={item}>Registros</NavLink>
        {usuario.perfil === 'administrador' && <NavLink to="/usuarios" className={item}>Usuários</NavLink>}
        {usuario.perfil === 'administrador' && <NavLink to="/unidades" className={item}>Unidades</NavLink>}
        {usuario.perfil === 'administrador' && <NavLink to="/aparencia" className={item}>Aparência</NavLink>}
        <span className="mt-8 border-t border-borda px-3 pt-4">{usuario.nome}</span>
        <button className="min-h-[55px] cursor-pointer rounded-[10px] border-2 border-menu-txt" onClick={sair}>Sair</button>
      </nav>
      <main className="min-w-0 flex-[999_1_560px] p-6 md:p-10">
        <Routes>{/* as mesmas rotas de hoje, mais /aparencia */}</Routes>
      </main>
    </div>
  )
```

- [ ] **Step 3:** Responsivo (até 860 px o menu vira faixa no alto). No JSX acima, trocar as classes:
  - `<nav>`: acrescentar `max-[860px]:basis-full max-[860px]:flex-row max-[860px]:flex-wrap max-[860px]:items-center max-[860px]:p-3`
  - `<strong>`: acrescentar `max-[860px]:basis-full max-[860px]:pb-1`
  - constante `item`: acrescentar `max-[860px]:flex-auto max-[860px]:justify-center`
  - `<span>` com o nome: acrescentar `max-[860px]:hidden`
  - botão Sair: acrescentar `max-[860px]:flex-auto`
  - `<main>`: trocar `p-6 md:p-10` por `p-10 max-[860px]:p-4`
- [ ] **Step 4:** `npm run dev:web` e conferir a 375 px: `document.documentElement.scrollWidth` igual a `innerWidth` em cada tela.
- [ ] **Step 5:** Build sem erro. Commit: `feat: menu lateral responsivo`.

### Task 5: Cores e tamanhos nas telas existentes

**Files:** Modify `frontend/src/pages/*.tsx`, `frontend/src/components/*.tsx`

- [ ] **Step 1:** Listar o que trocar: `git grep -nE "(slate|gray|blue|red|green|amber|yellow)-[0-9]|bg-white|text-(xs|sm)" -- frontend/src/pages frontend/src/components`
- [ ] **Step 2:** Trocar conforme:

| De | Para |
|---|---|
| `bg-white` | `bg-papel` |
| `bg-slate-50`, `bg-slate-100` | `bg-neutro` |
| `text-slate-500` a `700` | `text-fraco` |
| `text-slate-900` | `text-texto` |
| `border-slate-200` | `border-linha` |
| `border-slate-300` | `border-borda` |
| `text-blue-700` | `text-forte` |
| `bg-blue-*` + `text-white` | `bg-pri text-pri-txt` |
| `text-red-*` (erro) | `font-bold` (manter `role="alert"`) |
| `bg-red-*`, `bg-amber-*`, `bg-yellow-*` | `bg-aviso text-aviso-txt` |
| `bg-green-*` | `bg-suave text-suave-txt` |
| `text-xs`, `text-sm` | remover |

- [ ] **Step 3:** Repetir o comando do Step 1 — esperado: nenhuma linha.
- [ ] **Step 4:** `npm test` e `npm --prefix frontend run build` — tudo passa.
- [ ] **Step 5:** `npm run dev:api` e `npm run dev:web`; em http://localhost:8085 conferir Entrar, Registros, Registro, Usuários, Unidades e Aparência em claro e escuro, a 1366×768 e 375 px, sem rolagem lateral; imprimir a carta no tema escuro e confirmar que sai preta no branco (se não sair, acrescentar ao `tema.css`: `@media print { :root, [data-fundo='escuro'] { --bg: #fff; --papel: #fff; --texto: #000; color-scheme: light; } }`).
- [ ] **Step 6:** Commit: `feat: telas no padrao do guia de design`. Atualizar `docs/CONTEXTO.md`.
