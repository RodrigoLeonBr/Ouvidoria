const { sequelize, Usuario } = require('../src/models');
const auth = require('../src/services/auth');

async function main() {
  const [login, ...nome] = process.argv.slice(2);
  if (!login || !nome.length) throw new Error('Uso: npm run criar-admin -- <login> <nome completo>');
  const senha = auth.senhaTemporaria();
  await Usuario.create({
    login: login.toLowerCase(), nome: nome.join(' '), perfil: 'administrador', senhaHash: await auth.hashSenha(senha),
  });
  console.log(`Administrador criado. Senha temporária: ${senha}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => sequelize.close());
