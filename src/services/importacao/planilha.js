const ExcelJS = require('exceljs');
const { chave } = require('../unidades');
const { somarDias } = require('../datas');

const INICIO = '2025-01-01';
const STATUS = { fechado: 'concluido', encaminhado: 'encaminhado', reencaminhado: 'encaminhado', 'em analise': 'em_analise', '': 'registrado' };
const lista = (...nomes) => new Map(nomes.map((n) => [chave(n), n]));
const CLASSIFICACAO = lista('Solicitação', 'Reclamação', 'Elogio', 'Denúncia', 'Informação', 'Sugestão');
const IDENTIFICACAO = lista('Identificado', 'Anônimo', 'Sigilo');
const SEXO = new Map([['f', 'Feminino'], ['m', 'Masculino'], ['n.i.', 'Não informado']]);
const MEIO = new Map([
  ...lista('Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'),
  ['tel 0800', '0800'], ['1 doc', '1Doc'],
]);

// célula pode vir como fórmula, texto formatado ou link
function valor(v) {
  if (v === null || v === undefined || v instanceof Date) return v ?? null;
  if (typeof v === 'object') {
    if (v.richText) return valor(v.richText.map((p) => p.text).join(''));
    return valor(v.result ?? v.text ?? null);
  }
  return String(v).trim() || null;
}

async function lerLinhas(arquivo) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(arquivo);
  const linhas = [];
  for (const aba of wb.worksheets) {
    if (valor(aba.getRow(1).getCell(1).value) !== 'REG') continue;
    if (!String(valor(aba.getRow(1).getCell(4).value)).startsWith('UNIDADE')) throw new Error(`Aba ${aba.name}: colunas fora da ordem`);
    aba.eachRow((linha, n) => {
      if (n === 1) return;
      const l = Array.from({ length: 16 }, (_, i) => valor(linha.getCell(i + 1).value));
      if (l[0]) linhas.push(l);
    });
  }
  return linhas;
}

function converter(l, unidades, dia) {
  // número pré-impresso: só o REG e, às vezes, o prazo (coluna 9)
  if (l.every((v, i) => i === 0 || i === 9 || v === null)) return null;
  const avisos = [];
  const texto = (i, max = 160) => (l[i] === null ? null : String(l[i]).slice(0, max));
  const escolha = (i, mapa, campo) => {
    if (l[i] === null) return null;
    const v = mapa.get(chave(String(l[i])));
    if (!v) avisos.push(`${campo} fora da lista`);
    return v ?? String(l[i]).slice(0, 20);
  };
  const data = (i, campo) => {
    if (!(l[i] instanceof Date)) return null;
    const d = l[i].toISOString().slice(0, 10);
    if (d >= INICIO && d <= dia) return d;
    avisos.push(`${campo} impossível`);
    return null;
  };

  const status = STATUS[chave(String(l[2] ?? ''))];
  if (!status) avisos.push('status desconhecido');
  const envio = data(4, 'data de encaminhamento');
  const conclusao = status === 'concluido' ? data(10, 'data de conclusão') : null;
  if (envio && conclusao && conclusao < envio) avisos.push('conclusão antes do encaminhamento');

  const unidadeId = l[3] === null ? null : unidades.get(chave(String(l[3]))) ?? null;
  let encaminhamento = null;
  if (unidadeId && envio) {
    const prazo = l[9] instanceof Date ? l[9].toISOString().slice(0, 10) : somarDias(envio, 15);
    encaminhamento = { unidadeId, dataEnvio: envio, prazo, dataResposta: status === 'concluido' ? conclusao ?? envio : null };
  }

  return {
    dados: {
      reg: texto(0, 20),
      protocolo: texto(1, 40),
      status: status ?? 'registrado',
      classificacao: escolha(5, CLASSIFICACAO, 'classificação'),
      identificacao: escolha(6, IDENTIFICACAO, 'identificação'),
      sexo: escolha(7, SEXO, 'sexo'),
      meio: escolha(8, MEIO, 'meio'),
      dataRegistro: envio,
      dataConclusao: conclusao,
      motivo: texto(11),
      medicamento: texto(12),
      unidadeCitada: texto(13),
      especialidade: texto(14),
      nome: texto(15),
    },
    encaminhamento,
    avisos,
    unidadeDesconhecida: l[3] !== null && !unidadeId ? String(l[3]) : null,
  };
}

module.exports = { lerLinhas, converter };
