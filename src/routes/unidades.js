const { Router } = require('express');
const { Unidade, UnidadeApelido } = require('../models');

const rotas = Router();

rotas.get('/', async (req, res) => {
  res.json(await Unidade.findAll({ include: { model: UnidadeApelido, as: 'apelidos' }, order: [['nome', 'ASC']] }));
});

module.exports = rotas;
