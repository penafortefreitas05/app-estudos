// Checagens da limpeza da revisão (v287: js/assuntos-estudados.js + aplicarGuardadas em js/revisao.js)
// (node testes/e2e/estudados.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const E = await import(new URL('../../js/assuntos-estudados.js', import.meta.url));
const R = await import(new URL('../../js/revisao.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));

const questoes = [
    { id: 1, materia: 'Redes', assunto: 'Modelo OSI' },
    { id: 2, materia: 'Redes', assunto: 'Modelo OSI' },
    { id: 3, materia: 'Sistemas Operacionais', assunto: 'Linux' },
    { id: 4, materia: 'Sistemas Operacionais', assunto: 'Linux' },
    { id: 5, materia: 'Sistemas Operacionais', assunto: 'Windows Server' },
    { id: 6, materia: 'Banco de Dados', assunto: 'SQL' },
];
const HOJE = '2026-12-15';
const novoHist = () => ({
    1: { tentativas: 2, status: 'erro', revisaoEm: HOJE, ultimaResposta: 'errado' },
    2: { tentativas: 1, status: 'acerto', revisaoEm: '2026-12-20', ultimaResposta: 'certo' },
    3: { tentativas: 1, status: 'erro', revisaoEm: HOJE, ultimaResposta: 'errado' },
    4: { tentativas: 1, status: 'acerto', revisaoEm: '2026-12-10', ultimaResposta: 'certo' },
    5: { tentativas: 3, status: 'dominada', revisaoEm: null, ultimaResposta: 'certo' },
});

// 1. Antes da varredura nada muda
t('antes: tudo estudado', E.ehEstudado('Sistemas Operacionais', 'Linux'), true);
R.definirGuarda(E.criarFiltroGuarda(questoes));
let h = novoHist();
t('antes: nada guardado', R.aplicarGuardadas(h, HOJE), { guardadas: 0, voltaram: 0 });
t('antes: revisão intacta', h[3].revisaoEm, HOJE);

// 2. A lista da varredura
mem.appEstudos_AprenderAprendidos = JSON.stringify({ 'Redes|Modelo OSI': { em: 1 } });
const lista = E.listaDaVarredura(questoes, h);
const so = lista.find(m => m.materia === 'Sistemas Operacionais'), re = lista.find(m => m.materia === 'Redes');
t('matérias com resposta (sem BD), empate em ordem alfabética', lista.map(m => m.materia), ['Redes', 'Sistemas Operacionais']);
t('Linux primeiro (2 na revisão)', so.assuntos.map(a => [a.assunto, a.respondidas, a.naRevisao]), [['Linux', 2, 2], ['Windows Server', 1, 0]]);
t('Aprendi já vem marcado', re.assuntos[0].marcado, true);
t('sem Aprendi vem desmarcado', so.assuntos[0].marcado, false);

// 3. Varredura: Redes sim (pelo Aprendi), Linux não, Windows Server não
E.salvarVarredura([{ materia: 'Redes', assunto: 'Modelo OSI', sim: true }, { materia: 'Sistemas Operacionais', assunto: 'Linux', sim: false }, { materia: 'Sistemas Operacionais', assunto: 'Windows Server', sim: false }], 1000);
t('varredura feita', E.varreduraFeita(), true);
t('Linux não estudado', E.ehEstudado('Sistemas Operacionais', 'Linux'), false);
t('assunto novo sem decisão = Aprendi?', E.ehEstudado('Banco de Dados', 'SQL'), false);
const g = R.aplicarGuardadas(h, HOJE);
t('3 guardadas', g, { guardadas: 3, voltaram: 0 });
t('Linux erro fora da revisão', [h[3].revisaoEm, h[3].status], [null, 'excluida']);
t('retrato guardado', h[3].guardadaEstudo, { status: 'erro', revisaoEm: HOJE });
t('dominada segue dominada', h[5].status, 'dominada');
t('Redes intacta', [h[1].revisaoEm, h[2].revisaoEm], [HOJE, '2026-12-20']);
t('aplicar de novo não conta voltas', R.aplicarGuardadas(h, HOJE).voltaram, 0);
t('retrato não é sobrescrito', h[3].guardadaEstudo.status, 'erro');

// 4. Resposta nova numa guardada (erro de simulado): o retrato passa a ser o novo e ela segue fora
h[4].status = 'erro'; h[4].revisaoEm = HOJE; h[4].ultimaResposta = 'errado';
R.aplicarGuardadas(h, HOJE);
t('nova resposta segue fora', h[4].revisaoEm, null);
t('retrato novo', h[4].guardadaEstudo, { status: 'erro', revisaoEm: HOJE });

// 5. Estudou Linux pela abertura: as questões voltam
t('marcar muda', E.marcarEstudado('Sistemas Operacionais', 'Linux', true, 2000), true);
t('marcar de novo não muda', E.marcarEstudado('Sistemas Operacionais', 'Linux', true, 3000), false);
const v = R.aplicarGuardadas(h, HOJE);
t('2 voltaram', v, { guardadas: 1, voltaram: 2 });
t('erro volta hoje', [h[3].status, h[3].revisaoEm], ['erro', HOJE]);
t('sem marca de guarda', h[3].guardadaEstudo, undefined);
t('Windows dominada continua guardada', Boolean(h[5].guardadaEstudo), true);

// 6. Volta de questão que estava certa: data antiga passada vai para amanhã; futura fica
const h2 = { 9: { tentativas: 1, status: 'excluida', revisaoEm: null, ultimaResposta: 'certo', guardadaEstudo: { status: 'acerto', revisaoEm: '2026-12-01' } },
             8: { tentativas: 1, status: 'excluida', revisaoEm: null, ultimaResposta: 'certo', guardadaEstudo: { status: 'acerto', revisaoEm: '2026-12-30' } } };
R.definirGuarda(() => null);
R.aplicarGuardadas(h2, HOJE);
t('data passada vira amanhã', h2[9].revisaoEm, '2026-12-16');
t('data futura fica', h2[8].revisaoEm, '2026-12-30');

// 7. Exclusão dele vence: não guarda e não devolve
const h3 = { 3: { tentativas: 1, status: 'excluida', revisaoEm: null, excluidaRevisao: true } };
R.definirGuarda(E.criarFiltroGuarda(questoes));
E.marcarEstudado('Sistemas Operacionais', 'Linux', false, 4000);
R.aplicarGuardadas(h3, HOJE);
t('excluída não ganha guarda', h3[3].guardadaEstudo, undefined);

// 8. id curto e estável
t('id estável', E.idDoAssunto('Redes|Modelo OSI'), E.idDoAssunto('Redes|Modelo OSI'));
t('id cabe na nuvem', E.idDoAssunto('x'.repeat(300)).length < 40, true);

// 9. Travadas (3 erros) liberadas por estudo depois do último erro (v287)
const ontemMs = Date.parse('2026-12-14T15:00:00-03:00'), anteMs = Date.parse('2026-12-13T15:00:00-03:00');
const ht = { 1: { tentativas: 3, erros: 3, status: 'erro', revisaoEm: null, travada: true, ultimaData: anteMs, ultimaResposta: 'errado' },
             3: { tentativas: 3, erros: 3, status: 'erro', revisaoEm: null, travada: true, ultimaData: ontemMs, ultimaResposta: 'errado' } };
const estudo = { 'Redes|Modelo OSI': { dia: '2026-12-14' }, 'Sistemas Operacionais|Linux': { dia: '2026-12-14' } };
const n9 = R.liberarPorEstudo(ht, questoes, (m, a) => estudo[`${m}|${a}`], Date.parse('2026-12-15T10:00:00-03:00'));
t('estudou no dia seguinte ao erro: libera', [n9, ht[1].travada, ht[1].revisaoEm], [1, undefined, '2026-12-15']);
t('estudou no mesmo dia do erro (só o dia): segue travada', ht[3].travada, true);
t('com o momento exato depois do erro: libera', R.liberarPorEstudo(ht, questoes, () => ({ ms: ontemMs + 60000 })), 1);
t('Reestudar ignora guardada', R.assuntosParaReestudar(questoes, { 5: { travada: true, guardadaEstudo: { status: 'erro' } } }).length, 0);

// 10. v290: estudo aberto só conta com a confirmação
E.abrirEstudo('ES', 'Scrum', new Date('2026-12-15T18:00:00'));
t('aberto hoje', E.estudoAberto(new Date('2026-12-15T18:10:00')).assunto, 'Scrum');
t('aberto não vale amanhã', E.estudoAberto(new Date('2026-12-16T09:00:00')), null);
t('abrir não marca estudado', E.decisao('ES', 'Scrum'), undefined);
E.confirmarEstudo('ES', 'Scrum', Date.parse('2026-12-15T18:20:00'));
t('confirmado: some o aberto', E.estudoAberto(new Date('2026-12-15T18:21:00')), null);
t('confirmado: estudado com o momento', [E.decisao('ES', 'Scrum'), E.lerEstudados()[E.idDoAssunto('ES|Scrum')].em], [true, Date.parse('2026-12-15T18:20:00')]);
E.confirmarEstudo('ES', 'Scrum', Date.parse('2026-12-15T19:00:00'));
t('confirmar de novo renova o momento', E.lerEstudados()[E.idDoAssunto('ES|Scrum')].em, Date.parse('2026-12-15T19:00:00'));

console.log(`estudados: ${ok} ok, ${falha} falha(s)`);
if (falha) process.exit(1);
