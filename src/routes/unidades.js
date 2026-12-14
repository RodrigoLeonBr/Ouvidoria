const { Router } = require('express');
const { z } = require('zod');
const { Unidade, UnidadeApelido } = require('../models');
const { chave } = require('../services/unidades');
const { Erro, validar, exigirAdmin } = require('../http');

const rotas = Router();
const nome = z.string().trim().min(2).max(120);

async function buscar(id) {
  const u = await Unidade.findByPk(id);
  if (!u) throw new Erro(404, 'Unidade não encontrada');
  return u;
}

// Nome e apelido dividem o mesmo espaço de grafias.
async function garantirLivre(k, unidadeId) {
  const u = await Unidade.findOne({ where: { chave: k } });
  const a = await UnidadeApelido.findOne({ where: { chave: k } });
  if ((u && u.id !== unidadeId) || a) throw new Erro(409, 'Grafia já usada');
}

rotas.get('/', async (req, res) => {
  res.json(await Unidade.findAll({ include: { model: UnidadeApelido, as: 'apelidos' }, order: [['nome', 'ASC']] }));
});

rotas.post('/', exigirAdmin, async (req, res) => {
  const dados = validar(z.object({ nome }), req.body);
  await garantirLivre(chave(dados.nome));
  res.status(201).json(await Unidade.create({ nome: dados.nome, chave: chave(dados.nome) }));
});

rotas.patch('/:id', exigirAdmin, async (req, res) => {
  const dados = validar(z.object({ nome, ativa: z.boolean() }).partial(), req.body);
  const u = await buscar(req.params.id);
  if (dados.nome) {
    await garantirLivre(chave(dados.nome), u.id);
    dados.chave = chave(dados.nome);
  }
  res.json(await u.update(dados));
});

rotas.post('/:id/apelidos', exigirAdmin, async (req, res) => {
  const { grafia } = validar(z.object({ grafia: nome }), req.body);
  const u = await buscar(req.params.id);
  await garantirLivre(chave(grafia));
  res.status(201).json(await UnidadeApelido.create({ grafia, chave: chave(grafia), unidadeId: u.id }));
});

rotas.delete('/:id/apelidos/:apelidoId', exigirAdmin, async (req, res) => {
  const n = await UnidadeApelido.destroy({ where: { id: req.params.apelidoId, unidadeId: req.params.id } });
  if (!n) throw new Erro(404, 'Apelido não encontrado');
  res.status(204).end();
});

module.exports = rotas;
