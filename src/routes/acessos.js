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
