const { Router } = require('express');
const { z } = require('zod');
const { sequelize, Aparencia } = require('../models');
const { Erro, validar, exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin } = require('../http');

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

rotas.use(exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin);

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
