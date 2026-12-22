const { Op } = require('sequelize');
const { AcessoRegistro } = require('../models');

const JANELA_MS = 10 * 60 * 1000;

// Mesma pessoa, mesmo registro e mesma ação em 10 minutos contam uma vez só.
async function registrar(usuarioId, manifestacaoId, acao, ip) {
  const recente = await AcessoRegistro.findOne({
    where: { usuarioId, manifestacaoId, acao, em: { [Op.gt]: new Date(Date.now() - JANELA_MS) } },
  });
  if (!recente) await AcessoRegistro.create({ usuarioId, manifestacaoId, acao, ip });
}

module.exports = { registrar };
