// Cifra e decifra o dump do banco para viajar entre máquinas (tem dado de saúde de cidadãos).
// AES-256-GCM, chave derivada da senha com scrypt. Só biblioteca padrão do Node: roda dentro da imagem da API.
// Uso (entrada e saída padrão): DUMP_SENHA=... node scripts/cripto.js enc < dump.sql.gz > dump.sql.gz.enc
//                               DUMP_SENHA=... node scripts/cripto.js dec < dump.sql.gz.enc > dump.sql.gz
// ponytail: lê o arquivo inteiro na memória; serve para dump de alguns MB, trocar por stream se passar de ~1 GB.
const crypto = require('node:crypto');
const fs = require('node:fs');

const MAGIA = Buffer.from('OUVDUMP1');
const SAL = 16;
const IV = 12;
const TAG = 16;

const chave = (senha, sal) => crypto.scryptSync(senha, sal, 32);

function cifrar(claro, senha) {
  const sal = crypto.randomBytes(SAL);
  const iv = crypto.randomBytes(IV);
  const c = crypto.createCipheriv('aes-256-gcm', chave(senha, sal), iv);
  const corpo = Buffer.concat([c.update(claro), c.final()]);
  return Buffer.concat([MAGIA, sal, iv, corpo, c.getAuthTag()]);
}

function decifrar(cifrado, senha) {
  if (cifrado.length < MAGIA.length + SAL + IV + TAG || !cifrado.subarray(0, MAGIA.length).equals(MAGIA)) {
    throw new Error('não é um dump cifrado por este script');
  }
  const sal = cifrado.subarray(MAGIA.length, MAGIA.length + SAL);
  const iv = cifrado.subarray(MAGIA.length + SAL, MAGIA.length + SAL + IV);
  const corpo = cifrado.subarray(MAGIA.length + SAL + IV, cifrado.length - TAG);
  const d = crypto.createDecipheriv('aes-256-gcm', chave(senha, sal), iv);
  d.setAuthTag(cifrado.subarray(cifrado.length - TAG));
  try {
    return Buffer.concat([d.update(corpo), d.final()]);
  } catch {
    throw new Error('senha errada ou arquivo corrompido');
  }
}

module.exports = { cifrar, decifrar };

if (require.main === module) {
  const [modo] = process.argv.slice(2);
  const senha = process.env.DUMP_SENHA;
  try {
    if (!['enc', 'dec'].includes(modo)) throw new Error('uso: DUMP_SENHA=... node scripts/cripto.js enc|dec < entrada > saida');
    if (!senha || senha.length < 12) throw new Error('defina DUMP_SENHA com 12 ou mais caracteres');
    const entrada = fs.readFileSync(0);
    process.stdout.write((modo === 'enc' ? cifrar : decifrar)(entrada, senha));
  } catch (e) {
    console.error(`cripto: ${e.message}`);
    process.exitCode = 1;
  }
}
