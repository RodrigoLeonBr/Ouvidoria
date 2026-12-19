const { Router } = require('express');
const { z } = require('zod');
const { Op } = require('sequelize');
const { Manifestacao, Encaminhamento, Unidade } = require('../models');
const { validar } = require('../http');
const { hoje } = require('../services/datas');
const { calcular } = require('../services/painel');

const rotas = Router();
const mes = z.coerce.number().int().min(1).max(12);
const filtros = z.object({
  ano: z.coerce.number().int().min(2000).max(2100).optional(),
  de: mes.default(1),
  ate: mes.default(12),
  unidade: z.coerce.number().int().optional(),
});

rotas.get('/', async (req, res) => {
  const f = validar(filtros, req.query);
  const dia = hoje();
  const ano = f.ano ?? Number(dia.slice(0, 4));
  const fim = new Date(Date.UTC(ano, f.ate, 0)).toISOString().slice(0, 10);
  // ponytail: tudo em memória; agregar no banco se um ano passar de dezenas de milhares.
  const linhas = await Manifestacao.findAll({
    where: {
      status: { [Op.ne]: 'rascunho' },
      dataRegistro: { [Op.between]: [`${ano}-${String(f.de).padStart(2, '0')}-01`, fim] },
    },
    attributes: ['id', 'status', 'classificacao', 'identificacao', 'sexo', 'meio', 'motivo', 'especialidade', 'unidadeCitada', 'dataRegistro', 'dataConclusao'],
    include: { model: Encaminhamento, as: 'encaminhamentos', attributes: ['id'], include: { model: Unidade, as: 'unidade', attributes: ['id', 'nome'] } },
  });
  const registros = linhas.map((l) => {
    const { encaminhamentos, ...m } = l.toJSON();
    return { ...m, unidades: encaminhamentos.map((e) => e.unidade) };
  }).filter((m) => !f.unidade || m.unidades.some((u) => u.id === f.unidade));
  res.json({ ano, ...calcular(registros, dia) });
});

module.exports = rotas;
