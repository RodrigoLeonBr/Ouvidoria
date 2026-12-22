const app = require('./app');
const { validarAmbiente } = require('./config/ambiente');

validarAmbiente();
const faltando = require('./services/termo').contatosFaltando();
if (faltando.length) console.warn(`LGPD: defina ${faltando.join(', ')} no .env (o termo mostra "não informado")`);

const porta = Number(process.env.PORT || 3012);
// Só a própria máquina por padrão; o container de produção define HOST=0.0.0.0.
const host = process.env.HOST || '127.0.0.1';
app.listen(porta, host, () => console.log(`API em http://localhost:${porta}`));
