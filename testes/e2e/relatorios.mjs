// Checagens de js/relatorios.js (node testes/e2e/relatorios.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const R = await import(new URL('../../js/relatorios.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const iso = (d, h = 10, m = 0) => { const [a, mm, dd] = d.split('-').map(Number); return new Date(a, mm - 1, dd, h, m).toISOString(); };
const L = (d, materia, acertou, confianca = 'certeza', h = 10) => ({ questao_id: 'q', materia, acertou, confianca, created_at: iso(d, h) });

// períodos
t('semana seg-dom (sáb 12/12)', R.periodo('semana', '2026-12-12'), { tipo: 'semana', de: '2026-12-07', ate: '2026-12-13' });
t('semana no domingo', R.periodo('semana', '2026-12-13').de, '2026-12-07');
t('semana na segunda', R.periodo('semana', '2026-12-14').de, '2026-12-14');
t('mês', R.periodo('mes', '2026-12-12'), { tipo: 'mes', de: '2026-12-01', ate: '2026-12-31' });
t('fevereiro', R.periodo('mes', '2027-02-10').ate, '2027-02-28');
t('mês anterior', R.anterior(R.periodo('mes', '2026-12-12')).de, '2026-11-01');
t('semana anterior', R.anterior(R.periodo('semana', '2026-12-12')).de, '2026-11-30');
t('janela do dia', R.anterior(R.periodo('dia', '2026-12-12')), { tipo: 'janela', de: '2026-12-05', ate: '2026-12-11' });
t('andar mês atrás', R.andar(R.periodo('mes', '2026-12-12'), -1).de, '2026-11-01');
t('andar mês frente', R.andar(R.periodo('mes', '2026-11-30'), 1).de, '2026-12-01');
t('andar dia', R.andar(R.periodo('dia', '2026-12-01'), -1).de, '2026-11-30');

// cache da nuvem: junta, refaz o dia do cursor sem contar duas vezes
const l1 = [L('2026-12-10', 'Redes', true), L('2026-12-10', 'Redes', false), L('2026-12-11', 'Português', true, 'duvida'), L('2026-12-11', 'Redes', false, 'duvida', 23)];
let c = R.juntarLinhas(null, l1, null, null, 'u1', 1);
t('dia 10', c.dias['2026-12-10'], { n: 2, ok: 1, cOk: 1, cErr: 1, dOk: 0, dErr: 0, iN: 1, iOk: 1, rN: 0, rOk: 0, m: { Redes: [2, 1] }, im: { Redes: [1, 1] }, ia: {} }); // v277: + inéditas e retenção; v279: + ia (sem banco, vazio)
t('dia 11 (23h fica no 11)', c.dias['2026-12-11'].n, 2);
t('desde = dia do cursor', R.desdeQuando(c), '2026-12-11');
// a nuvem devolve de novo o dia 11 inteiro + uma do dia 12
c = R.juntarLinhas(c, [L('2026-12-11', 'Português', true, 'duvida'), L('2026-12-11', 'Redes', false, 'duvida', 23), L('2026-12-11', 'Redes', true, 'certeza', 23), L('2026-12-12', 'Banco', true)], '2026-12-11', null, 'u1', 2);
t('dia 11 refeito sem dobrar', c.dias['2026-12-11'].n, 3);
t('dia 10 intacto', c.dias['2026-12-10'].n, 2);
t('matéria Geral vira a do banco de questões', R.juntarLinhas(null, [{ questao_id: '7', materia: 'Geral', acertou: true, created_at: iso('2026-12-10') }], null, id => (id === '7' ? 'RLM' : null), 'u1').dias['2026-12-10'].m, { RLM: [1, 1] });
R.gravarCache(c);
t('cache de outra conta não serve', R.lerCache('u2'), null);
t('cache da conta', R.lerCache('u1').dias['2026-12-12'].n, 1);

// offline: o aparelho tem mais respostas que a nuvem no dia 12 e respostas no 13
const retratos = {
    '2026-12-09': { dia: '2026-12-09', resp: { n: 50, ok: 1 }, porMateria: {} },                  // antes do cursor: ignora
    '2026-12-12': { dia: '2026-12-12', resp: { n: 3, ok: 2, certezaOk: 2, certezaErro: 1, duvidaOk: 0, duvidaErro: 0 }, porMateria: { Banco: { n: 3, ok: 2 } }, atributos: { precisao: 60, logica: null }, tipo: 'novo', missoes: { lab: 1, bolso: 0 }, resultado: { respondidas: 3 } },
    '2026-12-13': { dia: '2026-12-13', resp: { n: 4, ok: 4, certezaOk: 4 }, porMateria: { Redes: { n: 4, ok: 4 } }, atributos: { precisao: 64, logica: 50 }, tipo: 'erros' },
};
const dias = R.montarDias(c, retratos);
t('antes do cursor fica a nuvem', dias['2026-12-09'], undefined);
t('dia 12 do aparelho', [dias['2026-12-12'].n, dias['2026-12-12'].fonte], [3, 'aparelho']);
t('dia 13 do aparelho', dias['2026-12-13'].m, { Redes: [4, 4] });
t('dia 11 da nuvem', dias['2026-12-11'].fonte, 'nuvem');

// resumo da semana 07–13/12, com "hoje" 12/12
const s = R.resumir(dias, '2026-12-07', '2026-12-13', '2026-12-12');
t('semana total', [s.n, s.ok, s.pct], [12, 9, 75]);
t('dias estudados/possíveis', [s.diasEstudados, s.diasPossiveis], [4, 6]);
t('só aparelho marcado', s.soAparelho, true);
t('por dia tem 7', s.porDia.length, 7);
t('matérias por volume', s.materias.map(x => x.materia), ['Redes', 'Banco', 'Português']);

// relatório: comparação só com base
const muitas = []; for (let i = 0; i < 30; i++) muitas.push(L('2026-12-02', 'Redes', i < 15)); for (let i = 0; i < 30; i++) muitas.push(L('2026-12-08', 'Redes', i < 24));
for (let i = 0; i < 10; i++) { muitas.push(L('2026-12-08', 'Banco', i < 3)); muitas.push(L('2026-12-02', 'Banco', i < 5)); }
const d2 = R.montarDias(R.juntarLinhas(null, muitas, null, null, 'u1'), {});
const rs = R.relatorio({ dias: d2, retratos: {}, simulados: [], p: R.periodo('semana', '2026-12-09'), hoje: '2026-12-12' });
t('delta semana', rs.comp.deltaPct, 68 - 50);
t('delta Redes', rs.atual.materias.find(x => x.materia === 'Redes').delta, 80 - 50);
t('forte e fraca', [rs.forte.materia, rs.fraca.materia], ['Redes', 'Banco']);
const pouco = R.relatorio({ dias, retratos, simulados: [], p: R.periodo('semana', '2026-12-12'), hoje: '2026-12-12' });
t('sem base, sem comparação de acerto', pouco.comp.deltaPct, undefined);
t('volume por dia do calendário', [rs.comp.porDia, rs.comp.porDiaAntes], [Math.round(40 / 6), Math.round(40 / 7)]);
t('sem forte com 1 matéria de base', pouco.forte, null);
const rd = R.relatorio({ dias: d2, retratos: {}, simulados: [], p: R.periodo('dia', '2026-12-08'), hoje: '2026-12-12' });
t('dia: média dos 7 antes', rd.comp.mediaResp, 40);
// atributos, rotina, simulados
const pm = R.relatorio({ dias, retratos, simulados: [{ em: iso('2026-12-12'), total: 30, acertos: 21 }, { em: iso('2026-12-12'), total: 10, acertos: 9 }], p: R.periodo('mes', '2026-12-12'), hoje: '2026-12-12' });
t('atributos início e fim', [pm.atributos.inicio.dia, pm.atributos.inicio.valores.precisao, pm.atributos.fim.valores.precisao], ['2026-12-12', 60, 64]);
t('rotina', pm.rotina, { tipos: { novo: 1, erros: 1 }, lab: 1, bolso: 0, completos: 1 });
t('só simulado de prova', pm.simulados, [{ dia: '2026-12-12', total: 30, acertos: 21, pct: 70 }]);

console.log(`relatorios.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
