const PADRAO = [
  { nome: 'Verde Saúde', paleta: 'verde', fundo: 'claro' },
  { nome: 'Azul noturno', paleta: 'azul', fundo: 'escuro' },
];

module.exports = {
  async up(q) {
    const agora = new Date();
    // ignoreDuplicates: quem já criou um perfil com o mesmo nome fica com o seu.
    await q.bulkInsert('aparencia', PADRAO.map((p) => ({ ...p, em_uso: false, criado_em: agora, atualizado_em: agora })), { ignoreDuplicates: true });
  },
  async down(q) {
    await q.bulkDelete('aparencia', { nome: PADRAO.map((p) => p.nome) });
  },
};
