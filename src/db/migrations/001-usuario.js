module.exports = {
  async up(q, S) {
    await q.createTable('usuario', {
      id: { type: S.INTEGER, autoIncrement: true, primaryKey: true },
      nome: { type: S.STRING(120), allowNull: false },
      login: { type: S.STRING(60), allowNull: false, unique: true },
      senha_hash: { type: S.STRING(100), allowNull: false },
      perfil: { type: S.ENUM('administrador', 'ouvidor'), allowNull: false },
      ativo: { type: S.BOOLEAN, allowNull: false, defaultValue: true },
      trocar_senha: { type: S.BOOLEAN, allowNull: false, defaultValue: true },
      sessao_versao: { type: S.INTEGER, allowNull: false, defaultValue: 1 },
      criado_em: { type: S.DATE, allowNull: false },
      atualizado_em: { type: S.DATE, allowNull: false },
    });
  },
  down: (q) => q.dropTable('usuario'),
};
