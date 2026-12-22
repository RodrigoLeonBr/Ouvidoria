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
  tamanhoLetra: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 100 },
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

const texto = DataTypes.STRING;

const Manifestacao = sequelize.define('manifestacao', {
  reg: { type: texto(20), unique: true },
  protocolo: texto(40),
  status: {
    type: DataTypes.ENUM('rascunho', 'registrado', 'encaminhado', 'em_analise', 'respondido', 'concluido'),
    allowNull: false,
    defaultValue: 'rascunho',
  },
  classificacao: texto(20),
  identificacao: texto(20),
  sexo: texto(20),
  meio: texto(30),
  nome: texto(160),
  endereco: texto(160),
  bairro: texto(160),
  cep: texto(12),
  email: texto(160),
  telefone: texto(40),
  celular: texto(40),
  assunto: texto(160),
  relato: DataTypes.TEXT,
  motivo: texto(160),
  medicamento: texto(160),
  unidadeCitada: texto(160),
  especialidade: texto(160),
  respostaFinal: DataTypes.TEXT,
  dataRegistro: DataTypes.DATEONLY,
  dataConclusao: DataTypes.DATEONLY,
  versao: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  criadoPor: { type: DataTypes.INTEGER, allowNull: false },
});

const Encaminhamento = sequelize.define('encaminhamento', {
  manifestacaoId: { type: DataTypes.INTEGER, allowNull: false },
  unidadeId: { type: DataTypes.INTEGER, allowNull: false },
  dataEnvio: { type: DataTypes.DATEONLY, allowNull: false },
  prazo: { type: DataTypes.DATEONLY, allowNull: false },
  dataResposta: DataTypes.DATEONLY,
  resposta: DataTypes.TEXT,
});

const Historico = sequelize.define('historico', {
  manifestacaoId: { type: DataTypes.INTEGER, allowNull: false },
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  quando: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  campo: { type: texto(160), allowNull: false },
  antes: DataTypes.TEXT,
  depois: DataTypes.TEXT,
}, { timestamps: false });

const Contador = sequelize.define('contador', {
  nome: { type: texto(20), primaryKey: true },
  valor: { type: DataTypes.INTEGER, allowNull: false },
}, { timestamps: false });

Manifestacao.hasMany(Encaminhamento, { as: 'encaminhamentos', foreignKey: 'manifestacaoId' });
Manifestacao.hasMany(Historico, { as: 'historico', foreignKey: 'manifestacaoId' });
Encaminhamento.belongsTo(Unidade, { as: 'unidade', foreignKey: 'unidadeId' });
Historico.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });

const Aparencia = sequelize.define('aparencia', {
  nome: { type: DataTypes.STRING(60), allowNull: false, unique: true },
  paleta: { type: DataTypes.STRING(20), allowNull: false },
  fundo: { type: DataTypes.STRING(10), allowNull: false },
  emUso: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});

const AceiteTermo = sequelize.define('aceite_termo', {
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  versao: { type: DataTypes.STRING(20), allowNull: false },
  aceitoEm: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  ip: DataTypes.STRING(45),
}, { timestamps: false });

const AcessoRegistro = sequelize.define('acesso_registro', {
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  manifestacaoId: { type: DataTypes.INTEGER, allowNull: false },
  acao: { type: DataTypes.ENUM('ver', 'copiar'), allowNull: false },
  em: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  ip: DataTypes.STRING(45),
}, { timestamps: false });

AcessoRegistro.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });
AcessoRegistro.belongsTo(Manifestacao, { as: 'manifestacao', foreignKey: 'manifestacaoId' });

module.exports = {
  sequelize, Usuario, Unidade, UnidadeApelido, Manifestacao, Encaminhamento, Historico, Contador, Aparencia, AceiteTermo,
  AcessoRegistro,
};
