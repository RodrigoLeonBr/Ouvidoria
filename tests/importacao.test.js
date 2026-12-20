const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
const ExcelJS = require('exceljs');
const { iniciar, criarUsuario, limpar } = require('./helpers');
const { converter, lerLinhas } = require('../src/services/importacao/planilha');
const { chave } = require('../src/services/unidades');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

const UNIDADES = new Map([[chave('UPA São José'), 7]]);
const data = (t) => new Date(`${t}T00:00:00Z`);
// inventada: REG, protocolo, status, unidade, envio, classificação, identificado, sexo, meio, prazo, conclusão, motivo, medicamento, citada, especialidade, nome
const LINHA = ['90001', '111', 'Fechado', 'UPA SÃO JOSÉ', data('2026-03-02'), 'Denùncia', 'identificado', 'f', 'e-mail',
  'Fechado', data('2026-03-10'), 'Demora', null, 'HM', null, 'Fulana Exemplo'];

test('linha fechada vira registro concluído com listas normalizadas', () => {
  const r = converter(LINHA, UNIDADES, '2026-12-19');
  assert.deepStrictEqual(
    [r.dados.reg, r.dados.status, r.dados.classificacao, r.dados.identificacao, r.dados.sexo, r.dados.meio],
    ['90001', 'concluido', 'Denúncia', 'Identificado', 'Feminino', 'E-mail'],
  );
  assert.deepStrictEqual([r.dados.dataRegistro, r.dados.dataConclusao, r.dados.unidadeCitada], ['2026-03-02', '2026-03-10', 'HM']);
  assert.deepStrictEqual(r.encaminhamento, { unidadeId: 7, dataEnvio: '2026-03-02', prazo: '2026-03-17', dataResposta: '2026-03-10' });
  assert.deepStrictEqual(r.avisos, []);
});

test('linha aberta usa o prazo da planilha e não tem resposta', () => {
  const l = [...LINHA];
  l[2] = 'Reencaminhado'; l[9] = data('2026-04-01'); l[10] = null;
  const r = converter(l, UNIDADES, '2026-12-19');
  assert.deepStrictEqual([r.dados.status, r.encaminhamento.prazo, r.encaminhamento.dataResposta], ['encaminhado', '2026-04-01', null]);
});

test('data impossível fica em branco e avisa; número sem dados é ignorado', () => {
  const l = [...LINHA];
  l[4] = data('1900-01-01'); l[10] = data('2028-01-01');
  const r = converter(l, UNIDADES, '2026-12-19');
  assert.deepStrictEqual([r.dados.dataRegistro, r.dados.dataConclusao, r.encaminhamento], [null, null, null]);
  assert.strictEqual(r.avisos.length, 2);
  assert.strictEqual(converter(['90002', ...Array(15).fill(null)], UNIDADES, '2026-12-19'), null);
  const preImpressa = ['90003', ...Array(15).fill(null)];
  preImpressa[9] = data('2026-04-01'); // o prazo já vem preenchido
  assert.strictEqual(converter(preImpressa, UNIDADES, '2026-12-19'), null);
});

test('unidade fora do cadastro é devolvida pelo nome', () => {
  const l = [...LINHA];
  l[3] = 'Unidade Inventada';
  assert.strictEqual(converter(l, UNIDADES, '2026-12-19').unidadeDesconhecida, 'Unidade Inventada');
});

async function planilha(linhas) {
  const wb = new ExcelJS.Workbook();
  const aba = wb.addWorksheet('Março');
  aba.addRow(['REG', 'PROTOCOLO', 'Status', 'UNIDADE']);
  linhas.forEach((l) => aba.addRow(l));
  wb.addWorksheet('Plan1');
  const arquivo = path.join(os.tmpdir(), `ouvidoria-teste-${process.pid}.xlsx`);
  await wb.xlsx.writeFile(arquivo);
  return arquivo;
}

test('lê as abas com cabeçalho REG e ignora as vazias', async () => {
  const linhas = await lerLinhas(await planilha([LINHA]));
  assert.strictEqual(linhas.length, 1);
  assert.strictEqual(linhas[0][0], '90001');
  assert.strictEqual(linhas[0].length, 16);
});

const { interpretar } = require('../src/services/importacao/doc');

const CARTA = `ouvidoria – SECRETARIA DE SAÚDE
Americana, 2 de março de 2026.
|Cidadão: Fulana Exemplo |REG – 90001 1112223 |
|Endereço: Rua Inventada, 10 |Bairro: Centro |
|E-mail: fulana@exemplo.test | |
|CEP: 13465-000 |Tel. 19 3000-0000 |Cel . 19 90000-0000 |
Secretaria Municipal de Saúde
Coordenação UBS
Responsável: Alguém
Reclamação :
Assunto: Demora na consulta
Recebemos a manifestação por e-mail, a qual transcrevemos na íntegra:
Primeira linha do relato.
Segunda linha do relato.
Pede providência.
Beltrana
-----------------------
SECRETARIA DE
SAÚDE`;

test('carta de encaminhamento: dados do cidadão, assunto e relato', () => {
  assert.deepStrictEqual(interpretar(CARTA), {
    reg: '90001',
    nome: 'Fulana Exemplo',
    endereco: 'Rua Inventada, 10',
    bairro: 'Centro',
    cep: '13465-000',
    email: 'fulana@exemplo.test',
    telefone: '19 3000-0000',
    celular: '19 90000-0000',
    assunto: 'Demora na consulta',
    relato: 'Primeira linha do relato.\nSegunda linha do relato.\nPede providência.',
  });
});

test('o rótulo do REG vale em qualquer caixa', () => {
  assert.strictEqual(interpretar(CARTA.replace('REG –', 'Reg  -')).reg, '90001');
});

test('texto fora do modelo não é interpretado', () => {
  assert.strictEqual(interpretar('um texto qualquer'), null);
});

const { importar } = require('../src/services/importacao/gravar');
const { Manifestacao, Encaminhamento, Contador, Unidade } = require('../src/models');

test('importa uma vez, acusa diferença na segunda e ajusta o contador', async () => {
  const u = await criarUsuario();
  const unidade = await Unidade.findOne({ where: { chave: chave('UPA São José') } });
  const itens = () => [converter(LINHA, new Map([[unidade.chave, unidade.id]]), '2026-12-19')];
  const docs = new Map([['90001', { reg: '90001', nome: 'Outro Nome', bairro: 'Centro', relato: 'Relato inventado' }]]);

  const ensaio = await importar(itens(), docs, u.id, { gravar: false });
  assert.strictEqual(ensaio.novos, 1);
  assert.strictEqual(await Manifestacao.count(), 0);

  await importar(itens(), docs, u.id, { gravar: true });
  const m = await Manifestacao.findOne({ where: { reg: '90001' } });
  // a planilha manda; o .doc só preenche o que falta
  assert.deepStrictEqual([m.nome, m.bairro, m.relato], ['Fulana Exemplo', 'Centro', 'Relato inventado']);
  assert.strictEqual(await Encaminhamento.count(), 1);
  assert.strictEqual((await Contador.findByPk('reg')).valor, 90001);

  const mudada = itens();
  mudada[0].dados.motivo = 'Outro motivo';
  const segunda = await importar(mudada, docs, u.id, { gravar: true });
  assert.deepStrictEqual([segunda.novos, segunda.diferentes], [0, [{ reg: '90001', campos: ['motivo'] }]]);
  assert.strictEqual((await Manifestacao.findOne({ where: { reg: '90001' } })).motivo, 'Demora');
});

// --- fase 3b: pasta inteira, cartas de resposta, completar existentes ---
const fs = require('node:fs');
const { interpretarResposta, lerDocs, chaveReg } = require('../src/services/importacao/doc');

const RESPOSTA = (extra = '') => `ouvidoria – SECRETARIA DE SAÚDE
Americana, 3 de março de 2026.
|Cidadão: Fulana Exemplo |REG – 90001 |
Conforme a manifestação registrada na Ouvidoria no dia 02/03/2026 e encaminhada à Coordenação das UBSs, que providenciou a seguinte resposta:
Consulta agendada para o dia 10.
Retorno em 30 dias.
${extra}Atenciosamente.
Beltrana
-----------------------
SECRETARIA DE
SAÚDE`;

test('resposta: texto depois do marcador, sem aviso ao cidadão nem assinatura', () => {
  assert.deepStrictEqual(interpretarResposta(RESPOSTA('Cidadã avisada por telefone em 03/03/2026.\n')),
    { resposta: 'Consulta agendada para o dia 10.\nRetorno em 30 dias.', marcadores: 1 });
});

test('resposta com dois marcadores junta os textos; sem marcador não é resposta', () => {
  const dupla = RESPOSTA().replace('Atenciosamente.',
    'Conforme a manifestação registrada na Ouvidoria no dia 02/03/2026 e encaminhada à Coordenação da UPA, que providenciou a seguinte resposta:\nSegunda unidade respondeu.\nAtenciosamente.');
  assert.deepStrictEqual(interpretarResposta(dupla),
    { resposta: 'Consulta agendada para o dia 10.\nRetorno em 30 dias.\n\nSegunda unidade respondeu.', marcadores: 2 });
  assert.strictEqual(interpretarResposta('um texto qualquer'), null);
});

test('chave do REG ignora pontuação e caixa', () => {
  assert.strictEqual(chaveReg('45060-2'), chaveReg('450602'));
  assert.strictEqual(chaveReg('43419-B'), chaveReg('43419b'));
});

test('lê subpastas, separa resposta de encaminhamento e prefere a cópia ok', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ouvidoria-docs-'));
  const criar = (pasta, nome, texto) => {
    fs.mkdirSync(path.join(raiz, pasta), { recursive: true });
    fs.writeFileSync(path.join(raiz, pasta, nome), texto);
  };
  criar('03 - março', 'reg - 90001.doc', CARTA.replace('Fulana', 'Sem Ok'));
  criar('03 - março', 'reg - 90001 ok.doc', CARTA);
  criar('03 - março', '~$g - 90001.doc', 'lixo');
  criar('cadastro de respostas/03 - respostas março', 'reg - 90001.doc', RESPOSTA());
  criar('cadastro de respostas/03 - respostas março', 'reg - 90009.doc', 'texto fora do modelo');
  const { porReg, respostas, falhas } = lerDocs(raiz, (f) => fs.readFileSync(f, 'utf8'));
  assert.strictEqual(porReg.get('90001').nome, 'Fulana Exemplo');
  assert.strictEqual(respostas.get('90001').marcadores, 1);
  assert.deepStrictEqual(falhas, ['reg - 90009.doc']);
});

test('completar preenche só campo vazio e a resposta; 2ª rodada não muda nada', async () => {
  const u = await criarUsuario();
  const unidade = await Unidade.findOne({ where: { chave: chave('UPA São José') } });
  const itens = () => [converter(LINHA, new Map([[unidade.chave, unidade.id]]), '2026-12-19')];
  await importar(itens(), new Map(), u.id, { gravar: true }); // como na fase 3: sem cartas
  await Manifestacao.update({ motivo: 'Motivo do ouvidor' }, { where: { reg: '90001' } });

  const docs = new Map([['90001', { reg: '90001', nome: 'Outro Nome', bairro: 'Centro', motivo: 'Do doc' }]]);
  const respostas = new Map([['90001', { resposta: 'Consulta agendada.', marcadores: 2 }]]);
  const r = await importar(itens(), docs, u.id, { gravar: true, completar: true, respostas });
  assert.deepStrictEqual(r.completados, { bairro: 1 });
  assert.deepStrictEqual([r.respostas, r.duplas], [1, ['90001']]);
  const m = await Manifestacao.findOne({ where: { reg: '90001' } });
  assert.deepStrictEqual([m.nome, m.bairro, m.motivo, m.versao], ['Fulana Exemplo', 'Centro', 'Motivo do ouvidor', 1]);
  assert.strictEqual((await Encaminhamento.findOne({ where: { manifestacaoId: m.id } })).resposta, 'Consulta agendada.');

  const outra = await importar(itens(), docs, u.id, { gravar: true, completar: true, respostas });
  assert.deepStrictEqual([outra.completados, outra.respostas], [{}, 0]);
});
