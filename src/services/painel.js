// Indicadores do Painel. Tempo conta do registro à conclusão, em dias corridos.
const { diasEntre } = require('./datas');

const FAIXAS = [['Até 15', 15], ['16 a 30', 30], ['31 a 60', 60], ['61 a 90', 90], ['Mais de 90', Infinity]];

const media = (n) => (n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : null);
function mediana(n) {
  if (!n.length) return null;
  const o = [...n].sort((a, b) => a - b);
  const meio = Math.floor(o.length / 2);
  return o.length % 2 ? o[meio] : Math.round((o[meio - 1] + o[meio]) / 2);
}
const porCento = (parte, todo) => (todo ? Math.round((parte / todo) * 100) : null);
const faixas = (dias) => FAIXAS.map(([nome, max], i) => ({
  nome, n: dias.filter((d) => d <= max && d > (i ? FAIXAS[i - 1][1] : -Infinity)).length,
}));

function resumo(lista) {
  const tempos = lista.filter((m) => m.tempo !== null).map((m) => m.tempo);
  const fechadas = lista.filter((m) => m.fechada).length;
  return {
    total: lista.length,
    fechadas,
    abertas: lista.length - fechadas,
    pctFechadas: porCento(fechadas, lista.length),
    tempoMedio: media(tempos),
    mediana: mediana(tempos),
    no15: tempos.filter((t) => t <= 15).length,
    no30: tempos.filter((t) => t <= 30).length,
    comTempo: tempos.length,
    reclamacoes: lista.filter((m) => m.classificacao === 'Reclamação').length,
    elogios: lista.filter((m) => m.classificacao === 'Elogio').length,
  };
}

function ranking(lista, campo, limite = 8) {
  const n = new Map();
  for (const m of lista) if (m[campo]) n.set(m[campo], (n.get(m[campo]) || 0) + 1);
  return [...n].map(([nome, total]) => ({ nome, n: total }))
    .sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, limite);
}

const agrupar = (lista, chaves) => {
  const grupos = new Map();
  for (const m of lista) for (const c of chaves(m)) grupos.set(c, [...(grupos.get(c) || []), m]);
  return [...grupos].map(([nome, itens]) => ({ nome, ...resumo(itens) })).sort((a, b) => b.total - a.total);
};

function calcular(registros, dia) {
  const lista = registros.map((m) => {
    const fechada = m.status === 'concluido';
    return {
      ...m,
      fechada,
      tempo: fechada && m.dataConclusao ? diasEntre(m.dataRegistro, m.dataConclusao) : null,
      espera: fechada ? null : diasEntre(m.dataRegistro, dia),
    };
  });
  const abertas = lista.filter((m) => !m.fechada);
  return {
    ...resumo(lista),
    emAndamento: lista.filter((m) => ['encaminhado', 'em_analise'].includes(m.status)).length,
    // prazo legal da Lei 13.460/2017
    foraDoPrazo: abertas.filter((m) => m.espera > 30).length,
    porMes: Array.from({ length: 12 }, (_, i) => {
      const doMes = lista.filter((m) => Number(m.dataRegistro.slice(5, 7)) === i + 1);
      const fechadas = doMes.filter((m) => m.fechada).length;
      return { mes: i + 1, fechadas, abertas: doMes.length - fechadas };
    }),
    esperaAbertas: faixas(abertas.map((m) => m.espera)),
    tempoFechadas: faixas(lista.filter((m) => m.tempo !== null).map((m) => m.tempo)),
    porTipo: agrupar(lista, (m) => [m.classificacao || 'Sem classificação']),
    // registro com várias unidades conta uma vez em cada uma
    porUnidade: agrupar(lista, (m) => [...new Set(m.unidades.map((u) => u.id))])
      .map((g) => ({ ...g, id: g.nome, nome: lista.flatMap((m) => m.unidades).find((u) => u.id === g.nome).nome })),
    motivos: ranking(lista, 'motivo'),
    especialidades: ranking(lista, 'especialidade'),
    servicos: ranking(lista.filter((m) => m.classificacao === 'Reclamação'), 'unidadeCitada'),
    canais: ranking(lista, 'meio', 12),
    sexo: ranking(lista, 'sexo'),
    identificacao: ranking(lista, 'identificacao'),
  };
}

module.exports = { calcular };
