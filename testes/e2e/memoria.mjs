// Checagens de js/memoria-cartoes.js (Aprender 3.0) (node testes/e2e/memoria.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const M = await import(new URL('../../js/memoria-cartoes.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const s = (id) => M.lerMemoria()[id];

t('nunca lido = novo', M.estadoDoCartao('c1'), 'novo');
M.registrarLeitura('c1', '2026-12-13');
t('primeira leitura: nível 0, volta amanhã', [s('c1').n, s('c1').prox, s('c1').visto], [0, '2026-12-14', '2026-12-13']);
M.registrarLeitura('c1', '2026-12-14');
t('ler de novo não muda', s('c1').prox, '2026-12-14');
t('aprendendo', M.estadoDoCartao('c1'), 'aprendendo');

M.responderCartao('c1', 'lembrei', '2026-12-14');
t('lembrei: nível 1, volta em 3 dias', [s('c1').n, s('c1').prox], [1, '2026-12-17']);
M.responderCartao('c1', 'nao', '2026-12-14');
t('trocar a resposta no mesmo dia parte do nível de antes', [s('c1').n, s('c1').prox, s('c1').hist.length], [0, '2026-12-15', 1]);
M.responderCartao('c1', 'lembrei', '2026-12-14');
M.responderCartao('c1', 'lembrei', '2026-12-17');
M.responderCartao('c1', 'lembrei', '2026-12-24');
t('3 lembrei seguidos: nível 3, firme, volta em 21 dias', [s('c1').n, M.estadoDoCartao('c1'), s('c1').prox], [3, 'firme', '2027-01-14']);
M.responderCartao('c1', 'quase', '2027-01-14');
t('quase: fica no nível e volta amanhã', [s('c1').n, s('c1').prox], [3, '2027-01-15']);
M.responderCartao('c1', 'nao', '2027-01-15');
t('não lembrei: volta ao 0', [s('c1').n, s('c1').prox, M.estadoDoCartao('c1')], [0, '2027-01-16', 'aprendendo']);
for (const d of ['2027-01-16', '2027-01-19', '2027-01-26', '2027-02-16', '2027-04-02']) M.responderCartao('c1', 'lembrei', d);
t('nível máximo 4 (45 dias)', [s('c1').n, s('c1').prox], [4, '2027-05-17']);
t('histórico limitado a 8', s('c1').hist.length, 8);
t('resposta inválida', M.responderCartao('c1', 'talvez'), null);

// vencidos e cartões de hoje
const cartoes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'nunca' }];
M.registrarLeitura('a', '2026-12-10');   // prox 11
M.registrarLeitura('b', '2026-12-12');   // prox 13
M.registrarLeitura('c', '2026-12-13');   // prox 14 (não vence hoje)
M.registrarLeitura('d', '2026-12-10'); M.responderCartao('d', 'lembrei', '2026-12-11');   // n1, prox 14
t('vencidos: os mais atrasados primeiro; não lido fica fora', M.vencidos(cartoes, '2026-12-13').map((x) => x.id), ['a', 'b']);
t('cartões de hoje com limite', M.cartoesDeHoje(cartoes, '2026-12-14', undefined, 2), { lista: [{ id: 'a' }, { id: 'b' }], total: 4 });
t('resumo do assunto', M.resumoDoAssunto([...cartoes, { tipo: 'comparar' }], '2026-12-13'), { n: 5, novos: 1, aprendendo: 4, firmes: 0, vencidos: 2 });
t('respostas no período (c1 guarda só as 8 últimas)', M.respostasNoPeriodo('2026-12-11', '2026-12-31'), { n: 2, lembrei: 2, quase: 0, nao: 0 });
t('respostas em jan/2027', M.respostasNoPeriodo('2027-01-01', '2027-01-31'), { n: 5, lembrei: 3, quase: 1, nao: 1 });
console.log(`memoria.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
