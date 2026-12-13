// Checagens de js/progressao.js (Regra 3) e do campo ia no cache e no retrato (node testes/e2e/progressao.mjs, na pasta do app)
process.env.TZ = 'America/Sao_Paulo';
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const P = await import(new URL('../../js/progressao.js', import.meta.url));
const R = await import(new URL('../../js/relatorios.js', import.meta.url));
const RT = await import(new URL('../../js/retrato.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const S = (dia, n, okk, cErr = 0, iN = n) => ({ dia, n, ok: okk, cErr, iN, pct: Math.round(okk * 100 / n) });
const E = (l, ns = 0) => (P.estadoDoAssunto(l, () => ns) || {}).estado;

// ---------- estado ----------
t('sem sessão', P.estadoDoAssunto([]), null);
t('1 sessão 80%: confirmar', E([S('2026-12-10', 5, 4)]), 'confirma');
t('2 sessões 80% e 75%, sem erro com certeza: avança', E([S('2026-12-10', 5, 4), S('2026-12-05', 4, 3)]), 'avanca');
t('2 sessões altas com 1 erro com certeza: repete', E([S('2026-12-10', 5, 4, 1), S('2026-12-05', 4, 3)]), 'repete');
t('erro com certeza na sessão anterior também conta', E([S('2026-12-10', 5, 5), S('2026-12-05', 4, 3, 1)]), 'repete');
t('última 67%: repete', E([S('2026-12-10', 6, 4), S('2026-12-05', 4, 4)]), 'repete');
t('última 50%: teoria', E([S('2026-12-10', 4, 2), S('2026-12-05', 4, 4)]), 'teoria');
t('80% agora, 50% antes: confirmar', E([S('2026-12-10', 5, 4), S('2026-12-05', 4, 2)]), 'confirma');
t('2 sessões < 50% com não sabia: debate', E([S('2026-12-10', 5, 2), S('2026-12-05', 4, 1)], 2), 'debate');
t('2 sessões < 50% sem não sabia: teoria', E([S('2026-12-10', 5, 2), S('2026-12-05', 4, 1)], 0), 'teoria');
t('limite: 60% é repete, 75% é alto', [E([S('d', 5, 3)]), E([S('d', 4, 3)])], ['repete', 'confirma']);

// ---------- sessões a partir dos dias ----------
const dias = {
    '2026-12-01': { ia: { 'Redes|OSI': [4, 2, 0, 4], 'BD|SQL': [2, 2, 0, 2] } },          // BD: 2 < 3, não é sessão
    '2026-12-05': { ia: { 'Redes|OSI': [4, 4, 0, 4] } },
    '2026-12-09': { ia: { 'Redes|OSI': [5, 4, 0, 0], 'BD|SQL': [3, 1, 2, 3] } },          // Redes: 5 que voltaram depois de 7+ dias
    '2026-12-10': { ia: { 'Port|Crase': [6, 2, 0, 6] } },
    '2026-12-11': { ia: { 'Port|Crase': [4, 1, 0, 4] } },
};
const ss = P.sessoesPorAssunto(dias);
t('sessões só com 3+', [ss['Redes|OSI'].length, ss['BD|SQL'].length], [3, 1]);
t('mais recente primeiro', ss['Redes|OSI'].map((x) => x.dia), ['2026-12-09', '2026-12-05', '2026-12-01']);

const qs = [
    ...['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10'].map((id) => ({ id, materia: 'Redes', assunto: 'OSI' })),
    ...['b1', 'b2', 'b3', 'b4'].map((id) => ({ id, materia: 'BD', assunto: 'SQL' })),
    ...['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12'].map((id) => ({ id, materia: 'Port', assunto: 'Crase' })),
];
const hist = Object.fromEntries(qs.filter((q) => q.id !== 'r10' && q.id !== 'p12').map((q) => [q.id, { tentativas: 1 }]));
const causas = { p1: { hist: [{ causa: 'nao_sabia', dia: '2026-12-11' }] }, p2: { hist: [{ causa: 'esqueci', dia: '2026-12-10' }] } };
const r = P.regra3({ dias, questoes: qs, historico: hist, causas });
t('ordem: teoria (SQL 33%), debate, avança', r.lista.map((x) => [x.assunto, x.estado]), [['SQL', 'teoria'], ['Crase', 'debate'], ['OSI', 'avanca']]);
t('questões novas por assunto', r.lista.map((x) => x.novas), [0, 1, 1]);
t('contagem', r.contagem, { teoria: 1, debate: 1, repete: 0, confirma: 0, avanca: 1 });
t('motivo do SQL', r.lista[0].motivo, '33% na última sessão (1 de 3)');
t('mapa por chave', P.estadosPorChave(r), { 'BD|SQL': 'teoria', 'Port|Crase': 'debate', 'Redes|OSI': 'avanca' });

// ---------- cache: ia pelo banco ----------
const L = (q, quando, acertou, confianca = 'certeza') => ({ questao_id: q, materia: 'Redes', acertou, confianca, created_at: new Date(quando).toISOString() });
const banco = { r1: { materia: 'Redes', assunto: 'OSI' }, r2: { materia: 'Redes', assunto: 'OSI' } };
const c = R.juntarLinhas(null, [
    L('r1', '2026-12-01T10:00:00-03:00', true), L('r2', '2026-12-01T10:01:00-03:00', false),
    L('r1', '2026-12-01T18:00:00-03:00', false),            // mesmo dia: não é de teste, mas é erro com certeza
    L('r2', '2026-12-09T10:00:00-03:00', true, 'duvida'),   // 8 dias depois: retenção
    L('x9', '2026-12-09T10:00:00-03:00', true),             // fora do banco: não entra
], null, null, 'u', 1, (id) => banco[id] || null);
t('ia dia 1: 2 de teste, 1 certa, 2 erros com certeza, 2 inéditas', c.dias['2026-12-01'].ia, { 'Redes|OSI': [2, 1, 2, 2] });
t('ia dia 9: retenção', c.dias['2026-12-09'].ia, { 'Redes|OSI': [1, 1, 0, 0] });
t('cache v3: precisa refazer v2', [c.v, R.precisaRefazer({ v: 2 }), R.precisaRefazer(c)], [3, true, false]);

// ---------- retrato offline ----------
const ms = (s) => new Date(s).getTime();
RT.registrarRespostaNoRetrato({ materia: 'Port', assunto: 'Crase', acertou: true, confianca: 'certeza', tipo: 'inedita' }, ms('2026-12-20T10:00:00-03:00'));
RT.registrarRespostaNoRetrato({ materia: 'Port', assunto: 'Crase', acertou: false, confianca: 'certeza', tipo: null }, ms('2026-12-20T10:01:00-03:00'));
RT.registrarRespostaNoRetrato({ materia: 'Port', assunto: 'Crase', acertou: false, confianca: 'duvida', tipo: 'retencao' }, ms('2026-12-20T10:02:00-03:00'));
const ret = RT.lerRetratos()['2026-12-20'];
t('retrato por assunto', ret.porAssunto, { 'Port|Crase': [2, 1, 1, 1] });
const d2 = R.montarDias(c, RT.lerRetratos());
t('dia do aparelho leva o ia', d2['2026-12-20'].ia, { 'Port|Crase': [2, 1, 1, 1] });
const antigo = { '2026-12-09': { dia: '2026-12-09', resp: { n: 9, ok: 5, iN: 0, iOk: 0, rN: 0, rOk: 0 }, porMateria: {} } };
t('retrato antigo (sem porAssunto) fica com o ia da nuvem', R.montarDias(c, antigo)['2026-12-09'].ia, { 'Redes|OSI': [1, 1, 0, 0] });

console.log(`progressao.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
