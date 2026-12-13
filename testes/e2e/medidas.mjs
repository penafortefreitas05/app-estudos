// Checagens de js/medidas.js e das medidas no cache dos Relatórios (node testes/e2e/medidas.mjs, na pasta do app)
process.env.TZ = 'America/Sao_Paulo';
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const M = await import(new URL('../../js/medidas.js', import.meta.url));
const R = await import(new URL('../../js/relatorios.js', import.meta.url));
const RT = await import(new URL('../../js/retrato.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const ms = (s) => new Date(s).getTime();

// ---------- tipo da resposta ----------
t('nunca respondida = inédita', M.tipoDaResposta(null, ms('2026-12-13T10:00:00-03:00')), 'inedita');
t('6 dias depois: nada', M.tipoDaResposta(ms('2026-12-07T23:50:00-03:00'), ms('2026-12-13T00:10:00-03:00')), null);
t('7 dias de calendário: retenção', M.tipoDaResposta(ms('2026-12-06T23:50:00-03:00'), ms('2026-12-13T00:10:00-03:00')), 'retencao');
t('mesmo dia: nada', M.tipoDaResposta(ms('2026-12-13T08:00:00-03:00'), ms('2026-12-13T09:00:00-03:00')), null);
t('pelo histórico: registro novo', M.tipoPeloHistorico({ tentativas: 0 }), 'inedita');
t('pelo histórico: sem registro', M.tipoPeloHistorico(undefined), 'inedita');
t('pelo histórico: 10 dias', M.tipoPeloHistorico({ tentativas: 2, ultimaData: ms('2026-12-01T10:00:00-03:00') }, ms('2026-12-11T10:00:00-03:00')), 'retencao');
t('pelo histórico: ontem', M.tipoPeloHistorico({ tentativas: 1, ultimaData: ms('2026-12-10T10:00:00-03:00') }, ms('2026-12-11T10:00:00-03:00')), null);
t('dias entre, virada do mês', M.diasEntre(ms('2026-11-30T23:00:00-03:00'), ms('2026-12-01T01:00:00-03:00')), 1);

// ---------- cache da nuvem ----------
const L = (q, quando, acertou, materia = 'Português', confianca = 'certeza') => ({ questao_id: q, materia, acertou, confianca, created_at: new Date(quando).toISOString() });
const linhas = [
    L('1', '2026-12-01T10:00:00-03:00', true),             // inédita ok
    L('2', '2026-12-01T10:05:00-03:00', false, 'Redes'),   // inédita erro
    L('1', '2026-12-01T18:00:00-03:00', true),             // mesmo dia: nada
    L('1', '2026-12-09T10:00:00-03:00', true),             // 8 dias depois: retenção ok
    L('2', '2026-12-05T10:00:00-03:00', false, 'Redes'),   // 4 dias: nada
    L('3', '2026-12-09T11:00:00-03:00', true, 'Redes'),    // inédita ok
];
let c = R.juntarLinhas(null, linhas, null, null, 'u1', 1);
const d1 = c.dias['2026-12-01'], d9 = c.dias['2026-12-09'];
t('dia 1: 2 inéditas, 1 certa', [d1.iN, d1.iOk], [2, 1]);
t('dia 1: inéditas por matéria', d1.im, { 'Português': [1, 1], 'Redes': [1, 0] });
t('dia 9: 1 inédita, 1 retenção', [d9.iN, d9.iOk, d9.rN, d9.rOk], [1, 1, 1, 1]);
t('dia 5: nada', [c.dias['2026-12-05'].iN, c.dias['2026-12-05'].rN], [0, 0]);
t('versão 3 (v279)', c.v, 3);
t('poda: q1 guarda só a última antes do dia do cursor e as do dia', c.q['1'], [ms('2026-12-01T18:00:00-03:00'), ms('2026-12-09T10:00:00-03:00')]);
t('poda: q2 guarda só a última', c.q['2'], [ms('2026-12-05T10:00:00-03:00')]);

// Busca seguinte: refaz o dia 9 inteiro (as do dia 9 vêm de novo) e traz o dia 17
const novas = [
    L('1', '2026-12-09T10:00:00-03:00', true),
    L('3', '2026-12-09T11:00:00-03:00', true, 'Redes'),
    L('2', '2026-12-17T10:00:00-03:00', true, 'Redes'),    // 12 dias depois de 05/12: retenção
    L('4', '2026-12-17T10:10:00-03:00', false),            // inédita
];
c = R.juntarLinhas(c, novas, R.desdeQuando(c), null, 'u1', 2);
const d9b = c.dias['2026-12-09'], d17 = c.dias['2026-12-17'];
t('dia 9 refeito igual (sem contar duas vezes)', [d9b.n, d9b.iN, d9b.rN, d9b.rOk], [2, 1, 1, 1]);
t('dia 17: retenção e inédita', [d17.iN, d17.iOk, d17.rN, d17.rOk], [1, 0, 1, 1]);
t('dia 1 intacto', [c.dias['2026-12-01'].n, c.dias['2026-12-01'].iN], [3, 2]);

// fila fora de ordem: ordena antes de contar
const c2 = R.juntarLinhas(null, [L('9', '2026-12-10T10:00:00-03:00', true), L('9', '2026-12-01T10:00:00-03:00', false)], null, null, 'u1');
t('fora de ordem: a mais antiga é a inédita', [c2.dias['2026-12-01'].iN, c2.dias['2026-12-10'].rN], [1, 1]);

// cache v1 não serve mais
mem[R.CHAVE_DIAS] = JSON.stringify({ v: 1, userId: 'u1', cursor: '2026-12-12T20:00:00.000Z', dias: { '2026-12-12': { n: 5, ok: 3, m: {} } } });
const v1 = R.lerCache('u1');
t('cache v1 ainda serve offline (totais por dia)', v1 && v1.dias['2026-12-12'].n, 5);
t('cache v1: refazer do zero', [R.precisaRefazer(v1), R.desdeQuando(v1)], [true, null]);
t('cache v2: não refaz', [R.precisaRefazer(c), R.desdeQuando(c)], [false, '2026-12-17']);

// ---------- resumo do período e medidas ----------
const dias = R.montarDias(c, {});
const sem = R.resumir(dias, '2026-12-07', '2026-12-13', '2026-12-13');
t('semana: inéditas e retenção somadas', [sem.iN, sem.iOk, sem.rN, sem.rOk], [1, 1, 1, 1]);
const md = M.medidasDoPeriodo({ iN: 40, iOk: 31, rN: 12, rOk: 7, cOk: 50, cErr: 4 }, { iN: 30, iOk: 20, rN: 5, rOk: 5, cOk: 30, cErr: 6 });
t('inéditas 78%, na meta, +11', [md.inedita.pct, md.inedita.naMeta, md.inedita.delta], [78, true, 11]);
t('retenção 58%, abaixo, sem comparar (5 antes)', [md.retencao.pct, md.retencao.naMeta, md.retencao.delta], [58, false, null]);
t('erro com certeza 7%, na meta, −10', [md.certezaErro.pct, md.certezaErro.naMeta, md.certezaErro.delta], [7, true, -10]);
const pouco = M.medidasDoPeriodo({ iN: 9, iOk: 9 }, {});
t('pouca base: sem meta', [pouco.inedita.base, pouco.inedita.naMeta, pouco.inedita.pct], [false, null, 100]);
t('inéditas por matéria: só com 8+, mais fraca primeiro', M.ineditasPorMateria({ im: { A: [10, 9], B: [8, 4], C: [3, 0] } }).map((x) => [x.materia, x.pct, x.naMeta]), [['B', 50, false], ['A', 90, true]]);

// ---------- retrato: aparelho offline ----------
RT.registrarRespostaNoRetrato({ materia: 'Português', acertou: true, confianca: 'certeza', tipo: 'inedita' }, ms('2026-12-20T10:00:00-03:00'));
RT.registrarRespostaNoRetrato({ materia: 'Português', acertou: false, confianca: 'duvida', tipo: 'retencao' }, ms('2026-12-20T10:05:00-03:00'));
RT.registrarRespostaNoRetrato({ materia: 'Português', acertou: true, confianca: 'certeza' }, ms('2026-12-20T10:06:00-03:00'));
const ret = RT.lerRetratos();
t('retrato conta inéditas e retenção', [ret['2026-12-20'].resp.iN, ret['2026-12-20'].resp.iOk, ret['2026-12-20'].resp.rN, ret['2026-12-20'].resp.rOk], [1, 1, 1, 0]);
const diasOff = R.montarDias(c, ret);
t('dia só do aparelho entra nas medidas', [diasOff['2026-12-20'].iN, diasOff['2026-12-20'].rN, diasOff['2026-12-20'].im], [1, 1, { 'Português': [1, 1] }]);
// retrato antigo (sem medidas) com mais respostas que a nuvem: fica com as medidas da nuvem
const antigo = { '2026-12-17': { dia: '2026-12-17', resp: { n: 5, ok: 3, certezaOk: 3, certezaErro: 2, duvidaOk: 0, duvidaErro: 0 }, porMateria: {} } };
const diasAnt = R.montarDias(c, antigo);
t('retrato antigo: n do aparelho, medidas da nuvem', [diasAnt['2026-12-17'].n, diasAnt['2026-12-17'].iN, diasAnt['2026-12-17'].rN], [5, 1, 1]);

// ---------- prova do mês ----------
t('prova: soma passa do total', M.validarProva({ dia: '2026-12-20', itens: 120, certos: 80, errados: 50 }).ok, false);
t('prova: sem data', M.validarProva({ dia: '', itens: 120, certos: 1, errados: 1 }).ok, false);
t('prova: texto no lugar de número', M.validarProva({ dia: '2026-12-20', itens: 120, certos: 'abc', errados: 1 }).ok, false);
const p1 = M.registrarProva({ dia: '2026-11-28', nome: 'Bacen 2024 TI', itens: '120', certos: '62', errados: '30' }, 1000);
const p2 = M.registrarProva({ dia: '2026-12-20', nome: '  ', itens: 120, certos: 70, errados: 25 }, 2000);
t('prova registrada', [p1.ok, p2.ok, p2.prova.nome], [true, true, 'Prova oficial']);
t('nota líquida Cebraspe', M.notaLiquida({ itens: 120, certos: 70, errados: 25 }), { liquida: 45, pct: 38, brancos: 25 });
const dez = M.provaDoPeriodo('2026-12-31');
t('prova de dezembro e a anterior', [dez.atual.dia, dez.anterior.dia, dez.doMes, dez.atual.liquida, dez.anterior.liquida], ['2026-12-20', '2026-11-28', true, 45, 32]);
const dez15 = M.provaDoPeriodo('2026-12-15');
t('antes da prova de dezembro: a de novembro, falta a do mês', [dez15.atual.dia, dez15.doMes], ['2026-11-28', false]);
t('sem prova antes', M.provaDoPeriodo('2026-11-01').atual, null);
t('apagar', [M.apagarProva(p1.id), M.provasOrdenadas().length], [true, 1]);

// ---------- medidas no pacote da IA (v278) ----------
const relSem = R.relatorio({ dias: R.montarDias(c, {}), retratos: {}, simulados: [], p: R.periodo('semana', '2026-12-17'), hoje: '2026-12-20' });
const pac = R.resumoParaIA(relSem, { provas: [{ dia: '2026-12-16', nome: 'X', itens: 120, certos: 70, errados: 25, liquida: 45, pct: 38 }] });
t('pacote: medidas sem base vão com pct null', [pac.medidas.inedita.n, pac.medidas.inedita.pct, pac.medidas.retencao.n], [1, null, 1]);
t('pacote: prova do mês', pac.medidas.prova, { liquida: 45, pct: 38, itens: 120, doMes: true, delta: null });
const pacDia = R.resumoParaIA(relSem, { hoje: { tipo: 'novo' }, ultimos7: { iN: 20, iOk: 12, rN: 0, rOk: 0, cOk: 10, cErr: 0, im: {} }, de: '2026-12-20', ate: '2026-12-20', provas: [] });
t('pacote do Dia: medidas dos 7 dias, sem prova', [pacDia.medidas.inedita.pct, pacDia.medidas.inedita.delta, pacDia.medidas.prova], [60, null, null]);
t('pacote cabe no limite da função (8.000)', JSON.stringify(pac).length < 8000, true);

console.log(`medidas.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
