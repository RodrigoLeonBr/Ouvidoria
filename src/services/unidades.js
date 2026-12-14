// Compara grafias: "PA ZANAGA" e "PA Zanaga" são a mesma unidade.
const chave = (texto) => texto
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

module.exports = { chave };
