const { Router } = require('express');
const { z } = require('zod');
const { Usuario } = require('../models');
const auth = require('../services/auth');
const senhaForte = require('../services/senha');
const termo = require('../services/termo');
const { Erro, validar, publico, abrirSessao, exigirSessao, tokenDoCookie } = require('../http');

const rotas = Router();
const senhaNova = z.string().min(12, 'A senha deve ter 12 ou mais caracteres').max(72, 'A senha deve ter até 72 caracteres');

const completo = async (u) => ({ ...publico(u), termoPendente: await termo.pendente(u.id) });

rotas.post('/entrar', async (req, res) => {
  const { login, senha } = validar(z.object({ login: z.string().min(1), senha: z.string().min(1) }), req.body);
  const id = `${login.toLowerCase()}|${req.ip}`;
  if (auth.bloqueado(id)) throw new Erro(429, 'Muitas tentativas. Aguarde 15 minutos.');
  const usuario = await Usuario.findOne({ where: { login } });
  // Sempre confere uma senha: o tempo não revela se o login existe.
  const certa = await auth.conferirSenha(senha, usuario?.senhaHash ?? await auth.hashFalso);
  if (!usuario?.ativo || !certa) {
    auth.registrarFalha(id);
    throw new Erro(401, 'Login ou senha inválidos');
  }
  auth.limparFalhas(id);
  abrirSessao(res, usuario);
  res.json(await completo(usuario));
});

rotas.get('/eu', exigirSessao, async (req, res) => res.json(await completo(req.usuario)));

rotas.post('/senha', exigirSessao, async (req, res) => {
  const { atual, nova } = validar(z.object({ atual: z.string(), nova: senhaNova }), req.body);
  const u = req.usuario;
  const motivo = senhaForte.problema(nova, { login: u.login, nome: u.nome });
  if (motivo) throw new Erro(400, motivo);
  if (!(await auth.conferirSenha(atual, u.senhaHash))) throw new Erro(400, 'Senha atual incorreta');
  if (atual === nova) throw new Erro(400, 'A senha nova deve ser diferente');
  await u.update({
    senhaHash: await auth.hashSenha(nova), trocarSenha: false, sessaoVersao: u.sessaoVersao + 1,
  });
  abrirSessao(res, u);
  res.json(await completo(u));
});

// Preferências da própria pessoa; a lista de tamanhos é a mesma de frontend/src/api.ts.
rotas.patch('/preferencias', exigirSessao, async (req, res) => {
  const dados = validar(z.object({ tamanhoLetra: z.literal([70, 80, 90, 100, 115, 130, 150]) }), req.body);
  await req.usuario.update(dados);
  res.json(await completo(req.usuario));
});

rotas.post('/sair', async (req, res) => {
  let dados;
  try { dados = auth.lerToken(tokenDoCookie(req)); } catch { /* sem sessão: só apaga o cookie */ }
  // encerra a sessão em todos os dispositivos; atômico: dispensa a leitura e a corrida entre /sair simultâneos
  if (dados) await Usuario.increment('sessaoVersao', { where: { id: dados.sub, sessaoVersao: dados.v } });
  res.clearCookie('sessao');
  res.status(204).end();
});

module.exports = rotas;
