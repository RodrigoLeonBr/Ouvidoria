module.exports = {
  async up(q, S) {
    await q.createTable('aparencia', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      nome: { type: S.STRING(60), allowNull: false, unique: true },
      paleta: { type: S.STRING(20), allowNull: false },
      fundo: { type: S.STRING(10), allowNull: false },
      em_uso: { type: S.BOOLEAN, allowNull: false, defaultValue: false },
      criado_em: { type: S.DATE, allowNull: false },
      atualizado_em: { type: S.DATE, allowNull: false },
    });
    const agora = new Date();
    await q.bulkInsert('aparencia', [
      { nome: 'Azul Ouvidoria', paleta: 'azul', fundo: 'claro', em_uso: true, criado_em: agora, atualizado_em: agora },
    ]);
  },
  async down(q) {
    await q.dropTable('aparencia');
  },
};
