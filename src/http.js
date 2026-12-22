const { Usuario } = require('./models');
const termo = require('./services/termo');
const { lerToken, emitirToken, minutosInatividade, TETO_S } = require('./services/auth');

class Erro extends Error {
  constructor(status, mensagem, codigo) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

function validar(schema, dados) {
  const r = schema.safeParse(dados);
  if (r.success) return r.data;
  const [i] = r.error.issues;
  throw new Erro(400, `${i.path.join('.') || 'corpo'}: ${i.message}`);
}

const publico = (u) => ({
  id: u.id, nome: u.nome, login: u.login, perfil: u.perfil, ativo: u.ativo, trocarSenha: u.trocarSenha,
  tamanhoLetra: u.tamanhoLetra,
});

function abrirSessao(res, usuario, ini) {
  // exigirSessao já reemitiu o cookie; /auth/senha emite outro (versão nova): fica só o último.
  res.removeHeader('Set-Cookie');
  res.cookie('sessao', emitirToken(usuario, ini), {
    httpOnly: true,
    sameSite: 'strict',
    // seguro por padrão em produção; COOKIE_SECURE=false só se realmente sem HTTPS
    secure: (process.env.COOKIE_SECURE ?? String(process.env.NODE_ENV === 'production')) === 'true',
    maxAge: minutosInatividade() * 60 * 1000,
  });
}

// Portas diferentes do mesmo host contam como "mesmo site": o cabeçalho próprio
// obriga preflight e, sem CORS, barra outros apps desta máquina.
function exigirCabecalho(req, res, next) {
  if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Ouvidoria') !== '1') {
    throw new Erro(403, 'Requisição recusada');
  }
  next();
}

const tokenDoCookie = (req) => /(?:^|;\s*)sessao=([^;]+)/.exec(req.headers.cookie || '')?.[1];

async function exigirSessao(req, res, next) {
  const token = tokenDoCookie(req);
  let dados;
  try {
    dados = lerToken(token);
  } catch {
    throw new Erro(401, 'Entre novamente');
  }
  const usuario = await Usuario.findByPk(dados.sub);
  if (!usuario?.ativo || usuario.sessaoVersao !== dados.v) throw new Erro(401, 'Entre novamente');
  const ini = dados.ini ?? dados.iat;
  if (Date.now() / 1000 - ini > TETO_S) throw new Erro(401, 'Entre novamente');
  abrirSessao(res, usuario, ini);
  req.usuario = usuario;
  next();
}

function exigirSenhaTrocada(req, res, next) {
  if (req.usuario.trocarSenha) throw new Erro(403, 'Troque a senha para continuar');
  next();
}

async function exigirTermo(req, res, next) {
  if (await termo.pendente(req.usuario.id)) throw new Erro(403, 'Leia e aceite o termo de uso para continuar', 'termo');
  next();
}

function exigirAdmin(req, res, next) {
  if (req.usuario.perfil !== 'administrador') throw new Erro(403, 'Acesso restrito ao administrador');
  next();
}

function tratarErro(erro, req, res, next) {
  if (erro.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ erro: 'Já existe' });
  const status = erro.status || 500;
  // Só o nome e a mensagem: nunca o corpo da requisição (LGPD).
  if (status === 500) console.error(erro.name, erro.message);
  return res.status(status).json({ erro: status === 500 ? 'Erro interno' : erro.message, ...(erro.codigo && { codigo: erro.codigo }) });
}

module.exports = {
  Erro, validar, publico, abrirSessao, exigirCabecalho, exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin, tratarErro, tokenDoCookie,
};
