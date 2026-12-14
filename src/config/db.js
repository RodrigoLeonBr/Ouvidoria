try { process.loadEnvFile(); } catch { /* sem .env: usa o ambiente */ }

const base = {
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql',
  timezone: '-03:00',
  logging: false,
};

module.exports = {
  development: base,
  production: base,
  test: { ...base, database: 'ouvidoria_test' },
};
