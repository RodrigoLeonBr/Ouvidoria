const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ANTIWORD = process.env.ANTIWORD || 'antiword';

// regPadrao: REG do nome do arquivo, quando o texto da carta não o traz certo
function interpretar(texto, regPadrao = null) {
  const linhas = texto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const tudo = linhas.join('\n');
  // cada campo vai até a próxima barra da tabela
  const campo = (rotulo, max = 160) => tudo.match(new RegExp(`\\|\\s*${rotulo}\\s*([^|\\n]*)`, 'i'))?.[1].trim().slice(0, max) || null;
  const reg = tudo.match(/REG\s*[-–]\s*(\d{5}(?:-?\w)?)\b/i)?.[1] ?? regPadrao;
  const inicio = linhas.findIndex((l) => /^Assunto\b/i.test(l));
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
    assunto: linhas[inicio].replace(/^Assunto\s*:?\s*/i, '').slice(0, 160) || null,
    relato: corpo.join('\n') || null,
  };
}

// "45060-2", "450602" e "45060 2" são o mesmo REG
const chaveReg = (reg) => String(reg).toLowerCase().replace(/[^a-z0-9]/g, '');

const MARCADOR = /providenciou\s+a\s+seguinte\s+resposta\s*:/gi;
const FIM = /^(Cidad[ãa]o?\s+avisad|Atenciosamente|-{5,})/im;

// Resposta da unidade, depois de "...que providenciou a seguinte resposta:". Vários marcadores = várias unidades.
function interpretarResposta(texto) {
  const t = texto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  const marcas = [...t.matchAll(MARCADOR)];
  if (!marcas.length) return null;
  const partes = marcas.map((m, i) => {
    const ini = m.index + m[0].length;
    const proxima = marcas[i + 1];
    let corpo = t.slice(ini, proxima ? t.lastIndexOf('Conforme', proxima.index) : t.length);
    corpo = corpo.slice(0, corpo.search(FIM) < 0 ? undefined : corpo.search(FIM));
    const linhas = corpo.split('\n').map((l) => l.trim()).filter(Boolean);
    // última linha com uma palavra só é a assinatura de quem digitou
    if (linhas.length && /^\p{Lu}\p{Ll}+$/u.test(linhas.at(-1))) linhas.pop();
    return linhas.join('\n');
  }).filter(Boolean);
  return partes.length ? { resposta: partes.join('\n\n'), marcadores: marcas.length } : null;
}

const lerAntiword = (arquivo) => execFileSync(ANTIWORD, ['-m', 'UTF-8.txt', '-w', '0', arquivo], { encoding: 'utf8' });

// Desce em todas as subpastas. Pasta "cadastro de respostas" = cartas de resposta; as demais, de encaminhamento.
function lerDocs(pasta, ler = lerAntiword) {
  const porReg = new Map();
  const respostas = new Map();
  const falhas = [];
  const arquivos = fs.readdirSync(pasta, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /^reg\s*-.*\.doc$/i.test(e.name))
    // "ok" por último, para prevalecer sobre a outra cópia
    .sort((a, b) => / ok\.doc$/i.test(a.name) - / ok\.doc$/i.test(b.name));
  for (const e of arquivos) {
    const arquivo = path.join(e.parentPath, e.name);
    const texto = ler(arquivo);
    const reg = e.name.replace(/\.doc$/i, '').replace(/\s+ok$/i, '').replace(/^reg\s*-\s*/i, '');
    if (/cadastro de respostas/i.test(e.parentPath)) {
      const r = interpretarResposta(texto);
      if (r) respostas.set(chaveReg(reg), r);
      else falhas.push(e.name); // o nome do arquivo tem só o REG
    } else {
      const campos = interpretar(texto, reg);
      if (campos) porReg.set(chaveReg(reg), campos);
      else falhas.push(e.name);
    }
  }
  return { porReg, respostas, falhas };
}

module.exports = { interpretar, interpretarResposta, lerDocs, chaveReg };
