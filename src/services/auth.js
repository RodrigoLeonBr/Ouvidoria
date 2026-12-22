const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const hashSenha = (senha) => bcrypt.hash(senha, 12);
const conferirSenha = (senha, hash) => bcrypt.compare(senha, hash);
// Hash de uma senha que ninguém tem: gasta o mesmo tempo do bcrypt quando o login não existe.
const hashFalso = bcrypt.hash('senha-que-ninguem-tem', 12);
const senhaTemporaria = () => crypto.randomBytes(9).toString('base64url');

const emitirToken = (u) => jwt.sign(
  { sub: String(u.id), v: u.sessaoVersao },
  process.env.JWT_SECRET,
  { expiresIn: '8h' },
);
const lerToken = (token) => jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

// ponytail: contador em memória, zera ao reiniciar; mover para o banco se houver mais de uma instância.
const falhas = new Map();
const JANELA = 15 * 60 * 1000;
const bloqueado = (id) => {
  const f = falhas.get(id);
  return !!f && f.total >= 5 && Date.now() - f.desde < JANELA;
};
const registrarFalha = (id) => {
  for (const [chave, f] of falhas) if (Date.now() - f.desde >= JANELA) falhas.delete(chave);
  const f = falhas.get(id);
  if (!f) falhas.set(id, { total: 1, desde: Date.now() });
  else f.total += 1;
};
const totalFalhas = () => falhas.size;
const limparFalhas = (id) => falhas.delete(id);
const zerarTentativas = () => falhas.clear();

module.exports = {
  hashSenha, conferirSenha, hashFalso, senhaTemporaria, emitirToken, lerToken,
  bloqueado, registrarFalha, limparFalhas, zerarTentativas, totalFalhas,
};
