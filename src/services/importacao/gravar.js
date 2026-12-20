const { sequelize, Manifestacao, Encaminhamento, Contador } = require('../../models');

// Tudo numa transação: ou entra a planilha inteira, ou nada.
async function importar(itens, docs, usuarioId, { gravar }) {
  return sequelize.transaction(async (transaction) => {
    const existentes = new Map((await Manifestacao.findAll({ transaction })).map((m) => [m.reg, m]));
    const r = { novos: 0, iguais: 0, diferentes: [] };
    let maior = 0;

    for (const { dados, encaminhamento } of itens) {
      maior = Math.max(maior, parseInt(dados.reg, 10) || 0);
      const completos = { ...dados };
      for (const [c, v] of Object.entries(docs.get(dados.reg) ?? {})) completos[c] ??= v;
      const atual = existentes.get(dados.reg);
      if (atual) {
        // compara já completado, senão o que veio do .doc pareceria diferença
        const campos = Object.keys(dados).filter((c) => (atual[c] ?? null) !== (completos[c] ?? null));
        if (campos.length) r.diferentes.push({ reg: dados.reg, campos });
        else r.iguais += 1;
        continue;
      }
      r.novos += 1;
      if (!gravar) continue;

      const m = await Manifestacao.create({ ...completos, criadoPor: usuarioId }, { transaction });
      if (encaminhamento) await Encaminhamento.create({ ...encaminhamento, manifestacaoId: m.id }, { transaction });
    }

    const contador = await Contador.findByPk('reg', { transaction, lock: transaction.LOCK.UPDATE });
    r.contador = Math.max(contador.valor, maior);
    if (gravar) await contador.update({ valor: r.contador }, { transaction });
    return r;
  });
}

module.exports = { importar };
