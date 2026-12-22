const express = require('express');
const { exigirCabecalho, exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin, tratarErro } = require('./http');

const app = express();
app.disable('x-powered-by');
// Atrás de proxy/docker: TRUST_PROXY=1 (nº de proxies). Sem isso req.ip é o do proxy e o bloqueio de login pega todo mundo.
// Nunca ligar sem proxy: X-Forwarded-For forjado burlaria o bloqueio.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
// ponytail: cabeçalhos à mão em vez de helmet; a API só serve JSON. O HTML do frontend precisa de CSP no servidor web.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store',
    ...(req.secure && { 'Strict-Transport-Security': 'max-age=15552000' }),
  });
  next();
});
app.use(express.json({ limit: '100kb' }));
app.use('/api', exigirCabecalho);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/aparencia', require('./routes/aparencia'));
app.use('/api/termo', exigirSessao, require('./routes/termo'));
app.use('/api/unidades', exigirSessao, exigirSenhaTrocada, exigirTermo, require('./routes/unidades'));
app.use('/api/usuarios', exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin, require('./routes/usuarios'));
app.use('/api/manifestacoes', exigirSessao, exigirSenhaTrocada, exigirTermo, require('./routes/manifestacoes'));
app.use('/api/painel', exigirSessao, exigirSenhaTrocada, exigirTermo, require('./routes/painel'));
app.use('/api/acessos', exigirSessao, exigirSenhaTrocada, exigirTermo, exigirAdmin, require('./routes/acessos'));
app.use(tratarErro);

module.exports = app;
