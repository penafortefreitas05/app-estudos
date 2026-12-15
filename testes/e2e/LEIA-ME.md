# Testes do FocoPro (Playwright + Node)

Rede de segurança da refatoração. Rodar **antes e depois** de cada mudança e comparar.
Esta pasta não é publicada (`.vercelignore`).

## Como rodar
1. O app precisa estar em `/home/claude/app-estudos` (os scripts usam esse caminho).
2. Se faltar: `pip install playwright --break-system-packages && python3 -m playwright install chromium`.
3. `mkdir -p /tmp/teste && cp testes/e2e/* /tmp/teste/ && cd /tmp/teste` (os scripts gravam prints em `/tmp/teste/`).
4. `./roda2.sh depois regra255.mjs ensaio.py dbg3.py ...`: cada teste leva de 10 s a 1 min. Os 18 juntos passam de 10 min; rode em duas metades.
5. `node util.mjs`: 32 checagens de `js/util.js` contra as versões antigas. `node testes/e2e/retrato.mjs` (na pasta do app): 18 checagens do retrato diário. `node testes/e2e/relatorios.mjs`: 38 checagens das contas dos Relatórios.

## Resultado esperado (linha de base de 11/12/2026, v265 e v266)
- Todos terminam com `ERROS JS: []` (ou `ERROS []`).
- Se o `ensaio.py` parar logo no começo com "Execution context was destroyed", rode de novo: é a página recarregando quando o service worker instala (acontece às vezes na primeira carga, não é defeito do app).
- Exceção: `ensaio.py` termina com `ERROS JS: ['DIALOG beforeunload: ']`. É normal: é o aviso de sair com simulado em andamento.
- No `ensaio.py`, confira também:
  - `1_caches` com a versão atual;
  - `7_bolso_bd_sql ... True`;
  - `10a_retomar_simulado: True`;
  - `11_fila_depois_da_volta: 0`.

**Atenção ao dia da semana:** `dbg3`, `e6`, `e7`, `n8`, `t1` e o `ensaio.py` dependem do dia (tipo do dia, pendência de ontem). Compare sempre com a versão da main rodada **no mesmo dia** (ex.: no sábado o `e6` falha no passo `C_manter` também na main).

## Dados
- As questões são falsas: "Questão N de matéria", com gabarito "B" em todas.
- A sessão é falsa e o Supabase fica bloqueado. Nenhum gabarito real.
- `nota-p3.txt` é uma anotação de exemplo (Projeto 3 da Sala de Aula).
- `n8.py`, `bug.py`, `q0.py`, `q1.py`, `r0.py`, `r1acoes.py` e `t1.py` leem as anotações do backup do Nathan ("Salvar meu progresso" de 10/12), em `/mnt/user-data/uploads/f1429004-focopro-aprender-2026-12-10.json`. Esse arquivo **não** vai para o repositório. Num ambiente novo, peça um "Salvar meu progresso" novo e troque o caminho nesses 7 scripts.

## O que cada um cobre
| Teste | O que cobre |
|---|---|
| `regra255.mjs` | 37 casos da regra do motor do dia (Node) |
| `ensaio.py` | Ensaio offline completo com service worker: pacote, fila, Meu dia, Revisões, Aprender, bolso BD e Redes, Bloco, Simulado, Laboratório e volta da rede |
| `dbg3.py` | Anotações (lote do dia) |
| `e6.py`, `e7.py` | Bloco, semana e pendência de ontem |
| `n8.py` | Lote de anotações no Bloco |
| `bug.py` | Fila aberta pelo Bloco não volta para o início (v259) |
| `q0.py`, `q1.py` | Cartão de questão |
| `b0.py` | Bloco e Meu dia |
| `r0.py`, `r1acoes.py` | Revisões, Caderno e Anotações; ações das Revisões |
| `emo.py`, `emo2.py` | Laboratório e bolso (sem `${icone` literal) |
| `t1.py`, `load.py` | Dia concluído; carregamento antes do JS |
| `labx.py` | ✕ Fechar na lista de missões |
| `menu.py` | Ícones do menu |
| `util.mjs` | `js/util.js` |
| `retrato.mjs` | `js/retrato.js` (18 checagens: contagem, virada da meia-noite, foto do dia, envio, limite de 400 dias) |
| `relatorios.mjs` | `js/relatorios.js` (38 checagens: semana seg–dom, mês, anterior, cache sem contar duas vezes, aparelho offline, comparação só com base, forte/fraca, atributos, rotina) |
| `rel1.py` | Tela Relatórios: abre pelo menu, lê a nuvem simulada (~1.000 respostas), Semana/Mês/Dia, toque na barra, offline com respostas do aparelho, 2ª abertura só busca do último dia, computador |
| `rel2.py` | Leitura da IA (função `analista-ia` simulada): pedir, guardar, reabrir sem pedir de novo, leitura de hoje (pacote com ontem + 7 dias + tipo de hoje), limite do dia, offline; confere que o pacote não leva questão nem gabarito |
| `sugestao.mjs` | `js/sugestao-simulado.js` (16 checagens: janela desde o último simulado de prova, mínimo 3 e máximo 14 dias, 8+ respostas, até 5 matérias, mais fraca, paradas há 14+ dias, 40 ou 20 questões) |
| `sug1.py` | Simulado → Rápido: cartão "Sugestão do app", cores na lista de matérias, "Usar sugestão", volta ao mudar, offline |
| `causas.mjs` | `js/causas-erro.js` (19 checagens: registrar e trocar a causa, agenda por causa — não sabia 1 dia, chute 2, esqueci e li errado 3 —, travada e erro antigo intactos, contagem, leitura da causa dominante) |
| `ch1.py` | Errou → chamado "Por que você errou?" (prioridade alta com certeza), causa refaz a agenda, troca no mesmo dia, acerto sem chamado, vale depois de recarregar, bloco nos Relatórios |
| `equilibrio.mjs` | `js/equilibrio.js` (13 checagens com os números reais do Nathan: janela de 28 dias, fatia ÷ peso Bacen TI, faixas 0,7 e 1,5, ordem de prioridade pelo que falta da prova) |
| `eq1.py` | Regra 2: bloco "Equilíbrio pela prova" nos Relatórios, matéria atrasada puxada na Sugestão do Simulado, prioridade e atrasadas primeiro no Bloco do dia (dia de assunto novo) |
| `itensprova.mjs` | `js/lab/itens-prova.js` (21 checagens: 28 missões com 2 itens, um C e um E; responder, em branco, causa reagenda, volta por área, sai da fila ao acertar, resumo por matéria) |
| `lp1.py` | Itens no fim da missão (componente isolado e missão bd-0 real no computador): resposta, em branco, chamado com causa, o laboratório não recebe o clique, volta na missão seguinte, bloco "Laboratório na prova" nos Relatórios |
| `medidas.mjs` | `js/medidas.js`, o cache v2 dos Relatórios e as medidas no pacote da IA (45 checagens: inédita, retenção de 7+ dias de calendário, dia refeito sem contar duas vezes, poda das questões, fila fora de ordem, cache v1 descartado, medidas e metas, retrato offline e retrato antigo, prova do mês com validação, nota líquida, comparação e apagar) |
| `med1.py` | Medidas nos Relatórios: cache da v276 refeito da nuvem (confere com a conta em Python), cartões, prova do mês (erro mantém os valores, salvar, comparar com a anterior, apagar em dois toques, entra no backup), inéditas por matéria no Mês, respostas offline contando no Dia, computador |
| `progressao.mjs` | `js/progressao.js` (Regra 3) e o campo `ia` do cache v3 e do retrato (24 checagens: avança, confirma, repete por % e por erro com certeza, teoria, debate com "não sabia", sessão só com 3+, ordem, questões novas, banco, retrato offline e retrato antigo) |
| `r3.py` | Regra 3 no Bloco do dia: cache v2 refeito sozinho ao abrir com internet, contagem por estado igual à conta em Python, botões Teoria/Praticar (Praticar abre o assunto com as novas primeiro), marcas no seletor de assunto, computador |
| `memoria.mjs` | `js/memoria-cartoes.js` (Aprender 3.0, 17 checagens: primeira leitura, lembrei/quase/não lembrei, troca no mesmo dia, firme no nível 3, teto 45 dias, histórico de 8, vencidos e limite do dia, resumo do assunto, respostas no período) |
| `sincronia.mjs` | `js/sincronia.js` (v284, 19 checagens com dois aparelhos e uma nuvem simulada: sobe e recebe, não repete, o mais novo vence, causa e item do Lab chegam no outro, apagar apaga no outro (e a releitura não traz de volta), sem rede guarda e sobe depois, formatos antigos, outro usuário começa do zero) |
| `regrasimulado.mjs` | `js/regra-simulado.js` (v285, 20 checagens com os simulados reais de 05/12 e 12/12: quedas por matéria, 8+ questões, 10+ pontos, anterior que tem a matéria, 7 dias, 15 respostas depois do simulado, ordem do treino, lugar no "Agora") |
| `abertura.mjs` | `js/abertura-assunto.js` (v286, 24 checagens: frase central, conteúdo próprio com esquema, assunto com resumo, só os cartões, confusões sem par repetido, estados pela memória, botões e avisos, texto escapado; mostra a cobertura de "em 1 minuto") |
| `cm1.py` | Aprender 3.0 com os cartões reais: primeira leitura grava a memória; reabrir vira pergunta (virar, Lembrei/Quase/Não lembrei, espaço e 1 2 3, bolinhas coloridas); "Cartões de hoje" no Aprender e no Bloco do dia (offline, volta ao Bloco ao sair); backup; computador |
| `misturadas.mjs` | `js/misturadas.js` (13 checagens: 10 de assuntos já estudados, fora o do Bloco, só inéditas de nível 1–2 primeiro, sem matéria repetida em seguida, mesma lista no dia, outra no dia seguinte, completa com nível 3 e retenção de 7+ dias sem travada, guardada, progresso, vazia sem nada estudado) |
| `mx1.py` | Misturadas do dia no Bloco: lista só de assuntos estudados, Modo Foco com as 10, progresso depois de 3, "Continuar (faltam 7)", mesma lista ao reabrir, concluída, offline no computador |
| `agora.mjs` | `js/agora.js` (19 checagens; v283: pacote da IA, ordem só entre as opções, longa nunca principal, guardada por marca e dia, último Agora para os Relatórios; ordem do Protocolo, minutos da fila, cabe no tempo, botão do passo, Regra 3 teoria antes do assunto novo, dia de erros, dia curto, Laboratório da matéria atrasada no computador, celular sem Laboratório e com o jogo, itens de prova voltando, prova do mês no fim de semana, tudo feito, misturadas pela metade) |
| `ag1.py` | "Agora" no topo do Bloco do dia: principal e extras, botão principal abre o lugar certo, misturadas e jogo pelo Agora, computador sem jogo, offline |
| `ag2.py` | A IA explica o "Agora" (função simulada): botão, pacote sem questão, ordem aplicada (id inventado ignorado), texto guardado ao reabrir, "Agora" nos Relatórios → Dia com o botão do Bloco, limite diário, offline sem botão |
| `ret1.py` | Retrato diário dentro do app: foto ao abrir, contagem por resposta, offline e envio quando a rede volta |
| `jogo1.py` | Plantão de TI: uma fase inteira com prints (chamado, investigar com animação e "Parou aqui", erro, conserto errado e certo, questão, resultado, campanha) |
| `jogo3.py` | Plantão de TI: os 27 chamados do começo ao fim (sem animação), esperado "27 de 27" |
| `jogo4.py` | Capítulo 1 do jogo: chamado do Bruno, causa errada mostra "por que não é" + pista, conserto, questão C/E, "Depois" no fechamento e o chamado seguinte (Diego) |

**Nuvem simulada (rel1, rel2):** o supabase-js pagina por `offset`/`limit` na URL, não pelo cabeçalho Range. O mock lê `offset` e `limit`; com mais de 1.000 respostas (a partir de 13/12 o gerador passa disso) o teste cobre também a segunda página.
