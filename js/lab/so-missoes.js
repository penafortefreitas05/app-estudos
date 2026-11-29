// ============================================================
// js/lab/so-missoes.js - Missões do Laboratório de SO, parte 1: escalonador (FocoPro, 29/11/2026)
// ============================================================
// Roteiro: claude/10-laboratorio/roteiro-lab-so-escalonador-29-11.md. Respostas conferidas por script.
// Cada objetivo recebe ctx = { procs, alg, quantum, execs, desafios, passoAPasso }:
//   execs = execuções vistas até o fim: [{ alg, quantum, procs, res, passoAPasso }]

const T0 = [{ nome: 'P1', cheg: 0, dur: 6 }, { nome: 'P2', cheg: 0, dur: 3 }, { nome: 'P3', cheg: 0, dur: 1 }];
const A = [{ nome: 'P1', cheg: 0, dur: 5 }, { nome: 'P2', cheg: 1, dur: 3 }, { nome: 'P3', cheg: 2, dur: 1 }];
const COMBOIO0 = [{ nome: 'Backup', cheg: 0, dur: 10 }, { nome: 'Login', cheg: 0, dur: 1 }, { nome: 'Busca', cheg: 0, dur: 2 }];
const COMBOIO = [{ nome: 'Backup', cheg: 0, dur: 10 }, { nome: 'Login', cheg: 1, dur: 1 }, { nome: 'Busca', cheg: 2, dur: 2 }];
const RODIZIO = [{ nome: 'P1', cheg: 0, dur: 4 }, { nome: 'P2', cheg: 0, dur: 3 }, { nome: 'P3', cheg: 0, dur: 2 }];
const PRIO = [{ nome: 'Relatório', cheg: 0, dur: 3, prio: 3 }, { nome: 'Alarme', cheg: 1, dur: 2, prio: 1 }, { nome: 'Email', cheg: 2, dur: 2, prio: 2 }];

const igual = (a, b) => JSON.stringify(a.map(p => [p.nome, +p.cheg, +p.dur, +(p.prio || 0)])) === JSON.stringify(b.map(p => [p.nome, +p.cheg, +p.dur, +(p.prio || 0)]));
const rodou = (ctx, alg, cond = () => true) => ctx.execs.some(e => e.alg === alg && cond(e));
const desafioFeito = (ctx, i) => !!(ctx.desafios && ctx.desafios[i]);
const G = 'SO · Parte 1 · Escalonador da CPU';

export const MISSOES_SO = [
    {
        id: 'so-0', grupo: G, titulo: 'Primeiros passos no escalonador', tipo: 'tutorial',
        historia: 'O servidor da Ana tem 1 CPU e 3 processos querendo usá-la ao mesmo tempo. Quem decide a ordem é o escalonador do sistema operacional. Vamos ver dois jeitos de decidir.',
        inicio: () => ({ procs: T0, alg: null, quantum: 2 }),
        objetivos: [
            { texto: 'Escolha o algoritmo FCFS', como: 'No painel da esquerda, em "Algoritmo", toque em FCFS (primeiro a chegar, primeiro a ser atendido).', ok: ctx => ctx.alg === 'FCFS' || ctx.execs.length > 0 },
            { texto: 'Execute e ande até o fim com "Próximo ▶"', como: 'Toque em "Executar" e depois em "Próximo ▶" até o gráfico terminar. Leia o motivo de cada escolha embaixo.', ok: ctx => rodou(ctx, 'FCFS') },
            { texto: 'Leia a tabela: espera média no FCFS', como: 'Embaixo do gráfico, a tabela mostra quanto cada processo esperou. A média aparece na última linha.', ok: ctx => rodou(ctx, 'FCFS') },
            { texto: 'Agora troque para SJF e execute até o fim', como: 'Escolha SJF (o mais curto primeiro), toque em "Executar" e depois em "Ver tudo".', ok: ctx => rodou(ctx, 'SJF') },
            { fixo: true, texto: 'Responda no cartão: a espera média do SJF', ok: ctx => desafioFeito(ctx, 0) }
        ],
        desafios: [{ titulo: 'Quanto deu a espera média no SJF?', campos: [{ rotulo: 'Espera média', certo: '1,67', tipo: 'decimal' }], msg: 'Isso: de 5 (FCFS) para 1,67 (SJF), com os mesmos processos.' }],
        dicas: ['O gráfico de Gantt é a linha do tempo da CPU: cada bloco mostra quem usou a CPU e de quando a quando.', 'Espera = tempo na fila, pronto mas sem CPU. No FCFS: P1 0, P2 6, P3 9. Média = 15 ÷ 3 = 5.', 'No SJF a ordem vira P3, P2, P1: esperas 0, 1 e 4. Média = 5 ÷ 3 = 1,67.'],
        pergunta: { texto: 'Por que a espera média caiu tanto no SJF?', opcoes: ['Os curtos saem da frente rápido, e só o longo espera', 'A CPU ficou mais rápida', 'O SJF divide a CPU em fatias'], certa: 0,
            explicacao: 'Com o mais curto primeiro, quem é rápido não fica preso atrás de quem é demorado. O trabalho total é o mesmo (10); muda só quem espera. Na prova: o SJF dá a menor espera média possível (quando todos já estão prontos).' }
    },
    {
        id: 'so-1', grupo: G, titulo: 'Prever antes de ver: FCFS', tipo: 'contas', travar: true,
        historia: 'Agora os processos chegam em momentos diferentes: P1 em 0, P2 em 1 e P3 em 2. Faça a conta no papel ANTES de executar. O botão Executar só libera depois da previsão.',
        inicio: () => ({ procs: A, alg: 'FCFS', quantum: 2 }),
        desafios: [{ titulo: 'FCFS: ordem na CPU e espera média', campos: [{ rotulo: 'Ordem (ex.: P1, P2, P3)', certo: 'P1,P2,P3', tipo: 'ordem' }, { rotulo: 'Espera média', certo: '3,33', tipo: 'decimal' }], msg: 'Certo! Agora execute e confira no gráfico.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => desafioFeito(ctx, 0) },
            { texto: 'Execute o FCFS até o fim e confira', ok: ctx => rodou(ctx, 'FCFS', e => igual(e.procs, A)) }
        ],
        dicas: ['No FCFS a ordem é só a de chegada: P1, P2, P3.', 'Término: P1 em 5, P2 em 8, P3 em 9. Espera = término − chegada − duração.', 'P1: 5 − 0 − 5 = 0. P2: 8 − 1 − 3 = 4. P3: 9 − 2 − 1 = 6. Média = 10 ÷ 3 = 3,33.'],
        pergunta: { texto: 'O FCFS olha a duração dos processos?', opcoes: ['Não: só a ordem de chegada', 'Sim: escolhe o mais curto', 'Só quando há empate'], certa: 0,
            explicacao: 'FCFS (ou FIFO) é uma fila comum: atende na ordem em que chegaram, sem olhar o tamanho. É simples e justo na ordem, mas um processo longo na frente faz os outros esperarem.' }
    },
    {
        id: 'so-2', grupo: G, titulo: 'SJF: o mais curto primeiro', tipo: 'contas', travar: true,
        historia: 'Mesmos processos (P1 chega em 0 e dura 5; P2 em 1, dura 3; P3 em 2, dura 1), agora com SJF sem preempção. Cuidado com a pegadinha do instante 0.',
        inicio: () => ({ procs: A, alg: 'SJF', quantum: 2 }),
        desafios: [{ titulo: 'SJF: ordem na CPU e espera média', campos: [{ rotulo: 'Ordem', certo: 'P1,P3,P2', tipo: 'ordem' }, { rotulo: 'Espera média', certo: '2,67', tipo: 'decimal' }], msg: 'Certo! Execute e confira.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => desafioFeito(ctx, 0) },
            { texto: 'Execute o SJF até o fim e confira', ok: ctx => rodou(ctx, 'SJF', e => igual(e.procs, A)) }
        ],
        dicas: ['Em 0, quem está pronto? Só o P1. Sem preempção, ele vai até o fim (5).', 'Em 5, P2 (3) e P3 (1) estão prontos: o mais curto é o P3.', 'P1 0–5, P3 5–6, P2 6–9. Esperas: 0, 3 e 5. Média = 8 ÷ 3 = 2,67.'],
        pergunta: { texto: 'Por que o P1, o mais longo, ainda foi primeiro?', opcoes: ['Em 0 ele era o único pronto, e o SJF sem preempção não tira quem já está rodando', 'O SJF sempre começa pelo P1', 'Porque ele tem a maior prioridade'], certa: 0,
            explicacao: 'O SJF só escolhe entre quem já chegou. E, sem preempção, quem pega a CPU vai até o fim. Na prova: SJF não preemptivo × SRTF (preemptivo) é pegadinha frequente.' }
    },
    {
        id: 'so-3', grupo: G, titulo: 'Chamado: "o login demora 10 segundos"', tipo: 'chamado',
        historia: 'No servidor, Backup (10), Login (1) e Busca (2) ficam prontos ao mesmo tempo. Com FCFS, quem tenta entrar no sistema espera 10 segundos. Resolva SEM mexer nos processos: só trocando o algoritmo.',
        inicio: () => ({ procs: COMBOIO0, alg: 'FCFS', quantum: 2 }),
        objetivos: [
            { texto: 'Execute o FCFS e veja quanto o Login espera', ok: ctx => rodou(ctx, 'FCFS', e => igual(e.procs, COMBOIO0)) },
            { texto: 'Espera média de no máximo 1,33, com os mesmos processos', ok: ctx => ctx.execs.some(e => igual(e.procs, COMBOIO0) && e.res.medias.espera <= 1.34) }
        ],
        dicas: ['O Backup na frente segura todo mundo. Que algoritmo põe os curtos antes?', 'Troque para SJF e execute.'],
        pergunta: { texto: 'Como se chama o problema do FCFS que você viu?', opcoes: ['Efeito comboio: um processo longo na frente faz os curtos esperarem', 'Inanição', 'Deadlock'], certa: 0,
            explicacao: 'Efeito comboio (convoy effect): como um caminhão lento na estrada, o processo longo segura a fila. FCFS 7 de espera média; SJF 1,33 (Login 0–1, Busca 1–3, Backup 3–13).' }
    },
    {
        id: 'so-4', grupo: G, titulo: 'Chamado: "trocamos para SJF e nada mudou"', tipo: 'chamado',
        historia: 'Na vida real, os processos chegam em momentos diferentes: Backup em 0, Login em 1, Busca em 2. O técnico trocou para SJF e a espera continuou ruim. Descubra por quê e resolva só com o algoritmo.',
        inicio: () => ({ procs: COMBOIO, alg: 'SJF', quantum: 2 }),
        objetivos: [
            { texto: 'Execute o SJF e compare com o FCFS', ok: ctx => rodou(ctx, 'SJF', e => igual(e.procs, COMBOIO)) && rodou(ctx, 'FCFS', e => igual(e.procs, COMBOIO)) },
            { texto: 'Espera média de no máximo 1, com os mesmos processos', ok: ctx => ctx.execs.some(e => igual(e.procs, COMBOIO) && e.res.medias.espera <= 1.001) }
        ],
        dicas: ['Em 0, só o Backup está pronto. Sem preempção, ele roda os 10 inteiros.', 'Falta um algoritmo que TIRE o Backup da CPU quando chega alguém mais curto.', 'SRTF: o SJF com preempção.'],
        pergunta: { texto: 'O que o SRTF tem que o SJF não tem?', opcoes: ['Preempção: tira quem está rodando quando chega um mais curto', 'Fatias de tempo fixas', 'Prioridade por número'], certa: 0,
            explicacao: 'SJF e FCFS deram 6 de média: o Backup já estava na CPU quando os curtos chegaram. O SRTF interrompe: Backup 0–1, Login 1–2, Busca 2–4, Backup 4–13; média 1. Preempção = o SO pode tirar a CPU de um processo.' }
    },
    {
        id: 'so-5', grupo: G, titulo: 'Round Robin e o quantum', tipo: 'contas', travar: true,
        historia: 'P1 (4), P2 (3) e P3 (2), todos prontos em 0. No Round Robin cada um usa a CPU por uma fatia (quantum) e volta para o fim da fila. Preveja com quantum 2; depois teste quantum 1 e 4.',
        inicio: () => ({ procs: RODIZIO, alg: 'RR', quantum: 2 }),
        desafios: [{ titulo: 'RR com quantum 2: sequência do Gantt e espera média', campos: [{ rotulo: 'Sequência (5 blocos)', certo: 'P1,P2,P3,P1,P2', tipo: 'ordem' }, { rotulo: 'Espera média', certo: '4,67', tipo: 'decimal' }], msg: 'Certo! Execute e confira; depois mude o quantum.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => desafioFeito(ctx, 0) },
            { texto: 'Execute com quantum 2', ok: ctx => rodou(ctx, 'RR', e => e.quantum === 2 && igual(e.procs, RODIZIO)) },
            { texto: 'Execute com quantum 1 e veja as trocas de contexto', ok: ctx => rodou(ctx, 'RR', e => e.quantum === 1 && igual(e.procs, RODIZIO)) },
            { texto: 'Execute com quantum 4 e compare com o FCFS', ok: ctx => rodou(ctx, 'RR', e => e.quantum >= 4 && igual(e.procs, RODIZIO)) }
        ],
        dicas: ['Fila começa P1, P2, P3. Cada um roda até 2 e vai para o fim.', 'P1 0–2, P2 2–4, P3 4–6 (P3 termina), P1 6–8 (termina), P2 8–9.', 'Esperas: P1 4, P2 6, P3 4. Média = 14 ÷ 3 = 4,67.'],
        pergunta: { texto: 'O que acontece com quantum muito grande e muito pequeno?', opcoes: ['Grande: vira FCFS. Pequeno: muitas trocas de contexto, tempo perdido só trocando', 'Grande: vira SJF. Pequeno: vira FCFS', 'O quantum não muda nada'], certa: 0,
            explicacao: 'Quantum 4 deu exatamente o FCFS (ninguém precisou de mais de uma fatia). Quantum 1 deu 8 trocas de contexto contra 4 do quantum 2. Na prova: Round Robin = tempo compartilhado; quantum bom é grande o bastante para a troca não pesar e pequeno o bastante para todos responderem rápido.' }
    },
    {
        id: 'so-6', grupo: G, titulo: 'Prioridade e inanição', tipo: 'contas', travar: true,
        historia: 'Relatório (chega 0, dura 3, prioridade 3), Alarme (chega 1, dura 2, prioridade 1) e Email (chega 2, dura 2, prioridade 2). Número menor = mais importante. Preveja quem roda entre 1 e 3 COM preempção.',
        inicio: () => ({ procs: PRIO, alg: 'PRIO-P', quantum: 2 }),
        desafios: [{ titulo: 'Com preempção: quem usa a CPU de 1 a 3?', campos: [{ rotulo: 'Processo', certo: 'Alarme', tipo: 'ordem' }], msg: 'Isso: o Alarme chega em 1 e toma a CPU do Relatório. Execute com e sem preempção.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => desafioFeito(ctx, 0) },
            { texto: 'Execute "Prioridade" (sem preempção)', ok: ctx => rodou(ctx, 'PRIO', e => igual(e.procs, PRIO)) },
            { texto: 'Execute "Prioridade preemptiva"', ok: ctx => rodou(ctx, 'PRIO-P', e => igual(e.procs, PRIO)) }
        ],
        dicas: ['Em 0 só o Relatório está pronto: ele começa.', 'Em 1 chega o Alarme (prioridade 1, a mais alta). Com preempção, ele interrompe o Relatório.'],
        pergunta: { texto: 'Se chegarem processos importantes o tempo todo, o que acontece com o Relatório?', opcoes: ['Inanição: ele nunca roda. A solução é o envelhecimento (aumentar a prioridade de quem espera muito)', 'Deadlock: ele trava os outros', 'Nada: a prioridade não muda a ordem'], certa: 0,
            explicacao: 'Inanição (starvation) = esperar para sempre porque sempre há alguém na frente. Envelhecimento (aging) = a prioridade melhora com o tempo de espera, até ele ser atendido. Sem preempção: Relatório 0–3, Alarme 3–5, Email 5–7. Com: Relatório 0–1, Alarme 1–3, Email 3–5, Relatório 5–7.' }
    },
    {
        id: 'so-7', grupo: G, titulo: 'Ver por dentro: a troca de contexto', tipo: 'simulacao',
        historia: 'Cada vez que a CPU passa de um processo para outro, o SO guarda o estado de quem sai e carrega o de quem entra. Ande passo a passo no Round Robin com quantum 1 e conte as trocas.',
        inicio: () => ({ procs: RODIZIO, alg: 'RR', quantum: 1 }),
        desafios: [{ titulo: 'Quantas trocas de contexto houve?', campos: [{ rotulo: 'Trocas', certo: '8', tipo: 'decimal' }], msg: 'Isso: 8 trocas para 9 unidades de trabalho.' }],
        objetivos: [
            { texto: 'Execute RR com quantum 1 andando com "Próximo ▶" (sem "Ver tudo")', ok: ctx => rodou(ctx, 'RR', e => e.quantum === 1 && e.passoAPasso && igual(e.procs, RODIZIO)) },
            { fixo: true, texto: 'Responda no cartão: quantas trocas', ok: ctx => desafioFeito(ctx, 0) }
        ],
        dicas: ['Cada linha "Troca de contexto" na lista de passos conta uma.', 'Conte as fronteiras entre blocos de processos diferentes no Gantt.'],
        pergunta: { texto: 'O que o SO guarda no PCB de quem sai da CPU?', opcoes: ['Estado, contador de programa e registradores (para continuar depois de onde parou)', 'O código-fonte do programa', 'Só o nome do processo'], certa: 0,
            explicacao: 'PCB (bloco de controle do processo) = a "ficha" do processo: estado, contador de programa, registradores, memória e arquivos abertos. Trocar de contexto é salvar uma ficha e carregar outra: trabalho que não adianta nenhum processo. Por isso quantum pequeno demais custa caro.' }
    }
];

// ============================================================
// Parte 2 · Memória virtual: substituição de páginas (29/11/2026)
// ============================================================
// ctx (módulo memória) = { seq, quadros, alg, execsMem: [{ alg, quadros, seq, res, passoAPasso }], desafios }
const SEQ_TUT = '7 0 1 2 0 3 0 4 2 3 0 3 2';
const SEQ_CURTA = '1 2 3 1 4 1 2 5';
const SEQ_BELADY = '1 2 3 4 1 2 5 1 2 3 4 5';
const SEQ_CICLO = '1 2 3 4 1 2 3 4 1 2 3 4';
const GM = 'SO · Parte 2 · Memória: substituição de páginas';
const normSeq = s => String(s).trim().split(/[\s,;]+/).join(' ');
const rodouMem = (ctx, alg, cond = () => true) => ctx.execsMem.some(e => e.alg === alg && cond(e));

export const MISSOES_MEM = [
    {
        id: 'mem-0', modulo: 'mem', grupo: GM, titulo: 'Primeiros passos: páginas e quadros', tipo: 'tutorial',
        historia: 'O programa é dividido em páginas; a memória RAM, em quadros do mesmo tamanho. Só cabem 3 páginas por vez. Quando o programa pede uma página que não está na RAM, acontece uma falta de página e o SO precisa escolher quem sai.',
        inicio: () => ({ seq: SEQ_TUT, quadros: 3, alg: 'FIFO' }),
        objetivos: [
            { texto: 'Execute o FIFO e ande com "Próximo ▶" até o fim', como: 'Toque em "▶ Executar" e depois em "Próximo ▶". Em cada coluna: a página pedida em cima, os 3 quadros no meio, e embaixo se foi falta (F) ou acerto (✓).', ok: ctx => rodouMem(ctx, 'FIFO', e => e.seq === normSeq(SEQ_TUT) && e.quadros === 3) },
            { texto: 'Execute o LRU com a mesma sequência', como: 'Escolha LRU e execute (pode usar "Ver tudo").', ok: ctx => rodouMem(ctx, 'LRU', e => e.seq === normSeq(SEQ_TUT) && e.quadros === 3) },
            { texto: 'Execute o Ótimo', como: 'Escolha Ótimo e execute. Compare as faltas dos três.', ok: ctx => rodouMem(ctx, 'OPT', e => e.seq === normSeq(SEQ_TUT) && e.quadros === 3) },
            { fixo: true, texto: 'Responda no cartão: faltas do LRU', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) }
        ],
        desafios: [{ titulo: 'Quantas faltas de página o LRU teve?', campos: [{ rotulo: 'Faltas', certo: '9', tipo: 'decimal' }], msg: 'Isso: FIFO 10, LRU 9, Ótimo 7. Menos faltas = menos idas ao disco.' }],
        dicas: ['Falta de página (page fault) = a página pedida não está na RAM e precisa vir do disco. É lenta.', 'As 3 primeiras são sempre faltas: a memória começa vazia.'],
        pergunta: { texto: 'Por que o Ótimo teve menos faltas?', opcoes: ['Ele olha o futuro: tira a página que vai demorar mais para ser pedida de novo', 'Ele tem mais quadros', 'Ele nunca tira páginas'], certa: 0,
            explicacao: 'O Ótimo (algoritmo de Belady, OPT) sabe a sequência inteira e sempre tira quem vai demorar mais a voltar. Dá o menor número de faltas possível, mas o SO real não conhece o futuro: serve de régua para comparar os outros.' }
    },
    {
        id: 'mem-1', modulo: 'mem', grupo: GM, titulo: 'Prever antes de ver: FIFO', tipo: 'contas', travar: true,
        historia: 'Sequência 1 2 3 1 4 1 2 5, com 3 quadros. Faça a tabela no papel. Atenção ao passo 5 (pedido da página 4): a memória está cheia. Quem sai no FIFO?',
        inicio: () => ({ seq: SEQ_CURTA, quadros: 3, alg: 'FIFO' }),
        desafios: [{ titulo: 'FIFO: quem sai no passo 5 e total de faltas', campos: [{ rotulo: 'Sai no passo 5', certo: '1', tipo: 'ordem' }, { rotulo: 'Total de faltas', certo: '7', tipo: 'decimal' }], msg: 'Certo! Execute e confira a tabela.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Execute o FIFO e confira', ok: ctx => rodouMem(ctx, 'FIFO', e => e.seq === normSeq(SEQ_CURTA) && e.quadros === 3) }
        ],
        dicas: ['FIFO = fila: sai quem ENTROU primeiro, não importa se foi usada agora.', 'A página 1 entrou no passo 1, a mais antiga. Ela sai no passo 5, mesmo tendo sido usada no passo 4.', 'Faltas: 1, 2, 3, 4, 1, 2, 5 (só o passo 4 é acerto). Total 7.'],
        pergunta: { texto: 'O que o FIFO ignora na hora de escolher quem sai?', opcoes: ['Se a página foi usada há pouco', 'A ordem de chegada', 'O número de quadros'], certa: 0,
            explicacao: 'O FIFO só olha quando a página entrou. A página 1 tinha acabado de ser usada (passo 4), saiu no passo 5 e voltou como falta no passo 6. É simples, mas tira páginas "quentes".' }
    },
    {
        id: 'mem-2', modulo: 'mem', grupo: GM, titulo: 'LRU: sai a usada há mais tempo', tipo: 'contas', travar: true,
        historia: 'Mesma sequência (1 2 3 1 4 1 2 5) e 3 quadros, agora com LRU (Least Recently Used). No passo 5, qual página foi usada há mais tempo?',
        inicio: () => ({ seq: SEQ_CURTA, quadros: 3, alg: 'LRU' }),
        desafios: [{ titulo: 'LRU: quem sai no passo 5 e total de faltas', campos: [{ rotulo: 'Sai no passo 5', certo: '2', tipo: 'ordem' }, { rotulo: 'Total de faltas', certo: '6', tipo: 'decimal' }], msg: 'Certo! Execute e compare com o FIFO (7).' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Execute o LRU e confira', ok: ctx => rodouMem(ctx, 'LRU', e => e.seq === normSeq(SEQ_CURTA) && e.quadros === 3) }
        ],
        dicas: ['No passo 5, os últimos usos são: 1 no passo 4, 2 no passo 2, 3 no passo 3.', 'O mais antigo é o 2 (passo 2): ele sai. O 1, recém-usado, fica, e o passo 6 (página 1) vira acerto.', 'Faltas: 1, 2, 3, 4, 2, 5. Total 6.'],
        pergunta: { texto: 'Qual é a ideia por trás do LRU?', opcoes: ['O que foi usado há pouco tende a ser usado de novo logo (localidade)', 'A página mais antiga é a menos útil', 'Escolher ao acaso é mais justo'], certa: 0,
            explicacao: 'Princípio da localidade: programas voltam a usar o que usaram recentemente (laços, variáveis). O LRU aposta nisso e costuma chegar perto do Ótimo. O custo: o SO precisa registrar quando cada página foi usada.' }
    },
    {
        id: 'mem-3', modulo: 'mem', grupo: GM, titulo: 'Ótimo: a régua que ninguém consegue usar', tipo: 'contas', travar: true,
        historia: 'Mesma sequência e 3 quadros, agora com o Ótimo. No passo 5, olhe o FUTURO da sequência: das páginas na memória (1, 2 e 3), qual demora mais para ser pedida de novo?',
        inicio: () => ({ seq: SEQ_CURTA, quadros: 3, alg: 'OPT' }),
        desafios: [{ titulo: 'Ótimo: quem sai no passo 5 e total de faltas', campos: [{ rotulo: 'Sai no passo 5', certo: '3', tipo: 'ordem' }, { rotulo: 'Total de faltas', certo: '5', tipo: 'decimal' }], msg: 'Certo! FIFO 7, LRU 6, Ótimo 5.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Execute o Ótimo e confira', ok: ctx => rodouMem(ctx, 'OPT', e => e.seq === normSeq(SEQ_CURTA) && e.quadros === 3) }
        ],
        dicas: ['Depois do passo 5 vêm: 1, 2, 5. O 1 volta logo, o 2 também; o 3 nunca mais é pedido.', 'Sai o 3. Os passos 6 e 7 viram acertos. Faltas: 1, 2, 3, 4, 5. Total 5.'],
        pergunta: { texto: 'Por que o SO não usa o Ótimo de verdade?', opcoes: ['Porque precisaria saber as páginas que o programa vai pedir no futuro', 'Porque ele gasta memória demais', 'Porque ele só funciona com 3 quadros'], certa: 0,
            explicacao: 'O Ótimo exige conhecer o futuro, o que não dá. Ele serve de referência: nenhum algoritmo faz menos faltas. Na prova: Ótimo = menor número de faltas, mas não implementável na prática.' }
    },
    {
        id: 'mem-4', modulo: 'mem', grupo: GM, titulo: 'Chamado: "compramos memória e piorou"', tipo: 'chamado',
        historia: 'O servidor usa FIFO. Com 3 quadros, a sequência 1 2 3 4 1 2 5 1 2 3 4 5 dava 9 faltas. Compraram memória (4 quadros) e as faltas SUBIRAM. Reproduza o problema e mostre um algoritmo que não sofre disso.',
        inicio: () => ({ seq: SEQ_BELADY, quadros: 3, alg: 'FIFO' }),
        objetivos: [
            { texto: 'FIFO com 3 quadros', ok: ctx => rodouMem(ctx, 'FIFO', e => e.seq === normSeq(SEQ_BELADY) && e.quadros === 3) },
            { texto: 'FIFO com 4 quadros (veja as faltas subirem)', ok: ctx => rodouMem(ctx, 'FIFO', e => e.seq === normSeq(SEQ_BELADY) && e.quadros === 4) },
            { texto: 'LRU com 3 e com 4 quadros', ok: ctx => rodouMem(ctx, 'LRU', e => e.seq === normSeq(SEQ_BELADY) && e.quadros === 3) && rodouMem(ctx, 'LRU', e => e.seq === normSeq(SEQ_BELADY) && e.quadros === 4) }
        ],
        dicas: ['Mude "Quadros na memória" para 4 e execute de novo.', 'Com 4 quadros o FIFO dá 10 faltas. Agora teste o LRU com 3 e com 4.'],
        pergunta: { texto: 'Como se chama o que aconteceu com o FIFO?', opcoes: ['Anomalia de Belady: mais quadros, mais faltas', 'Thrashing', 'Fragmentação externa'], certa: 0,
            explicacao: 'Anomalia de Belady: no FIFO, aumentar a memória pode aumentar as faltas (aqui, 9 → 10). LRU e Ótimo não sofrem disso (LRU: 10 → 8). Na prova: "FIFO pode apresentar a anomalia de Belady; LRU e Ótimo não" é afirmação certa.' }
    },
    {
        id: 'mem-5', modulo: 'mem', grupo: GM, titulo: 'Chamado: "o computador só fica trocando páginas"', tipo: 'chamado',
        historia: 'Um programa repete as páginas 1 2 3 4 o tempo todo, mas só tem 3 quadros. Toda página pedida é falta: o disco não para e o computador quase não trabalha. Resolva mexendo só no número de quadros: taxa de faltas de no máximo 50%.',
        inicio: () => ({ seq: SEQ_CICLO, quadros: 3, alg: 'LRU' }),
        objetivos: [
            { texto: 'Execute com 3 quadros e veja a taxa de faltas', ok: ctx => ctx.execsMem.some(e => e.seq === normSeq(SEQ_CICLO) && e.quadros === 3) },
            { texto: 'Taxa de faltas de no máximo 50% com a mesma sequência', ok: ctx => ctx.execsMem.some(e => e.seq === normSeq(SEQ_CICLO) && e.res.taxa <= 0.5) }
        ],
        dicas: ['O programa usa 4 páginas em rodízio. Com 3 quadros, sempre falta uma.', 'Ponha 4 quadros: depois das 4 primeiras faltas, tudo vira acerto.'],
        pergunta: { texto: 'Como se chama essa situação?', opcoes: ['Thrashing (paginação excessiva): o conjunto de trabalho não cabe na memória', 'Anomalia de Belady', 'Inanição'], certa: 0,
            explicacao: 'Thrashing = o sistema passa mais tempo trocando páginas com o disco do que executando. Causa: o conjunto de trabalho (as páginas que o processo usa naquele momento) não cabe nos quadros. Solução: mais memória para o processo ou menos processos ao mesmo tempo. Trocar de algoritmo não resolve: FIFO e LRU dão 100% de faltas aqui.' }
    },
    {
        id: 'mem-6', modulo: 'mem', grupo: GM, titulo: 'Ver por dentro: LRU passo a passo', tipo: 'simulacao',
        historia: 'De volta à sequência do tutorial (7 0 1 2 0 3 0 4 2 3 0 3 2), com LRU e 3 quadros. Ande passo a passo e leia o motivo de cada saída.',
        inicio: () => ({ seq: SEQ_TUT, quadros: 3, alg: 'LRU' }),
        desafios: [{ titulo: 'No passo 6 (página 3), qual página o LRU tira?', campos: [{ rotulo: 'Sai', certo: '1', tipo: 'ordem' }], msg: 'Isso: o 0 foi usado no passo 5, o 2 no passo 4; o 1 (passo 3) é o usado há mais tempo.' }],
        objetivos: [
            { texto: 'Execute o LRU com "Próximo ▶" (sem "Ver tudo")', ok: ctx => rodouMem(ctx, 'LRU', e => e.seq === normSeq(SEQ_TUT) && e.quadros === 3 && e.passoAPasso) },
            { fixo: true, texto: 'Responda no cartão: quem sai no passo 6', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) }
        ],
        dicas: ['Antes do passo 6, a memória tem 2, 0 e 1. Quando cada um foi usado pela última vez?'],
        pergunta: { texto: 'No passo 6, o FIFO tiraria o 0. Por que o LRU não tirou?', opcoes: ['O 0 tinha acabado de ser usado (passo 5); o LRU protege o que foi usado há pouco', 'O 0 entrou por último', 'O LRU nunca tira o 0'], certa: 0,
            explicacao: 'FIFO olha quando a página ENTROU; LRU olha quando foi USADA pela última vez. O 0 entrou cedo (passo 2), mas foi usado no passo 5: para o LRU, ele está "quente". Essa é a diferença que a banca cobra.' }
    }
];
