const { Router } = require('express');
const { z } = require('zod');
const servico = require('../services/manifestacao');
const { validar } = require('../http');

const rotas = Router();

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

rotas.get('/:id', async (req, res) => res.json(await servico.completa(req.params.id)));

rotas.put('/:id', async (req, res) => {
  const dados = validar(z.object({ ...campos, versao }), req.body);
  res.json(await servico.editar(req.params.id, dados.versao, dados, req.usuario.id));
});

rotas.delete('/:id', async (req, res) => {
  const q = validar(z.object({ versao }), req.query);
  await servico.excluir(req.params.id, q.versao);
  res.status(204).end();
});

for (const acao of ['registrar', 'concluir', 'reabrir']) {
  rotas.post(`/:id/${acao}`, async (req, res) => {
    const dados = validar(z.object({ versao }), req.body);
    res.json(await servico[acao](req.params.id, dados.versao, req.usuario.id));
  });
}

module.exports = rotas;
