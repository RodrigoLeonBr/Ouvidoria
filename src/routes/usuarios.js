const { Router } = require('express');
const { z } = require('zod');
const { Usuario, AceiteTermo } = require('../models');
const auth = require('../services/auth');
const termo = require('../services/termo');
const { Erro, validar, publico } = require('../http');

const rotas = Router();
const campos = {
  nome: z.string().trim().min(3).max(120),
  perfil: z.enum(['administrador', 'ouvidor']),
};
const login = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,60}$/, 'use letras, números, ponto ou hífen');

async function buscar(id) {
  const u = await Usuario.findByPk(id);
  if (!u) throw new Erro(404, 'Usuário não encontrado');
  return u;
}

async function novaSenha() {
  const senha = auth.senhaTemporaria();
  return { senha, senhaHash: await auth.hashSenha(senha) };
}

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

rotas.post('/', async (req, res) => {
  const dados = validar(z.object({ ...campos, login }), req.body);
  const { senha, senhaHash } = await novaSenha();
  const u = await Usuario.create({ ...dados, senhaHash });
  res.status(201).json({ ...publico(u), senhaTemporaria: senha });
});

rotas.patch('/:id', async (req, res) => {
  const dados = validar(z.object({ ...campos, ativo: z.boolean() }).partial(), req.body);
  const u = await buscar(req.params.id);
  const tiraAcesso = dados.ativo === false || dados.perfil === 'ouvidor';
  if (u.id === req.usuario.id && tiraAcesso) throw new Erro(400, 'Não é possível remover o próprio acesso');
  await u.update(dados);
  res.json(publico(u));
});

rotas.post('/:id/redefinir-senha', async (req, res) => {
  const u = await buscar(req.params.id);
  const { senha, senhaHash } = await novaSenha();
  await u.update({ senhaHash, trocarSenha: true, sessaoVersao: u.sessaoVersao + 1 });
  res.json({ ...publico(u), senhaTemporaria: senha });
});

module.exports = rotas;
