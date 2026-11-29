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
