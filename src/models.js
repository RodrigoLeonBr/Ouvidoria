const { Sequelize, DataTypes } = require('sequelize');
const config = require('./config/db')[process.env.NODE_ENV || 'development'];

const sequelize = new Sequelize({
  ...config,
  define: { underscored: true, freezeTableName: true, createdAt: 'criado_em', updatedAt: 'atualizado_em' },
});

const Usuario = sequelize.define('usuario', {
  nome: { type: DataTypes.STRING(120), allowNull: false },
  login: { type: DataTypes.STRING(60), allowNull: false, unique: true },
  senhaHash: { type: DataTypes.STRING(100), allowNull: false },
  perfil: { type: DataTypes.ENUM('administrador', 'ouvidor'), allowNull: false },
  ativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  trocarSenha: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  sessaoVersao: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
});

const Unidade = sequelize.define('unidade', {
  nome: { type: DataTypes.STRING(120), allowNull: false },
  chave: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  ativa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
});

const UnidadeApelido = sequelize.define('unidade_apelido', {
  grafia: { type: DataTypes.STRING(120), allowNull: false },
  chave: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  unidadeId: { type: DataTypes.INTEGER, allowNull: false },
});

Unidade.hasMany(UnidadeApelido, { as: 'apelidos', foreignKey: 'unidadeId' });

module.exports = { sequelize, Usuario, Unidade, UnidadeApelido };
