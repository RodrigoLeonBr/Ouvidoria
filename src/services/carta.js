// Textos que saem do sistema. Anônimo e Sigilo nunca levam identificação.
const sigiloso = (m) => ['Anônimo', 'Sigilo'].includes(m.identificacao);
const OCULTOS = ['nome', 'endereco', 'bairro', 'cep', 'email', 'telefone', 'celular'];

const ROTULOS = {
  reg: 'REG', protocolo: 'Protocolo', dataRegistro: 'Data do registro', classificacao: 'Classificação',
  identificacao: 'Identificação', sexo: 'Sexo', meio: 'Meio', nome: 'Nome', endereco: 'Endereço',
  bairro: 'Bairro', cep: 'CEP', email: 'E-mail', telefone: 'Telefone', celular: 'Celular',
  unidadeCitada: 'Unidade citada', especialidade: 'Especialidade', motivo: 'Motivo',
  medicamento: 'Medicamento', assunto: 'Assunto', relato: 'Relato',
};

function ocultar(texto, nome) {
  if (!texto || !nome) return texto;
  const seguro = nome.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return texto.replace(new RegExp(seguro, 'gi'), '[identificação removida]');
}

const arrumar = (texto) => texto
  .replace(/\r\n/g, '\n')
  .replace(/[ \t]+/g, ' ')
  .replace(/ ?\n ?/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const br = (data) => (data ? data.split('-').reverse().join('/') : '');
const porExtenso = (data) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })
  .format(new Date(data));

function montarCarta(m, data) {
  const respondidos = m.encaminhamentos.filter((e) => e.resposta);
  if (!respondidos.length) return null;
  const numero = `REG - ${m.reg || ''}  ${m.protocolo || ''}`.trim();
  const texto = [
    `Americana, ${porExtenso(data)}.`,
    sigiloso(m) ? numero : `Cidadão: ${m.nome || ''}   ${numero}`,
    ...respondidos.map((e) => 'Conforme a manifestação registrada na Ouvidoria no dia '
      + `${br(m.dataRegistro)} e encaminhada à unidade ${e.unidade.nome}, que providenciou a seguinte resposta:`
      + `\n\n${arrumar(e.resposta)}`),
  ].join('\n\n');
  return sigiloso(m) ? ocultar(texto, m.nome) : texto;
}

function textoCompleto(m) {
  const linhas = Object.entries(ROTULOS)
    .filter(([campo]) => m[campo] && !(sigiloso(m) && OCULTOS.includes(campo)))
    .map(([campo, rotulo]) => `${rotulo}: ${campo === 'dataRegistro' ? br(m[campo]) : arrumar(String(m[campo]))}`);
  const texto = linhas.join('\n');
  return sigiloso(m) ? ocultar(texto, m.nome) : texto;
}

module.exports = { sigiloso, OCULTOS, ocultar, arrumar, montarCarta, textoCompleto };
