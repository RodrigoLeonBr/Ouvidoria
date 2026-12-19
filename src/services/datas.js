// Datas de calendário como 'aaaa-mm-dd'.
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

function somarDias(data, dias) {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

module.exports = { hoje, somarDias };

// Dias corridos de a até b (negativo se b vem antes).
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
module.exports.diasEntre = diasEntre;
