module.exports = {
  async up(q, S) {
    const id = { type: S.INTEGER, autoIncrement: true, primaryKey: true };
    const datas = {
      criado_em: { type: S.DATE, allowNull: false },
      atualizado_em: { type: S.DATE, allowNull: false },
    };
    await q.createTable('unidade', {
      id,
      nome: { type: S.STRING(120), allowNull: false },
      chave: { type: S.STRING(120), allowNull: false, unique: true },
      ativa: { type: S.BOOLEAN, allowNull: false, defaultValue: true },
      ...datas,
    });
    await q.createTable('unidade_apelido', {
      id,
      grafia: { type: S.STRING(120), allowNull: false },
      chave: { type: S.STRING(120), allowNull: false, unique: true },
      unidade_id: {
        type: S.INTEGER,
        allowNull: false,
        references: { model: 'unidade', key: 'id' },
        onDelete: 'CASCADE',
      },
      ...datas,
    });
  },
  async down(q) {
    await q.dropTable('unidade_apelido');
    await q.dropTable('unidade');
  },
};
