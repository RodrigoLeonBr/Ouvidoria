process.env.NODE_ENV = 'test';
const { sequelize, Usuario, AceiteTermo } = require('../src/models');
const app = require('../src/app');

// Os testes apagam usuários: nunca rodar fora do banco de teste.
if (sequelize.config.database !== 'ouvidoria_test') {
  throw new Error('Testes fora do banco ouvidoria_test: carregue ./helpers antes de ../src/models');
}
const auth = require('../src/services/auth');
const { VERSAO } = require('../src/termo/conteudo');

const SENHA = 'senha-de-teste-1';

async function iniciar() {
  const servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;

  return {
    base,
    async parar() { servidor.close(); await sequelize.close(); },
    cliente() {
      let cookie = '';
      return async (metodo, caminho, corpo, cabecalhos = { 'X-Ouvidoria': '1' }) => {
        const res = await fetch(base + caminho, {
          method: metodo,
          headers: { 'Content-Type': 'application/json', Cookie: cookie, ...cabecalhos },
          body: corpo ? JSON.stringify(corpo) : undefined,
        });
        const novo = res.headers.getSetCookie()[0];
        if (novo) cookie = novo.split(';')[0];
        const texto = await res.text();
        return { status: res.status, corpo: texto ? JSON.parse(texto) : null };
      };
    },
  };
}

// termo: false cria a pessoa sem aceite (para testar o bloqueio)
async function criarUsuario({ termo = true, ...dados } = {}) {
  const u = await Usuario.create({
    nome: 'Pessoa Teste',
    login: 'teste',
    perfil: 'ouvidor',
    trocarSenha: false,
    senhaHash: await auth.hashSenha(SENHA),
    ...dados,
  });
  if (termo) await AceiteTermo.create({ usuarioId: u.id, versao: VERSAO, ip: '127.0.0.1' });
  return u;
}

async function limpar() {
  await sequelize.query('DELETE FROM acesso_registro');
  await sequelize.query('DELETE FROM manifestacao');
  await sequelize.query("UPDATE contador SET valor = 45673 WHERE nome = 'reg'");
  await sequelize.query('DELETE FROM aceite_termo');
  await Usuario.destroy({ where: {} });
  auth.zerarTentativas();
}

module.exports = { iniciar, criarUsuario, limpar, SENHA };
