const express = require('express');
const { exigirCabecalho, exigirSessao, exigirSenhaTrocada, exigirAdmin, tratarErro } = require('./http');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use('/api', exigirCabecalho);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/aparencia', require('./routes/aparencia'));
app.use('/api/unidades', exigirSessao, exigirSenhaTrocada, require('./routes/unidades'));
app.use('/api/usuarios', exigirSessao, exigirSenhaTrocada, exigirAdmin, require('./routes/usuarios'));
app.use('/api/manifestacoes', exigirSessao, exigirSenhaTrocada, require('./routes/manifestacoes'));
app.use('/api/painel', exigirSessao, exigirSenhaTrocada, require('./routes/painel'));
app.use(tratarErro);

module.exports = app;
