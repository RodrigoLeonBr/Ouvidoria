// Trilha de quem abriu cada manifestação: só inserção.
module.exports = {
  async up(q, S) {
    const ref = (model) => ({
      type: S.INTEGER, allowNull: false, references: { model, key: 'id' }, onDelete: 'CASCADE',
    });
    await q.createTable('acesso_registro', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      usuario_id: ref('usuario'),
      manifestacao_id: ref('manifestacao'),
      acao: { type: S.ENUM('ver', 'copiar'), allowNull: false },
      em: { type: S.DATE, allowNull: false },
      ip: S.STRING(45),
    });
    await q.addIndex('acesso_registro', ['em']);
    await q.addIndex('acesso_registro', ['usuario_id', 'manifestacao_id', 'acao', 'em']);
  },
  down: (q) => q.dropTable('acesso_registro'),
};
