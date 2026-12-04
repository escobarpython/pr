# Saga da Calculadora — Contexto para o roteiro

## 1. De onde o jogo vem

- **Calculadora de PR**: um site simples (feito pelo Escobar, @escobarpython) que alunos da Rede Marista usaram de **2023 a 2026** para calcular a nota final: `(P1 + P2 + IAF + PR) / 2`, mais extras (SD, PIC, ponto extra). A média mínima é **7**.
- **O fim**: com as mudanças na Rede Marista, a calculadora deixou de ser necessária. O site mostra um aviso: *"A Calculadora de PR se despede em 16/12/2026… Obrigado por esses três anos!"* com uma contagem regressiva.
- **O memorial (página RIP)**: um "funeral" de brincadeira, marcado para **15/12**. Tem chuva, um homem sentado num banco pedindo guarda-chuva ("me da o guarda chuva seu") e a cabeça em foto do **Vinicius Guadalupe** (@guadalupevini), que fala frases como "TÁS BEM MANO?", "QUER UM GUARDA CHUVA MANO?", "SEGUROOOOU", "Piriquituxos", "Kern", "Masterchamp", "GOSTO DE CORRER".
- **A Saga da Calculadora** é o jogo que encerra tudo: uma metáfora da calculadora, do medo da nota e de quem fazia a conta por todo mundo.

## 2. Tom e estilo

- Arte desenhada à mão, traço de giz branco em fundo escuro, visual minimalista.
- Humor nonsense misturado com melancolia: objetos falam (placa, árvore, pedra, flor, pilar, banco, guarda-chuva).
- Falas **em minúsculas**, informais e curtas, com gírias ("mano", "de boa", "parceiro"). Gritos em MAIÚSCULAS.
- Temas recorrentes: **o número sete** (a média), **"a conta não fecha"**, **chuva e guarda-chuva**, ninguém agradecer a quem faz o trabalho.

## 3. Personagens

| Personagem | Quem é |
|---|---|
| **Tom** | O protagonista e o jogador. Não tem fala própria, exceto os pensamentos durante a queda. As respostas dele são as opções que o jogador escolhe. |
| **O Portal** | Por onde o Tom chega. Só abre para um lado. |
| **Homem Sentado** | Está na superfície, perto da caverna. "Era o cara da conta", enlouqueceu, vê chuva em tudo e quer um guarda-chuva (é o homem do memorial). Manda o Tom pular no buraco. |
| **Homem do Chapéu** | Aparece duas vezes na caverna. Anota "os números que sobram". Explica a cabeça e os controles. |
| **A Cabeça do Guadalupe** | Item e companheira: a cabeça que o Homem Sentado jogou fora. Dá dicas quando o jogador aperta H. "Gosto de correr", "piriquituxos". Na luta, pode ser arremessada no gigante. |
| **O Gigante / Gilgomte** | O chefe final. Fez a calculadora sozinho, de madrugada, por três anos ("fiz a conta de todo mundo"). Fica magoado porque ninguém agradeceu e porque fecharam a calculadora sem avisar. Primeiro aparece com um rosto de gigante, depois mostra o "rosto de verdade" (uma foto). Fica furioso se alguém chama a calculadora de "planilha". |
| **NPCs-objeto** | Placa, Árvore Grande, Árvore Velha, Flores, Pedra (dá pedras para arremessar), Flores da caverna, Pilar, Banco (cura e salva o progresso), Guarda-chuva (que está guardado "para o cara lá em cima"). |

## 4. Estrutura do jogo (cenas em ordem)

1. **Título**: "Saga da Calculadora".
2. **Superfície** (andando para a direita): o Tom sai do portal → Placa ("CAVERNA → a conta não fecha, cuidado") → Árvore Grande → Flores → Árvore Velha → Pedra → Flores → **Homem Sentado**. Depois da conversa com ele, aparece "entre na caverna" e o Tom pula no buraco.
3. **A Queda** (cerca de 25 s): o Tom cai e tem **5 pensamentos** com escolhas ("caramba, isso é fundo", "a conta não fecha, né", "tem uma luz lá embaixo…").
4. **Caverna**: a mão do Tom "acorda" (magia, tecla K). Ele encontra a faca, pedras e a **cabeça do Guadalupe**. Fala com o Homem do Chapéu (duas vezes), o Guarda-chuva, Flores, Pilar e Banco. Há **3 ondas de morcegos** (3, 5 e 8 morcegos).
5. **O Vazio**: um lugar sem fim, só chão. O gigante cresce a cada passo, e o **diálogo principal com o Gigante/Gilgomte** acontece aqui. Termina em "ENTÃO VEM CÁ." e começa a luta.
6. **Chefe** (3 fases):
   - Fase 1: socos, pancadas no chão, orbes e pedras. No meio, ele fala "ai. tá doendo mesmo. agora eu fiquei sério."
   - Fase 2: fica mais rápido. Fala "se é pra acabar, acaba dentro da minha calculadora".
   - Fase 3: **dentro da calculadora**. O Tom pisa nos botões (número → operação → número → =) para causar dano, e o gigante vai quebrando os botões.
7. **Fim da luta** (diálogo final): "acabou. a conta fechou… em sete, claro. sempre foi sete." Se o jogador agradecer, ele responde "ninguém nunca tinha me dito isso."
8. **Tela FIM**: "a conta fechou em sete." Opções: voltar à calculadora / ver o memorial / jogar de novo.

## 5. Como as falas funcionam (limitações técnicas)

- Cada conversa é uma **árvore**: um personagem fala uma frase e o jogador escolhe **até 3 respostas**. Cada resposta leva a outra fala ou encerra a conversa.
- As falas precisam ser **curtas**, de 1 a 2 linhas (por volta de 100 caracteres no máximo), porque a caixa de texto é pequena.
- As opções de resposta precisam ser ainda mais curtas (por volta de 30 caracteres).
- Uma fala pode disparar um **evento**: dar um item, curar, fazer o personagem tremer, trocar o rosto do gigante, começar a luta etc.
- Também existem **avisos curtos** na tela (ex.: "morcegos!", "achou uma faca").
- Dá para adicionar personagens novos, mas cada um precisa de um desenho. Os objetos que já existem podem ganhar falas novas.

## 6. O que o roteiro pode mandar

Formato sugerido para cada conversa:

```
PERSONAGEM: Homem Sentado (superfície)
FALA: ah, mais um.
  → "Quem é você?"   → vai para [fala B]
  → "Você tá bem?"   → vai para [fala C]
  → "Só tô passando." → encerra
```

Pode ser mais livre também. Eu adapto ao formato do jogo e ao limite de tamanho.

O que pode mudar à vontade: todas as falas, os nomes, os pensamentos da queda, os textos de aviso, o texto da tela FIM e a ordem dos NPCs.
O que dá mais trabalho mudar: a estrutura das cenas, mecânicas novas e personagens que precisam de arte nova.
