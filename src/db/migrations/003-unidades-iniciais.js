const { chave } = require('../../services/unidades');

const UNIDADES = [
  'Central de Regulação', 'Coordenação UBS', 'Hospital Municipal', 'Núcleo de Especialidades',
  'Transporte Social', 'Saúde Bucal', 'Assistência Farmacêutica', 'UPA São José', 'PA Zanaga',
  'UVISA', 'Farmácia de Ação Judicial', 'NAC', 'UPA Dona Rosa', 'Planejamento', 'UNACON', 'UAD',
  'Atenção Especializada', 'CAPS Adulto', 'CAPS Infantil', 'Central 192', 'CAPS AD',
  'Recursos Humanos', 'Farmácia Central', 'Diretoria Administrativa', 'Fundo Municipal de Saúde',
  'DRS Campinas',
];

// Grafias da planilha que a chave sozinha não resolve.
const APELIDOS = {
  'Farmácia de AçãoJudicial': 'Farmácia de Ação Judicial',
  'CAPS A.D.': 'CAPS AD',
  'CAPS Alcool e Drogas': 'CAPS AD',
};

module.exports = {
  async up(q) {
    const agora = new Date();
    const datas = { criado_em: agora, atualizado_em: agora };
    await q.bulkInsert('unidade', UNIDADES.map((nome) => ({ nome, chave: chave(nome), ...datas })));
    const [linhas] = await q.sequelize.query('SELECT id, chave FROM unidade');
    const ids = Object.fromEntries(linhas.map((l) => [l.chave, l.id]));
    await q.bulkInsert('unidade_apelido', Object.entries(APELIDOS).map(([grafia, nome]) => ({
      grafia, chave: chave(grafia), unidade_id: ids[chave(nome)], ...datas,
    })));
  },
  async down(q) {
    await q.bulkDelete('unidade_apelido', null);
    await q.bulkDelete('unidade', null);
  },
};
