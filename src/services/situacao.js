// Situações que pedem ação (Início). Cada uma vira um filtro da lista.
const { Op } = require('sequelize');
const { Encaminhamento } = require('../models');
const { hoje, somarDias } = require('./datas');

const SITUACOES = ['atrasado', 'vencer', 'devolver', 'sem'];
// Atraso só conta a partir de 2026: os registros anteriores são legado (continuam pesquisáveis).
const INICIO_DOS_PRAZOS = '2026-01-01';
const ABERTO = { [Op.notIn]: ['rascunho', 'concluido'] };

// ponytail: ids em memória; trocar por subconsulta se passar de dezenas de milhares.
const comPrazo = async (prazo) => (await Encaminhamento.findAll({
  where: { dataResposta: null, prazo }, attributes: ['manifestacaoId'], raw: true,
})).map((e) => e.manifestacaoId);

async function filtro(situacao, dia = hoje()) {
  if (situacao === 'devolver') return { status: 'respondido' };
  if (situacao === 'sem') return { status: 'registrado' };
  if (situacao === 'pendente') return { [Op.or]: await Promise.all(SITUACOES.map((s) => filtro(s, dia))) };
  const vencidos = await comPrazo({ [Op.lt]: dia });
  const atrasado = { id: { [Op.in]: vencidos }, status: ABERTO, dataRegistro: { [Op.gte]: INICIO_DOS_PRAZOS } };
  if (situacao === 'atrasado') return atrasado;
  // quem já está atrasado não conta também como "a vencer"
  const proximos = await comPrazo({ [Op.between]: [dia, somarDias(dia, 3)] });
  return { id: { [Op.in]: proximos, [Op.notIn]: vencidos }, status: ABERTO };
}

module.exports = { SITUACOES, filtro };
