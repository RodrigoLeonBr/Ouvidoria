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
