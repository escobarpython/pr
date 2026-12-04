'use strict';
/* Falas da Saga da Calculadora (roteiro v1).
   Cada conversa é uma árvore: { id: [fala, [[opção, destino, evento?], ...], evento?] }
   destino null = encerra. Máximo de 3 opções por fala (é o que cabe na caixa).
   evento pode ser uma string ou uma lista de strings. */

const END = ['(continuar)', null];

const D = {
  portal: {
    a: ['só abro pra um lado, mano. nada pessoal.', [['e pra voltar?', 'b'], ['ok.', null]]],
    b: ['voltar? ninguém volta. no máximo recalcula.', [END]],
  },
  sign: {
    a: ['CAVERNA → a conta não fecha. cuidado.', [['que conta?', 'b'], ['valeu, placa.', 'c'], ['ignorar', null]]],
    b: ['sei lá, sou placa. só repito o que me pintaram.', [END]],
    c: ['...ninguém agradece placa. tô até sem reação.', [END], 'wobble'],
  },
  tree1: {
    a: ['tô aqui faz três anos. vi muita gente passar correndo de nota.', [['nota de quê?', 'b'], ['três anos?', 'c'], ['tchau, árvore.', null]]],
    b: ['de prova, mano. todo mundo descia lá embaixo pra saber se passava.', [END]],
    c: ['2023, 2024, 2025, 2026. ok, quatro. a conta não fecha nem aqui.', [END]],
  },
  flowers: {
    a: ['psst. a gente tá contando pétalas. dá sete toda vez.', [['sempre sete?', 'b'], ['e se der seis?', 'c'], ['legal.', null]]],
    b: ['sempre. uma vez deu oito. foi um escândalo.', [END]],
    c: ['aí a gente pega uma pétala da vizinha. ninguém fica de PR aqui.', [END]],
  },
  flowers2: {
    a: ['a gente ouviu que lá embaixo tem um gigante.', [['gigante?', 'b'], ['vocês têm medo?', 'c'], ['vou nessa.', null]]],
    b: ['dizem que tem sete metros. ou sete andares. alguma coisa com sete.', [END]],
    c: ['a gente é flor. tudo dá medo. vento, cabra, ENEM.', [END]],
  },
  tree2: {
    a: ['cuidado com o cara do banco. ele fazia a conta de todo mundo. aí parou.', [['por que parou?', 'b'], ['que cara?', 'c'], ['ok, vovó.', 'd']]],
    b: ['fecharam a máquina dele. sem avisar. desde então só chove pra ele.', [END]],
    c: ['lá na frente. sentado. pedindo guarda-chuva pra quem passa.', [END]],
    d: ['VOVÓ NÃO. sou velha de casca. respeita.', [END], 'wobble'],
  },
  rock: {
    a: ['tô de boa aqui. quer pedra? eu tenho várias de mim.', [['quero.', 'b'], ['isso dói?', 'c'], ['não, valeu.', null]]],
    b: ['toma. arremessa com carinho. ou não, sei lá.', [END], 'rock'],
    c: ['dói nada. pedra não sente. só pesa.', [['então quero.', 'b'], ['tá bom.', null]]],
    e: ['já te dei. agora sou só uma pedra mesmo.', [END]],
  },
  man: {
    a: ['ah. mais um. tá chovendo aí também?', [['não tá chovendo.', 'b'], ['tá sim, muito.', 'c'], ['quem é você?', 'd']]],
    b: ['tá sim. sempre tá. vocês que não olham pra cima.', [['você tá bem?', 'e'], ['tá bom...', 'f']]],
    c: ['VIU? finalmente alguém. me da o guarda chuva seu.', [['não tenho.', 'f'], ['toma (fingir)', 'g']]],
    d: ['eu era o cara da conta. fazia a nota de todo mundo. agora só faço poça.', [['que conta?', 'h'], ['você tá bem?', 'e']]],
    e: ['TÁS BEM MANO? ninguém me pergunta isso. eu que pergunto.', [['tô perguntando.', 'i'], ['foi mal.', 'f']], 'twitch'],
    f: ['ninguém tem. tem um lá embaixo, guardado. dizem que é pra mim.', [['quer que eu pegue?', 'j'], ['lá embaixo onde?', 'j']]],
    g: ['...não tem nada aí, parceiro. mas valeu por fingir. sério.', [['de nada.', 'f']]],
    h: ['P1 mais P2 mais IAF mais PR, dividido por dois. dava sete ou não dava.', [['e se não dava?', 'k'], ['entendi.', 'f']]],
    i: ['...tô molhado. e joguei uma cabeça fora lá no buraco.', [['uma cabeça??', 'l'], ['normal.', 'l']]],
    j: ['pula no buraco. a conta não fecha aqui em cima. vai que fecha lá embaixo.', [['beleza.', null, 'manDone'], ['e se eu não pular?', 'm']]],
    k: ['aí a pessoa chorava. e eu ficava aqui. ninguém volta pra agradecer a conta.', [['...', 'f']]],
    l: ['não era minha. eu só carregava. ela gosta de correr. deixa ela ir.', [['tá...', 'j']]],
    m: ['aí fica aqui comigo. na chuva. eu recomendo pular.', [['vou pular.', null, 'manDone']]],
  },

  /* ---- caverna ---- */
  headMeet: {
    a: ['QUER UM GUARDA CHUVA MANO? brincadeira. me pega. eu gosto de correr.', [['você fala?', 'b'], ['pegar a cabeça', 'c'], ['deixar ela aí', 'd']]],
    b: ['falo. piriquituxos. pronto, falei.', [['pegar a cabeça', 'c']]],
    c: ['SEGUROOOOU.', [END], 'getHead'],
    d: ['vou correr atrás de você mesmo assim. GOSTO DE CORRER.', [END], 'getHead'],
  },
  hat1: {
    a: ['opa. caiu bonito. tô anotando os números que sobram.', [['que números?', 'b'], ['que mão é essa?', 'c'], ['e essa cabeça?', 'd']]],
    b: ['os que não couberam na média. 6,9. 6,95. ninguém cuida deles.', [['triste.', 'e'], ['e a mão?', 'c']]],
    c: ['magia. acorda quando a conta aperta. K pra lançar. mira com calma.', [['e a cabeça?', 'd'], ['valeu.', 'e']]],
    d: ['era do cara lá de cima. ele largou. ela dá dica se você apertar H.', [['e a mão?', 'c'], ['valeu.', 'e']]],
    e: ['vai lá. tem morcego. eles adoram gente com nota pendente.', [END]],
  },
  hat2: {
    a: ['sobreviveu. anotei: três, cinco e oito morcegos. dezesseis. não dá sete.', [['nunca dá.', 'b'], ['o que tem depois?', 'c']]],
    b: ['uma hora dá. lá na frente tem um que fez a conta de todo mundo.', [['o gigante?', 'c']]],
    c: ['ele tá no vazio. só não chama a calculadora dele de planilha. sério.', [['por quê?', 'd'], ['ok.', null]]],
    d: ['da última vez que alguém chamou, a caverna ficou desse tamanho.', [END]],
  },
  umbrella: {
    a: ['tô guardado. é pro cara lá em cima.', [['posso levar?', 'b'], ['por que não sobe?', 'c'], ['ok.', null]]],
    b: ['não. é dele. quando a conta fechar, eu subo.', [END]],
    c: ['sou guarda-chuva, mano. não ando. alguém tem que fechar a conta antes.', [END]],
  },
  caveFlower: {
    a: ['aqui embaixo a gente nasce sem sol. igual quem estuda de madrugada.', [['triste.', 'b'], ['bonito, até.', 'c']]],
    b: ['nada. a gente se acostuma. o gigante também se acostumou.', [END]],
    c: ['valeu. ninguém fala isso pra flor de caverna.', [END]],
  },
  pillar: {
    a: ['eu seguro o teto. três anos. sozinho. ninguém olha pra cima.', [['obrigado, pilar.', 'b'], ['três anos também?', 'c'], ['ok.', null]]],
    b: ['...ah. obrigado você. vou segurar mais um pouco então.', [END], 'wobble'],
    c: ['tudo aqui é três anos. acho que é coisa do gigante.', [END]],
  },
  bench: {
    a: ['senta aí. eu não pergunto nota de ninguém.', [['sentar', 'b'], ['tô de boa.', null]]],
    b: ['pronto. vida cheia. a conta espera.', [END], 'rest'],
  },

  /* ---- o gigante / Lucas ---- */
  giant: {
    a: ['ah. você chegou. sabe quantas contas eu fiz até aqui?', [['quantas?', 'b'], ['foi você que fez?', 'c'], ['você é a planilha?', 'p']]],
    b: ['todas. de todo mundo. P1, P2, IAF, PR. de madrugada. três anos.', [['sozinho?', 'd'], ['por quê?', 'e']]],
    c: ['sim. eu criei a calculadora. meu nome é lucas. ninguém sabe meu nome.', [['fez sozinho?', 'd'], ['prazer, lucas.', 'f']]],
    d: ['sozinho. ninguém pediu. eu só não queria ver ninguém chorar por 6,9.', [['e aí?', 'g']]],
    e: ['porque a conta não fechava pra ninguém. aí eu fechava. todo dia.', [['e aí?', 'g']]],
    f: ['...prazer? ninguém nunca disse isso. espera. deixa eu te mostrar.', [['esse é você?', 'h']], 'face'],
    g: ['fecharam. sem avisar. um aviso no site, uma contagem regressiva. dia 16.', [['a escola mudou.', 'i'], ['sinto muito.', 'j']]],
    h: ['sim. sou eu. o lucas. o gigante era só pra ninguém ver que eu tava cansado.', [['você tá cansado?', 'j'], ['o que aconteceu?', 'g']]],
    i: ['eu sei. ninguém precisa mais. é isso que dói. não ser mais necessário.', [['você foi necessário.', 'k'], ['acontece.', 'l']]],
    j: ['sente nada. todo mundo usou e ninguém agradeceu. nem um "valeu".', [['valeu, então.', 'k'], ['agora é tarde.', 'l']], 'face'],
    k: ['...bonito. mas a conta ainda não fechou. falta uma parcela.', [['qual?', 'm']]],
    l: ['tarde. é. sempre tarde. então vamo fechar do jeito que eu sei.', [['que jeito?', 'm']]],
    m: ['você. é a última conta. se eu errar, você passa. se eu acertar...', [['e se eu não lutar?', 'n'], ['bora.', 'o']]],
    n: ['não tem essa opção, parceiro. eu programei. só tem igual.', [['bora, então.', 'o']]],
    o: ['ENTÃO VEM CÁ.', [['(lutar)', null, 'grab']], 'shake'],
    p: ['PLANILHA?? PLANILHA???', [['foi mal!', 'q'], ['planilha.', 'r']], 'shakeBig'],
    q: ['TRÊS ANOS. FÓRMULA. MADRUGADA. E É PLANILHA. ...respira, lucas.', [['foi você que fez?', 'c']]],
    r: ['...ok. sem conversa. ENTÃO VEM CÁ.', [['(lutar)', null, 'grab']], ['face', 'shake']],
  },
  mid1: {
    a: ['ai. tá doendo mesmo. agora eu fiquei sério.', [END]],
  },
  mid2: {
    a: ['se é pra acabar, acaba dentro da minha calculadora.', [['(ser puxado)', null]]],
  },
  bossEnd: {
    a: ['acabou. a conta fechou... em sete, claro. sempre foi sete.', [['obrigado, lucas.', 'b'], ['acabou mesmo?', 'c'], ['planilha.', 'd']]],
    b: ['...três anos e ninguém nunca tinha me dito isso.', [['três anos. valeu.', 'e']], 'thanks'],
    c: ['acabou. dia 16 ninguém mais abre. mas alguém lembrou. isso conta.', [['obrigado.', 'b'], ['vai ficar bem?', 'f']]],
    d: ['...você é cruel, sabia. mas tudo bem. até isso dá sete.', [END]],
    e: ['fala pro cara lá de cima pegar o guarda-chuva. a chuva dele acabou.', [['pode deixar.', 'f']], 'umbrellaUp'],
    f: ['vou descansar. finalmente. sem prova, sem PR. só... sete.', [END]],
  },
};

/* dicas da cabeça (tecla H), escolhidas pelo momento do jogo */
const HEAD_TIPS = {
  start: 'aperta K e mira, mano. a mão sabe o que faz.',
  bats: 'morcego não gosta de pedra. ninguém gosta de pedra.',
  bench: 'senta no banco. até cabeça cansa.',
  void: 'ele cresce quando você anda. não para não. GOSTO DE CORRER.',
  boss1: 'quando ele levantar o braço, sai de baixo. kern.',
  boss2: 'me joga nele. sério. eu aguento. masterchamp.',
  boss3: 'número, conta, número, igual. igual na escola.',
  low: 'TÁS BEM MANO? acha um banco.',
  random: 'piriquituxos.',
};

/* falas soltas durante a luta (aparecem como aviso) */
const BARKS = {
  start: 'lucas bloqueia o caminho.',
  p1: ['lucas tá recalculando.', 'cheiro de café de madrugada.', 'o chão tem marca de borracha.'],
  p2: ['você acha que eu não sei dividir por dois?'],
  head1: ['ISSO É UMA CABEÇA??', '(cabeça) piriquituxos.'],
  head2: ['(cabeça) SEGUROOOOU.', 'quem fala SEGUROU numa hora dessas??'],
  calc: 'número → conta → número → =',
  wreck: 'esse botão eu fiz às três da manhã.',
  near7: 'não pisa no 7. por favor. o 7 não.',
  step7: '...você escolheu o sete.',
  eq: 'a conta... tá fechando.',
};

const fallThoughts = [
  { t: 2, who: 'Tom', tree: { a: ['caramba, isso é fundo.', [['muito fundo.', 'b'], ['nem tanto.', 'c']]], b: ['tipo nota de recuperação fundo.', [END]], c: ['mentira. ainda nem vi o chão.', [END]] } },
  { t: 7, who: 'Tom', tree: { a: ['a conta não fecha, né.', [['que conta?', 'b'], ['nunca fecha.', 'c']]], b: ['sei lá. todo mundo fala dela.', [END]], c: ['vai ver fecha em sete.', [END]] } },
  { t: 11.5, who: 'Tom', tree: { a: ['será que alguém vai sentir falta da calculadora?', [['eu vou.', 'b'], ['era só um site.', 'c']]], b: ['pelo menos um, então.', [END]], c: ['um site que salvou um ano inteiro.', [END]] } },
  { t: 16, who: 'Tom', tree: { a: ['tô ouvindo chuva lá em cima. ou é meu coração.', [['é chuva.', 'b'], ['é coração.', 'c']]], b: ['o cara do banco ia gostar de saber.', [END]], c: ['calma. respira. P1 mais P2...', [END]] } },
  { t: 20.5, who: 'Tom', tree: { a: ['tem uma luz lá embaixo…', [['vou na luz.', 'b'], ['fechar o olho.', 'c'], ['SEGUROOOOU', 'd']]], b: ['não era pra NÃO ir na luz?', [END]], c: ['a queda não liga se o olho tá fechado.', [END]], d: ['SEGUROOOOU.', [END]] } },
];
