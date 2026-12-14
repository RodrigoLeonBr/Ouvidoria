const { Transaction } = require('sequelize');
const { sequelize, Manifestacao, Encaminhamento, Historico, Unidade, Usuario, Contador } = require('../models');
const { Erro } = require('../http');
const { sigiloso, ocultar } = require('./carta');
const { hoje, somarDias } = require('./datas');

const CAMPOS = [
  'protocolo', 'classificacao', 'identificacao', 'sexo', 'meio', 'nome', 'endereco', 'bairro', 'cep',
  'email', 'telefone', 'celular', 'assunto', 'relato', 'motivo', 'medicamento', 'unidadeCitada',
  'especialidade', 'respostaFinal', 'dataRegistro',
];
const OBRIGATORIOS = { classificacao: 'Classificação', identificacao: 'Identificação', meio: 'Meio' };

function normalizar(dados) {
  const r = Object.fromEntries(CAMPOS.map((c) => [c, dados[c] || null]));
  if (sigiloso(r)) r.respostaFinal = ocultar(r.respostaFinal, r.nome);
  return r;
}

function exigirObrigatorios(m) {
  const faltam = Object.entries(OBRIGATORIOS).filter(([c]) => !m[c]).map(([, rotulo]) => rotulo);
  if (faltam.length) throw new Erro(400, `Preencha: ${faltam.join(', ')}`);
}

async function anotar(t, m, usuarioId, campo, antes, depois) {
  if ((antes ?? null) === (depois ?? null)) return;
  await Historico.create({ manifestacaoId: m.id, usuarioId, campo, antes, depois }, { transaction: t });
}

async function completa(id) {
  const m = await Manifestacao.findByPk(id, {
    include: [
      { model: Encaminhamento, as: 'encaminhamentos', include: { model: Unidade, as: 'unidade', attributes: ['id', 'nome'] } },
      { model: Historico, as: 'historico', include: { model: Usuario, as: 'usuario', attributes: ['nome'] } },
    ],
    order: [
      [{ model: Encaminhamento, as: 'encaminhamentos' }, 'id', 'ASC'],
      [{ model: Historico, as: 'historico' }, 'id', 'DESC'],
    ],
  });
  if (!m) throw new Erro(404, 'Registro não encontrado');
  return m;
}

// READ COMMITTED: o MariaDB 11.8 recusa FOR UPDATE sobre leitura antiga em REPEATABLE READ.
const emTransacao = (fn) => sequelize.transaction(
  { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
  fn,
);

async function travar(t, id, versao) {
  const m = await Manifestacao.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
  if (!m) throw new Erro(404, 'Registro não encontrado');
  if (m.versao !== versao) throw new Erro(409, 'Registro alterado por outra pessoa. Recarregue.');
  return m;
}

// Único caminho de alteração: trava a linha, confere a versão, anota a mudança de status.
async function alterar(id, versao, usuarioId, fn) {
  await emTransacao(async (t) => {
    const m = await travar(t, id, versao);
    const antes = m.status;
    await fn(m, t);
    await anotar(t, m, usuarioId, 'status', antes, m.status);
    m.versao += 1;
    await m.save({ transaction: t });
  });
  return completa(id);
}

async function criar(dados, usuarioId) {
  const m = await Manifestacao.create({ ...normalizar(dados), criadoPor: usuarioId });
  return completa(m.id);
}

const editar = (id, versao, dados, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  const novos = normalizar(dados);
  if (m.status !== 'rascunho') {
    exigirObrigatorios(novos);
    if (!novos.dataRegistro) throw new Erro(400, 'Preencha: Data do registro');
  }
  for (const c of CAMPOS) await anotar(t, m, usuarioId, c, m[c], novos[c]);
  m.set(novos);
});

const excluir = (id, versao) => emTransacao(async (t) => {
  const m = await travar(t, id, versao);
  if (m.status !== 'rascunho') throw new Erro(400, 'Só rascunho pode ser excluído');
  await m.destroy({ transaction: t });
});

function calcularStatus(atual, encaminhamentos) {
  if (!encaminhamentos.length) return 'registrado';
  if (encaminhamentos.every((e) => e.dataResposta)) return 'respondido';
  return atual === 'em_analise' ? 'em_analise' : 'encaminhado';
}

const encaminhamentosDe = (t, m) => Encaminhamento.findAll({ where: { manifestacaoId: m.id }, transaction: t });

const registrar = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  if (m.status !== 'rascunho') throw new Erro(400, 'Registro já tem REG');
  exigirObrigatorios(m);
  const c = await Contador.findByPk('reg', { transaction: t, lock: t.LOCK.UPDATE });
  await c.update({ valor: c.valor + 1 }, { transaction: t });
  m.reg = String(c.valor);
  m.dataRegistro = m.dataRegistro || hoje();
  m.status = 'registrado';
});

const concluir = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m) => {
  if (['rascunho', 'concluido'].includes(m.status)) throw new Erro(400, 'Não é possível concluir');
  m.status = 'concluido';
  m.dataConclusao = hoje();
});

const reabrir = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  if (m.status !== 'concluido') throw new Erro(400, 'Registro não está concluído');
  m.status = calcularStatus('registrado', await encaminhamentosDe(t, m));
  m.dataConclusao = null;
});

function exigirAberto(m) {
  if (['rascunho', 'concluido'].includes(m.status)) throw new Erro(400, 'Registre ou reabra antes de encaminhar');
}

async function umEncaminhamento(t, m, id) {
  const e = await Encaminhamento.findOne({
    where: { id, manifestacaoId: m.id },
    include: { model: Unidade, as: 'unidade' },
    transaction: t,
  });
  if (!e) throw new Erro(404, 'Encaminhamento não encontrado');
  return e;
}

const encaminhar = (id, versao, dados, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  exigirAberto(m);
  const u = await Unidade.findByPk(dados.unidadeId, { transaction: t });
  if (!u?.ativa) throw new Erro(400, 'Unidade inválida ou desativada');
  const dataEnvio = dados.dataEnvio || hoje();
  const prazo = dados.prazo || somarDias(dataEnvio, 15);
  await Encaminhamento.create({ manifestacaoId: m.id, unidadeId: u.id, dataEnvio, prazo }, { transaction: t });
  await anotar(t, m, usuarioId, 'encaminhamento', null, `${u.nome} até ${prazo}`);
  m.status = 'encaminhado';
});

const responder = (id, versao, encId, dados, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  exigirAberto(m);
  const e = await umEncaminhamento(t, m, encId);
  const resposta = dados.resposta || null;
  const prazo = dados.prazo || e.prazo;
  const dataResposta = resposta ? dados.dataResposta || e.dataResposta || hoje() : null;
  await anotar(t, m, usuarioId, `resposta (${e.unidade.nome})`, e.resposta, resposta);
  await anotar(t, m, usuarioId, `prazo (${e.unidade.nome})`, e.prazo, prazo);
  await e.update({ resposta, prazo, dataResposta }, { transaction: t });
  m.status = calcularStatus(m.status, await encaminhamentosDe(t, m));
});

const desfazer = (id, versao, encId, usuarioId) => alterar(id, versao, usuarioId, async (m, t) => {
  exigirAberto(m);
  const e = await umEncaminhamento(t, m, encId);
  if (e.dataResposta) throw new Erro(400, 'Encaminhamento respondido não pode ser removido');
  await e.destroy({ transaction: t });
  await anotar(t, m, usuarioId, 'encaminhamento', e.unidade.nome, null);
  m.status = calcularStatus(m.status, await encaminhamentosDe(t, m));
});

const analise = (id, versao, usuarioId) => alterar(id, versao, usuarioId, async (m) => {
  if (m.status !== 'encaminhado') throw new Erro(400, 'Só registro encaminhado entra em análise');
  m.status = 'em_analise';
});

module.exports = { alterar, anotar, completa, criar, editar, excluir, exigirObrigatorios, registrar, concluir, reabrir, calcularStatus, encaminhamentosDe, encaminhar, responder, desfazer, analise };
