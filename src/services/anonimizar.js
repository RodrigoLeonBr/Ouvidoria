// Nome que pode aparecer em listas: o nome inteiro só existe na ficha aberta.
const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function iniciais(nome) {
  const letras = String(nome ?? '').trim().split(/\s+/)
    .filter((p) => p && !PARTICULAS.has(p.toLowerCase()))
    .map((p) => `${[...p][0].toUpperCase()}.`);
  return letras.length ? letras.join(' ') : null;
}

function nomeParaLista(m) {
  if (m.identificacao === 'Sigilo') return 'XXXX';
  if (m.identificacao === 'Anônimo') return null;
  return iniciais(m.nome);
}

module.exports = { nomeParaLista };
