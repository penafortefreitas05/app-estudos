// Checagens de js/lab/itens-prova.js (node testes/e2e/itensprova.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const L = await import(new URL('../../js/lab/itens-prova.js', import.meta.url));
const C = await import(new URL('../../js/causas-erro.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const ms = (d, h = 10) => { const [a, m, x] = d.split('-').map(Number); return new Date(a, m - 1, x, h).getTime(); };

// conteúdo: 2 itens por missão, um certo e um errado, texto e porquê presentes
const ids = Object.keys(L.ITENS);
t('42 missões com itens (BD 16 + ES 12 + PT 7 + RLM 7)', ids.length, 42);
t('todas com 2 itens', ids.every((k) => L.ITENS[k].length === 2), true);
t('um certo e um errado em cada', ids.every((k) => L.ITENS[k].filter((x) => x.c).length === 1), true);
t('texto e porquê', ids.every((k) => L.ITENS[k].every((x) => x.t.length > 30 && x.p.length > 15)), true);
t('toda área tem matéria', ids.every((k) => L.MATERIA_DA_AREA[k.split('-')[0]]), true);

// responder
t('resposta inválida', L.responderItem('bd-1#0', 'X'), null);
t('item inexistente', L.responderItem('zz-9#0', 'C'), null);
const r1 = L.responderItem('bd-1#0', 'C', ms('2026-12-13'));   // gabarito Errado
t('errou: volta em 2 dias', [r1.ultima.acertou, r1.voltaEm], [false, '2026-12-15']);
const r2 = L.causaDoItem('bd-1#0', 'nao_sabia', ms('2026-12-13'));
t('causa não sabia: volta em 1 dia', r2.voltaEm, '2026-12-14');
t('causa entra na contagem geral', C.contarCausas('2026-12-13', '2026-12-13').nao_sabia, 1);
const r3 = L.responderItem('bd-1#1', 'C', ms('2026-12-13'));   // gabarito Certo
t('acertou: não volta', [r3.ultima.acertou, r3.voltaEm], [true, null]);
t('causa em item certo não vale', L.causaDoItem('bd-1#1', 'esqueci'), null);
const r4 = L.responderItem('tx-2#1', 'B', ms('2026-12-13'));
t('em branco conta como não acerto e volta', [r4.ultima.acertou, r4.voltaEm], [false, '2026-12-15']);

// voltas por área
t('hoje (13) nada volta: respondido hoje', L.itensQueVoltam('bd', '2026-12-13'), []);
t('dia 14: volta o de não sabia', L.itensQueVoltam('bd', '2026-12-14'), ['bd-1#0']);
t('outra área não mistura', L.itensQueVoltam('es', '2026-12-20'), []);
t('tx volta no dia 15', L.itensQueVoltam('tx', '2026-12-15'), ['tx-2#1']);
L.responderItem('bd-1#0', 'E', ms('2026-12-14'));
t('acertou na volta: sai da fila', L.itensQueVoltam('bd', '2026-12-20'), []);

// resumo
const s = L.resumirItens('2026-12-13', '2026-12-14');
t('resumo total', s.total, { n: 4, ok: 2, branco: 1 });
t('resumo por matéria', s.porMateria['Banco de Dados & Dados'], { n: 4, ok: 2 });
t('fora do período', L.resumirItens('2026-12-01', '2026-12-12').total.n, 0);
console.log(`itensprova.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
