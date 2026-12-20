const { sequelize, Manifestacao, Encaminhamento, Contador } = require('../../models');
const { chaveReg } = require('./doc');

const vazio = (v) => v === null || v === undefined || v === '';

// Tudo numa transação: ou entra a planilha inteira, ou nada.
// completar: em registro que já existe, só preenche o que está vazio (nunca sobrescreve).
async function importar(itens, docs, usuarioId, { gravar, completar = false, respostas = new Map() }) {
  return sequelize.transaction(async (transaction) => {
    const existentes = new Map((await Manifestacao.findAll({ transaction })).map((m) => [m.reg, m]));
    const encs = new Map();
    for (const e of await Encaminhamento.findAll({ transaction })) {
      encs.set(e.manifestacaoId, [...(encs.get(e.manifestacaoId) ?? []), e]);
    }
    const r = { novos: 0, iguais: 0, diferentes: [], completados: {}, respostas: 0, duplas: [], semEncaminhamento: [], variosEncaminhamentos: [] };
    let maior = 0;

    for (const { dados, encaminhamento } of itens) {
      maior = Math.max(maior, parseInt(dados.reg, 10) || 0);
      const chave = chaveReg(dados.reg);
      const doc = docs.get(chave) ?? {};
      const resposta = respostas.get(chave);
      const completos = { ...dados };
      for (const [c, v] of Object.entries(doc)) completos[c] ??= v;
      const atual = existentes.get(dados.reg);

      if (atual) {
        // compara já completado, senão o que veio do .doc pareceria diferença
        const campos = Object.keys(dados).filter((c) => (atual[c] ?? null) !== (completos[c] ?? null));
        if (campos.length) r.diferentes.push({ reg: dados.reg, campos });
        else r.iguais += 1;
        if (!completar) continue;

        const preencher = {};
        for (const [c, v] of Object.entries(doc)) if (c !== 'reg' && !vazio(v) && vazio(atual[c])) preencher[c] = v;
        for (const c of Object.keys(preencher)) r.completados[c] = (r.completados[c] ?? 0) + 1;
        if (gravar && Object.keys(preencher).length) await atual.update(preencher, { transaction, silent: true });

        if (resposta) {
          const linhas = encs.get(atual.id) ?? [];
          if (!linhas.length) r.semEncaminhamento.push(dados.reg);
          else if (linhas.length > 1) r.variosEncaminhamentos.push(dados.reg);
          else if (vazio(linhas[0].resposta)) {
            r.respostas += 1;
            if (resposta.marcadores > 1) r.duplas.push(dados.reg);
            if (gravar) await linhas[0].update({ resposta: resposta.resposta }, { transaction, silent: true });
          }
        }
        continue;
      }

      r.novos += 1;
      if (!gravar) continue;

      const m = await Manifestacao.create({ ...completos, criadoPor: usuarioId }, { transaction });
      if (encaminhamento) {
        await Encaminhamento.create({ ...encaminhamento, resposta: resposta?.resposta ?? null, manifestacaoId: m.id }, { transaction });
      }
    }

    const contador = await Contador.findByPk('reg', { transaction, lock: transaction.LOCK.UPDATE });
    r.contador = Math.max(contador.valor, maior);
    if (gravar) await contador.update({ valor: r.contador }, { transaction });
    return r;
  });
}

module.exports = { importar };
