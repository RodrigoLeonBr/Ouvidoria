const app = require('./app');

if (!process.env.JWT_SECRET) throw new Error('Defina JWT_SECRET no .env');

const porta = Number(process.env.PORT || 3012);
app.listen(porta, () => console.log(`API em http://localhost:${porta}`));
