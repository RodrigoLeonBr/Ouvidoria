// Histórico de aceites do termo: só inserção, uma linha por aceite.
module.exports = {
  async up(q, S) {
    await q.createTable('aceite_termo', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      usuario_id: {
        type: S.INTEGER, allowNull: false, references: { model: 'usuario', key: 'id' }, onDelete: 'CASCADE',
      },
      versao: { type: S.STRING(20), allowNull: false },
      aceito_em: { type: S.DATE, allowNull: false },
      ip: S.STRING(45),
    });
    await q.addIndex('aceite_termo', ['usuario_id', 'aceito_em']);
  },
  down: (q) => q.dropTable('aceite_termo'),
};
