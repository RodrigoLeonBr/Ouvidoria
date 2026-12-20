const { parseArgs } = require('node:util');
const { sequelize, Usuario, Unidade, UnidadeApelido } = require('../src/models');
const { lerLinhas, converter } = require('../src/services/importacao/planilha');
const { lerDocs } = require('../src/services/importacao/doc');
const { importar } = require('../src/services/importacao/gravar');
const { hoje } = require('../src/services/datas');

// Só REG, nomes de campo, unidades e contagens: nunca dados do cidadão.
async function main() {
  const { values: op, positionals: [planilha, pasta] } = parseArgs({
    allowPositionals: true,
    options: { gravar: { type: 'boolean' }, usuario: { type: 'string' } },
  });
  if (!planilha || !op.usuario) throw new Error('Uso: npm run importar -- <planilha.xlsx> [pasta-dos-doc] --usuario <login> [--gravar]');
  const usuario = await Usuario.findOne({ where: { login: op.usuario } });
  if (!usuario) throw new Error('Usuário não encontrado');

  const unidades = new Map([
    ...(await Unidade.findAll()).map((u) => [u.chave, u.id]),
    ...(await UnidadeApelido.findAll()).map((a) => [a.chave, a.unidadeId]),
  ]);
  const itens = (await lerLinhas(planilha)).map((l) => converter(l, unidades, hoje())).filter(Boolean);
  const desconhecidas = [...new Set(itens.map((i) => i.unidadeDesconhecida).filter(Boolean))];
  if (desconhecidas.length) throw new Error(`Cadastre como outra grafia, na tela Unidades: ${desconhecidas.join('; ')}`);

  const docs = pasta ? lerDocs(pasta) : { porReg: new Map(), falhas: [] };
  const r = await importar(itens, docs.porReg, usuario.id, { gravar: Boolean(op.gravar) });

  console.log(op.gravar ? 'GRAVADO' : 'ENSAIO (nada gravado; use --gravar)');
  console.log(`Linhas válidas: ${itens.length}. Novos: ${r.novos}. Já iguais: ${r.iguais}. Diferentes: ${r.diferentes.length}.`);
  console.log(`Próximo REG: ${r.contador + 1}`);
  console.log(`.doc interpretados: ${docs.porReg.size} REGs. Sem interpretar: ${docs.falhas.length}`);
  docs.falhas.forEach((a) => console.log(`  ${a}`));
  r.diferentes.forEach((d) => console.log(`  REG ${d.reg} difere em: ${d.campos.join(', ')}`));
  itens.filter((i) => i.avisos.length).forEach((i) => console.log(`  REG ${i.dados.reg}: ${i.avisos.join('; ')}`));
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => sequelize.close());
