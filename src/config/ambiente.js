function validarAmbiente(env = process.env) {
  if (!env.JWT_SECRET) throw new Error('Defina JWT_SECRET no .env');
  if (env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET precisa ter 32 caracteres ou mais');
  if (env.INATIVIDADE_MIN && !(Number(env.INATIVIDADE_MIN) > 0)) throw new Error('INATIVIDADE_MIN precisa ser um número maior que 0');
}

module.exports = { validarAmbiente };
