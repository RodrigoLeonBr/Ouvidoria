// Texto do termo e das orientações. Mudou o termo? Suba VERSAO: todos aceitam de novo.
// {controlador}, {encarregado}, {contato} e {incidente} vêm do .env (ver services/termo.js).
// Minuta: o DPO e o jurídico validam antes da produção.
const VERSAO = '2026-12-1';

const termo = [
  { titulo: '1. Quem é quem', itens: [
    'Controlador dos dados: {controlador}.',
    'Encarregado pelo tratamento de dados pessoais (DPO): {encarregado}. Contato: {contato}.',
    'Você é uma pessoa autorizada a usar este sistema para o trabalho da Ouvidoria.',
  ] },
  { titulo: '2. Para que os dados são usados', itens: [
    'O sistema guarda manifestações de cidadãos (reclamações, elogios, denúncias, solicitações). Elas podem trazer dados pessoais e dados de saúde, que a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018) considera sensíveis.',
    'O tratamento tem como base a execução de política pública de saúde e de ouvidoria pelo órgão público (LGPD, arts. 7º, III, 11, II, "b", e 23; Lei 13.460/2017).',
    'Os dados só podem ser usados para registrar, encaminhar, acompanhar e responder a manifestação. Nenhum outro uso é permitido.',
  ] },
  { titulo: '3. O que você pode fazer', itens: [
    'Abrir somente as manifestações de que precisa para o seu trabalho.',
    'Copiar texto do sistema apenas para o OuvidorSUS ou para a resposta ao cidadão, que são os destinos previstos.',
    'Pedir ao administrador a correção ou a atualização de dados.',
  ] },
  { titulo: '4. O que você não pode fazer', itens: [
    'Compartilhar seu login ou sua senha, ou deixar outra pessoa usar o sistema em seu nome.',
    'Tirar foto, print ou gravar a tela, nem enviar dados de cidadãos por WhatsApp, e-mail pessoal ou outro aplicativo fora do trabalho.',
    'Consultar manifestação por curiosidade, por interesse pessoal ou a pedido de quem não passou pela Ouvidoria.',
    'Usar o sistema em computador que não seja de confiança, ou deixar a tela aberta sem ninguém por perto.',
    'Levar dados para fora do trabalho, em papel, pen drive ou nuvem pessoal.',
  ] },
  { titulo: '5. Anônimo e sigilo', itens: [
    'Manifestação Anônima ou com Sigilo nunca pode ter o cidadão identificado em texto copiado, impresso ou falado.',
    'O sistema tira o nome desses textos, mas não encontra tudo: confira o relato antes de copiar.',
  ] },
  { titulo: '6. Senha e acesso', itens: [
    'A senha é pessoal e intransferível. Use 12 caracteres ou mais, de preferência uma frase.',
    'Troque a senha na hora se suspeitar que alguém a conhece.',
    'Clique em Sair ao terminar. O sistema também encerra a sessão depois de 30 minutos sem uso.',
  ] },
  { titulo: '7. O que o sistema registra', itens: [
    'Quem criou e alterou cada manifestação, e o que mudou.',
    'Quem abriu cada manifestação e quando. O administrador e o encarregado podem consultar esse registro para verificar o uso correto do sistema.',
    'O aceite deste termo: versão, data e endereço de rede.',
  ] },
  { titulo: '8. Incidentes', itens: [
    'Avise imediatamente {incidente} se perder equipamento, se suspeitar que sua senha vazou, se alguém acessou sem autorização ou se um dado for enviado à pessoa errada.',
    'Avisar rápido permite tomar providências e cumprir os prazos legais de comunicação. Não tente resolver sozinho nem esconder o fato.',
  ] },
  { titulo: '9. Responsabilidade', itens: [
    'O dever de sigilo continua depois que você deixar a Ouvidoria ou o cargo.',
    'O uso indevido pode gerar responsabilização administrativa, civil e penal, conforme a lei.',
  ] },
  { titulo: '10. Validade', itens: [
    'Este aceite vale por 12 meses ou até o termo mudar. Depois disso o sistema pede um novo aceite.',
  ] },
];

const orientacoes = [
  { titulo: 'Ao registrar e copiar', itens: [
    'Escolha a identificação certa: Identificado, Anônimo ou Sigilo.',
    'Nas listas, o nome aparece só com as iniciais, e em Sigilo aparece XXXX. Abra o registro apenas quando precisar.',
    'Antes de copiar um texto de Anônimo ou Sigilo, leia o relato e retire qualquer dado que identifique a pessoa.',
    'Depois de colar no OuvidorSUS, não guarde o texto em outro lugar. O que você copia fica na área de transferência até copiar outra coisa.',
  ] },
  { titulo: 'Sua senha', itens: [
    'Use uma frase longa que só você conhece (12 caracteres ou mais).',
    'Não repita a senha de e-mail, banco ou outros sistemas.',
    'Não anote à vista nem em arquivo no computador. Um gerenciador de senhas é uma boa opção.',
    'O sistema recusa senhas fáceis, como 123456, o seu nome ou o seu login.',
  ] },
  { titulo: 'Tela e computador', itens: [
    'A tela se cobre sozinha depois de 3 minutos parada. Para esconder na hora, use o botão Ocultar tela no menu.',
    'Bloqueie o computador (tecla Windows + L) quando se levantar.',
    'Não use o sistema em computador de uso público.',
  ] },
  { titulo: 'Golpes e cuidados', itens: [
    'Desconfie de mensagens, ligações ou e-mails que peçam sua senha. Ninguém da equipe precisa dela.',
    'Não instale programas ou extensões estranhas no computador de trabalho.',
  ] },
  { titulo: 'Se algo der errado', itens: [
    'Errou o destino de um texto, perdeu a senha ou viu algo estranho? Avise {incidente} na hora.',
    'Se esquecer a senha, peça ao administrador para criar outra.',
    'Dúvidas sobre dados pessoais: {encarregado}, {contato}.',
  ] },
];

module.exports = { VERSAO, termo, orientacoes };
