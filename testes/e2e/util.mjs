import * as U from '/home/claude/app-estudos/js/util.js';
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { if (k === 'cheio') throw new Error('quota'); mem[k] = String(v); } };
const velhoDia = (d = new Date()) => { const x = d instanceof Date ? d : new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const velhoSoma = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return velhoDia(d); };
let ok = 0, falha = 0; const t = (nome, a, b) => { (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, a, b))); };
t('ausente', U.lerLocal('x', 7), 7); mem.q = '{quebrado'; t('quebrado', U.lerLocal('q', 7), 7); mem.n = 'null'; t('null', U.lerLocal('n', 7), 7);
mem.z = '0'; t('zero', U.lerLocal('z', 7), 0); t('grava', U.gravarLocal('a', { b: 1 }), true); t('lê', U.lerLocal('a', {}), { b: 1 }); t('cheio', U.gravarLocal('cheio', 1), false);
t('esc', U.esc(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#039;&amp;&#039;&lt;/a&gt;'); t('esc null', U.esc(null), ''); t('esc 0', U.esc(0), '0');
t('semAcento', U.semAcento('Ação ÉÔ'), 'acao eo'); t('semAcento vazio', U.semAcento(undefined), '');
t('plural', [U.plural(1, 'questão', 'questões'), U.plural(3, 'questão', 'questões')], ['1 questão', '3 questões']);
for (const ms of [Date.now(), new Date(2026, 11, 31, 23, 59).getTime(), new Date(2026, 0, 1, 0, 1).getTime()]) { t('dia ms', U.diaLocal(ms), velhoDia(ms)); t('dia Date', U.diaLocal(new Date(ms)), velhoDia(new Date(ms))); }
t('dia hoje', U.diaLocal(), velhoDia());
for (const n of [-40, -1, 0, 1, 3, 7, 30, 400]) t('daquiA ' + n, U.somarDias(U.diaLocal(), n), velhoSoma(n));
t('virada', U.somarDias('2026-12-31', 1), '2027-01-01'); t('fev', U.somarDias('2028-02-28', 1), '2028-02-29');
t('ordemFixa', U.ordemFixa(4, 'missao-3'), U.ordemFixa(4, 'missao-3')); t('ordemFixa perm', [...U.ordemFixa(5, 'abc')].sort(), [0, 1, 2, 3, 4]);
console.log(`util: ${ok} ok, ${falha} falhas`);
