const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ANTIWORD = process.env.ANTIWORD || 'antiword';

function interpretar(texto) {
  const linhas = texto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const tudo = linhas.join('\n');
  // cada campo vai até a próxima barra da tabela
  const campo = (rotulo, max = 160) => tudo.match(new RegExp(`\\|\\s*${rotulo}\\s*([^|\\n]*)`, 'i'))?.[1].trim().slice(0, max) || null;
  const reg = tudo.match(/REG\s*[-–]\s*(\d{5}(?:-?\w)?)\b/i)?.[1];
  const inicio = linhas.findIndex((l) => /^Assunto\s*:/i.test(l));
  if (!reg || inicio < 0) return null;

  let fim = linhas.findIndex((l, i) => i > inicio && l.startsWith('-----'));
  if (fim < 0) fim = linhas.length;
  const corpo = linhas.slice(inicio + 1, fim).filter((l) => !(l.startsWith('Recebemos') && l.endsWith(':')));
  // última linha com uma palavra só é a assinatura de quem digitou
  if (corpo.length && /^\p{Lu}\p{Ll}+$/u.test(corpo.at(-1))) corpo.pop();

  return {
    reg,
    nome: campo('Cidadão:'),
    endereco: campo('Endereço:'),
    bairro: campo('Bairro:'),
    cep: campo('CEP:', 12),
    email: campo('E-?mail:'),
    telefone: campo('Tel\\s*\\.', 40),
    celular: campo('Cel\\s*\\.', 40),
    assunto: linhas[inicio].replace(/^Assunto\s*:\s*/i, '').slice(0, 160) || null,
    relato: corpo.join('\n') || null,
  };
}

function lerDocs(pasta) {
  const porReg = new Map();
  const falhas = [];
  // "ok" por último, para prevalecer sobre a outra cópia
  const arquivos = fs.readdirSync(pasta)
    .filter((a) => /\.doc$/i.test(a) && !a.startsWith('~$'))
    .sort((a, b) => / ok\.doc$/i.test(a) - / ok\.doc$/i.test(b));
  for (const a of arquivos) {
    const texto = execFileSync(ANTIWORD, ['-m', 'UTF-8.txt', '-w', '0', path.join(pasta, a)], { encoding: 'utf8' });
    const campos = interpretar(texto);
    if (campos) porReg.set(campos.reg, campos);
    else falhas.push(a); // o nome do arquivo tem só o REG
  }
  return { porReg, falhas };
}

module.exports = { interpretar, lerDocs };
