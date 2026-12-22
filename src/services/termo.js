const { AceiteTermo } = require('../models');
const { VERSAO } = require('../termo/conteudo');

const VALIDADE_MS = 365 * 24 * 60 * 60 * 1000;
const NAO_INFORMADO = 'não informado (avise o administrador)';

const ultimo = (usuarioId) => AceiteTermo.findOne({ where: { usuarioId }, order: [['aceitoEm', 'DESC'], ['id', 'DESC']] });

function situacao(aceite, agora = Date.now()) {
  if (!aceite) return 'nunca';
  if (aceite.versao !== VERSAO) return 'versão antiga';
  return agora - new Date(aceite.aceitoEm).getTime() > VALIDADE_MS ? 'vencido' : 'em dia';
}

const pendente = async (usuarioId) => situacao(await ultimo(usuarioId)) !== 'em dia';
const aceitar = (usuarioId, ip) => AceiteTermo.create({ usuarioId, versao: VERSAO, ip });

const VARIAVEIS = {
  controlador: 'LGPD_CONTROLADOR',
  encarregado: 'LGPD_ENCARREGADO_NOME',
  contato: 'LGPD_ENCARREGADO_CONTATO',
};

function contatos(env = process.env) {
  const c = Object.fromEntries(Object.entries(VARIAVEIS).map(([k, v]) => [k, env[v] || NAO_INFORMADO]));
  c.incidente = env.LGPD_INCIDENTE_CONTATO || (env.LGPD_ENCARREGADO_CONTATO ? `${c.encarregado} (${c.contato})` : NAO_INFORMADO);
  return c;
}

const contatosFaltando = (env = process.env) => Object.values(VARIAVEIS).filter((v) => !env[v]);

const preencher = (secoes, c) => secoes.map((s) => ({
  titulo: s.titulo,
  itens: s.itens.map((t) => t.replace(/\{(\w+)\}/g, (_, k) => c[k] ?? '')),
}));

module.exports = { ultimo, situacao, pendente, aceitar, contatos, contatosFaltando, preencher };
