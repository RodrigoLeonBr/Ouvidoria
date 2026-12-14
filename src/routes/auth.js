const { Router } = require('express');
const { z } = require('zod');
const { Usuario } = require('../models');
const auth = require('../services/auth');
const { Erro, validar, publico, abrirSessao, exigirSessao } = require('../http');

const rotas = Router();
const senhaNova = z.string().min(10).max(72);

rotas.post('/entrar', async (req, res) => {
  const { login, senha } = validar(z.object({ login: z.string().min(1), senha: z.string().min(1) }), req.body);
  const id = `${login.toLowerCase()}|${req.ip}`;
  if (auth.bloqueado(id)) throw new Erro(429, 'Muitas tentativas. Aguarde 15 minutos.');
  const usuario = await Usuario.findOne({ where: { login } });
  if (!usuario?.ativo || !(await auth.conferirSenha(senha, usuario.senhaHash))) {
    auth.registrarFalha(id);
    throw new Erro(401, 'Login ou senha inválidos');
  }
  auth.limparFalhas(id);
  abrirSessao(res, usuario);
  res.json(publico(usuario));
});

rotas.get('/eu', exigirSessao, (req, res) => res.json(publico(req.usuario)));

rotas.post('/senha', exigirSessao, async (req, res) => {
  const { atual, nova } = validar(z.object({ atual: z.string(), nova: senhaNova }), req.body);
  const u = req.usuario;
  if (!(await auth.conferirSenha(atual, u.senhaHash))) throw new Erro(400, 'Senha atual incorreta');
  if (atual === nova) throw new Erro(400, 'A senha nova deve ser diferente');
  await u.update({
    senhaHash: await auth.hashSenha(nova), trocarSenha: false, sessaoVersao: u.sessaoVersao + 1,
  });
  abrirSessao(res, u);
  res.json(publico(u));
});

rotas.post('/sair', (req, res) => {
  res.clearCookie('sessao');
  res.status(204).end();
});

module.exports = rotas;
