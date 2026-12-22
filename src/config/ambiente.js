function validarAmbiente(env = process.env) {
  if (!env.JWT_SECRET) throw new Error('Defina JWT_SECRET no .env');
  if (env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET precisa ter 32 caracteres ou mais');
}

module.exports = { validarAmbiente };
