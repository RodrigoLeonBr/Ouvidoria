// Tamanho da letra escolhido por cada pessoa, em % do padrão.
module.exports = {
  async up(q, S) {
    await q.addColumn('usuario', 'tamanho_letra', { type: S.SMALLINT, allowNull: false, defaultValue: 100 });
  },
  async down(q) {
    await q.removeColumn('usuario', 'tamanho_letra');
  },
};
