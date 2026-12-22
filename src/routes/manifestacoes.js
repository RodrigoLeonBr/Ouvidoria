const { Router } = require('express');
const { z } = require('zod');
const servico = require('../services/manifestacao');
const situacao = require('../services/situacao');
const { validar } = require('../http');
const { Op } = require('sequelize');
const { Manifestacao, Encaminhamento, Unidade } = require('../models');
const { montarCarta, textoCompleto } = require('../services/carta');
const { hoje } = require('../services/datas');
const { nomeParaLista } = require('../services/anonimizar');
const acesso = require('../services/acesso');

const rotas = Router();

// Toda resposta com a ficha completa deixa rastro na trilha de acesso.
async function devolverFicha(req, res, m) {
  await acesso.registrar(req.usuario.id, m.id, 'ver', req.ip);
  res.json(m);
}

const curto = (max = 160) => z.string().trim().max(max).nullish();
const longo = z.string().trim().max(20000).nullish();
const lista = (...valores) => z.union([z.enum(valores), z.literal('')]).nullish();
const data = z.union([z.iso.date(), z.literal('')]).nullish();
const versao = z.coerce.number().int().positive();

const campos = {
  protocolo: curto(40),
  classificacao: lista('Solicitação', 'Reclamação', 'Elogio', 'Denúncia', 'Informação', 'Sugestão'),
  identificacao: lista('Identificado', 'Anônimo', 'Sigilo'),
  sexo: curto(20),
  meio: lista('Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'),
  nome: curto(), endereco: curto(), bairro: curto(), cep: curto(12), email: curto(),
  telefone: curto(40), celular: curto(40), assunto: curto(), relato: longo, motivo: curto(),
  medicamento: curto(), unidadeCitada: curto(), especialidade: curto(), respostaFinal: longo,
  dataRegistro: data,
};

rotas.post('/', async (req, res) => {
  res.status(201).json(await servico.criar(validar(z.object(campos), req.body), req.usuario.id));
});

const filtros = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().max(20).optional(),
  classificacao: z.string().max(20).optional(),
  unidade: z.coerce.number().int().optional(),
  de: data,
  ate: data,
  situacao: z.enum([...situacao.SITUACOES, 'pendente']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
});

rotas.get('/', async (req, res) => {
  const f = validar(filtros, req.query);
  const where = {};
  if (f.status) where.status = f.status;
  if (f.classificacao) where.classificacao = f.classificacao;
  if (f.de || f.ate) {
    where.dataRegistro = { ...(f.de && { [Op.gte]: f.de }), ...(f.ate && { [Op.lte]: f.ate }) };
  }
  if (f.situacao) where[Op.and] = [await situacao.filtro(f.situacao)];
  if (f.q) {
    const parecido = { [Op.like]: `%${f.q}%` };
    where[Op.or] = [{ reg: parecido }, { protocolo: parecido }, { nome: parecido }];
  }
  if (f.unidade) {
    // ponytail: ids em memória; trocar por subconsulta se passar de dezenas de milhares.
    const linhas = await Encaminhamento.findAll({ where: { unidadeId: f.unidade }, attributes: ['manifestacaoId'], raw: true });
    where.id = linhas.map((l) => l.manifestacaoId);
  }
  const { rows, count } = await Manifestacao.findAndCountAll({
    where,
    attributes: ['id', 'reg', 'protocolo', 'status', 'classificacao', 'identificacao', 'nome', 'dataRegistro'],
    include: {
      model: Encaminhamento,
      as: 'encaminhamentos',
      attributes: ['prazo', 'dataResposta'],
      include: { model: Unidade, as: 'unidade', attributes: ['nome'] },
    },
    distinct: true,
    order: [['id', 'DESC']],
    limit: 50,
    offset: (f.pagina - 1) * 50,
  });
  res.json({ total: count, itens: rows.map((r) => ({ ...r.toJSON(), nome: nomeParaLista(r) })) });
});

rotas.get('/contadores', async (req, res) => {
  const totais = await Promise.all(situacao.SITUACOES.map(async (s) => [s, await Manifestacao.count({ where: await situacao.filtro(s) })]));
  res.json(Object.fromEntries(totais));
});

rotas.get('/sugestoes', async (req, res) => {
  const campo = async (nome) => (await Manifestacao.findAll({
    attributes: [nome], where: { [nome]: { [Op.ne]: null } }, group: [nome], order: [[nome, 'ASC']],
  })).map((m) => m[nome]);
  const nomes = ['motivo', 'medicamento', 'especialidade', 'unidadeCitada'];
  const valores = await Promise.all(nomes.map(campo));
  res.json(Object.fromEntries(nomes.map((n, i) => [n, valores[i]])));
});

rotas.get('/:id/textos', async (req, res) => {
  const m = (await servico.completa(req.params.id)).toJSON();
  // a tela pré-carrega os textos ao abrir a ficha: é leitura (ver); a cópia de fato vem em POST /:id/copiou
  await acesso.registrar(req.usuario.id, m.id, 'ver', req.ip);
  res.json({ completo: textoCompleto(m), carta: montarCarta(m, hoje()) });
});

rotas.post('/:id/copiou', async (req, res) => {
  const m = await servico.completa(req.params.id);
  await acesso.registrar(req.usuario.id, m.id, 'copiar', req.ip);
  res.status(204).end();
});

rotas.get('/:id', async (req, res) => {
  await devolverFicha(req, res, await servico.completa(req.params.id));
});

rotas.put('/:id', async (req, res) => {
  const dados = validar(z.object({ ...campos, versao }), req.body);
  await devolverFicha(req, res, await servico.editar(req.params.id, dados.versao, dados, req.usuario.id));
});

rotas.delete('/:id', async (req, res) => {
  const q = validar(z.object({ versao }), req.query);
  await servico.excluir(req.params.id, q.versao);
  res.status(204).end();
});

for (const acao of ['registrar', 'concluir', 'reabrir', 'analise']) {
  rotas.post(`/:id/${acao}`, async (req, res) => {
    const dados = validar(z.object({ versao }), req.body);
    await devolverFicha(req, res, await servico[acao](req.params.id, dados.versao, req.usuario.id));
  });
}

rotas.post('/:id/encaminhamentos', async (req, res) => {
  const dados = validar(z.object({ versao, unidadeId: z.coerce.number().int(), dataEnvio: data, prazo: data }), req.body);
  await devolverFicha(req, res, await servico.encaminhar(req.params.id, dados.versao, dados, req.usuario.id));
});

rotas.patch('/:id/encaminhamentos/:encId', async (req, res) => {
  const dados = validar(z.object({ versao, prazo: data, dataResposta: data, resposta: longo }), req.body);
  await devolverFicha(req, res, await servico.responder(req.params.id, dados.versao, req.params.encId, dados, req.usuario.id));
});

rotas.delete('/:id/encaminhamentos/:encId', async (req, res) => {
  const q = validar(z.object({ versao }), req.query);
  await devolverFicha(req, res, await servico.desfazer(req.params.id, q.versao, req.params.encId, req.usuario.id));
});

module.exports = rotas;
