// Regras da senha nova. A senha temporária gerada pelo sistema não passa por aqui.
const sem = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const soAlfaNum = (t) => sem(t).replace(/[^a-z0-9]/g, '');

// ponytail: lista curta, só os campeões de pt-BR e en; trocar por lista maior se o DPO pedir.
const COMUNS = [
  'password', 'senha123', 'senha1234', 'senhaforte', 'minhasenha', 'mudar123', 'trocar123', 'admin123', 'administrador',
  '12345678', '123456789', '1234567890', '0123456789', '987654321', '11111111', '00000000',
  'qwerty', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'abc12345', 'abcd1234', 'iloveyou', 'welcome', 'letmein',
  'americana', 'ouvidoria', 'prefeitura', 'saudesus', 'brasil', 'santos', 'corinthians', 'palmeiras', 'flamengo',
  'saopaulo', 'gremio', 'cruzeiro', 'vasco', 'botafogo', 'deusefiel', 'jesus123', 'amor1234', 'familia',
  'usuario', 'ouvidor', 'teste123', 'sistema', 'hospital', 'secretaria',
];

function comSequencia(s, n = 6) {
  let run = 1;
  let dir = 0;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    if (Math.abs(d) === 1 && (dir === 0 || d === dir)) {
      run += 1;
      dir = d;
    } else {
      run = Math.abs(d) === 1 ? 2 : 1;
      dir = Math.abs(d) === 1 ? d : 0;
    }
    if (run >= n) return true;
  }
  return false;
}

function problema(senha, { login = '', nome = '' } = {}) {
  const t = soAlfaNum(senha);
  if (COMUNS.some((c) => t.includes(c) && t.length - c.length <= 5)) {
    return 'Essa senha é muito comum. Use uma frase com várias palavras.';
  }
  const meuLogin = soAlfaNum(login);
  const partes = sem(nome).split(/[^a-z]+/).filter((p) => p.length >= 4);
  const palavras = sem(senha).split(/[^a-z0-9]+/).filter(Boolean);
  // frase: só palavra inteira conta como nome (evita 'prosa' x 'rosa'); palavra solta: contém
  const temNome = palavras.length > 1 ? partes.some((p) => palavras.includes(p)) : partes.some((p) => t.includes(p));
  if ((meuLogin.length >= 3 && t.includes(meuLogin)) || temNome) {
    return 'A senha não pode conter o seu login nem o seu nome.';
  }
  if (/(.)\1{5,}/.test(String(senha)) || /(.)\1{5,}/.test(t) || comSequencia(t)) {
    return 'Evite letras ou números repetidos ou em sequência (aaaaaa, 123456, abcdef).';
  }
  return null;
}

module.exports = { problema };
