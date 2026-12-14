module.exports = {
  async up(q, S) {
    const id = { type: S.INTEGER, autoIncrement: true, primaryKey: true };
    const datas = {
      criado_em: { type: S.DATE, allowNull: false },
      atualizado_em: { type: S.DATE, allowNull: false },
    };
    const ref = (model, extra = {}) => ({
      type: S.INTEGER, allowNull: false, references: { model, key: 'id' }, ...extra,
    });
    const curto = S.STRING(160);

    await q.createTable('manifestacao', {
      id,
      reg: { type: S.STRING(20), unique: true },
      protocolo: S.STRING(40),
      status: {
        type: S.ENUM('rascunho', 'registrado', 'encaminhado', 'em_analise', 'respondido', 'concluido'),
        allowNull: false,
        defaultValue: 'rascunho',
      },
      classificacao: S.STRING(20),
      identificacao: S.STRING(20),
      sexo: S.STRING(20),
      meio: S.STRING(30),
      nome: curto,
      endereco: curto,
      bairro: curto,
      cep: S.STRING(12),
      email: curto,
      telefone: S.STRING(40),
      celular: S.STRING(40),
      assunto: curto,
      relato: S.TEXT,
      motivo: curto,
      medicamento: curto,
      unidade_citada: curto,
      especialidade: curto,
      resposta_final: S.TEXT,
      data_registro: S.DATEONLY,
      data_conclusao: S.DATEONLY,
      versao: { type: S.INTEGER, allowNull: false, defaultValue: 1 },
      criado_por: ref('usuario'),
      ...datas,
    });
    await q.createTable('encaminhamento', {
      id,
      manifestacao_id: ref('manifestacao', { onDelete: 'CASCADE' }),
      unidade_id: ref('unidade'),
      data_envio: { type: S.DATEONLY, allowNull: false },
      prazo: { type: S.DATEONLY, allowNull: false },
      data_resposta: S.DATEONLY,
      resposta: S.TEXT,
      ...datas,
    });
    await q.createTable('historico', {
      id,
      manifestacao_id: ref('manifestacao', { onDelete: 'CASCADE' }),
      usuario_id: ref('usuario'),
      quando: { type: S.DATE, allowNull: false },
      campo: { type: S.STRING(160), allowNull: false },
      antes: S.TEXT,
      depois: S.TEXT,
    });
    await q.createTable('contador', {
      nome: { type: S.STRING(20), primaryKey: true },
      valor: { type: S.INTEGER, allowNull: false },
    });
    await q.bulkInsert('contador', [{ nome: 'reg', valor: 45673 }]);
  },
  async down(q) {
    for (const tabela of ['contador', 'historico', 'encaminhamento', 'manifestacao']) await q.dropTable(tabela);
  },
};
