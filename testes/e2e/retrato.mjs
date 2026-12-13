// Checagens de js/retrato.js (node testes/e2e/retrato.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const R = await import(new URL('../../js/retrato.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const d1 = new Date(2026, 11, 12, 9, 0).getTime(), noite = new Date(2026, 11, 12, 23, 59).getTime(), madrugada = new Date(2026, 11, 13, 0, 1).getTime();
R.registrarRespostaNoRetrato({ materia: 'Redes', acertou: true, confianca: 'certeza' }, d1);
R.registrarRespostaNoRetrato({ materia: 'Redes', acertou: false, confianca: 'certeza' }, d1 + 1000);
R.registrarRespostaNoRetrato({ materia: 'Banco de Dados', acertou: true, confianca: 'duvida', origem: 'simulado' }, noite);
R.registrarRespostaNoRetrato({ materia: 'Redes', acertou: true }, madrugada); // sem marcação = dúvida, já é o dia 13
const r12 = R.retratoDe('2026-12-12'), r13 = R.retratoDe('2026-12-13');
t('total 12', r12.resp, { n: 3, ok: 2, certezaOk: 1, certezaErro: 1, duvidaOk: 1, duvidaErro: 0, iN: 0, iOk: 0, rN: 0, rOk: 0 });
t('materias 12', r12.porMateria, { Redes: { n: 2, ok: 1 }, 'Banco de Dados': { n: 1, ok: 1 } });
t('origem 12', r12.origem, { questoes: 2, simulado: 1 });
t('virada do dia', r13.resp, { n: 1, ok: 1, certezaOk: 0, certezaErro: 0, duvidaOk: 1, duvidaErro: 0, iN: 0, iOk: 0, rN: 0, rOk: 0 });
// foto do dia com log do motor do dia
mem.focopro_lab_dia_log = JSON.stringify([{ dia: '2026-12-12', sugerido: 'novo', escolhido: 'erros', resultado: { respondidas: 3, errosCerteza: 1, missoes: 1 } }]);
R.fotografarDia({ atributos: [{ id: 'logica', valor: null }, { id: 'precisao', valor: 61 }], missoes: { lab: 1, bolso: 0 } }, noite);
const f = R.retratoDe('2026-12-12');
t('atributos', f.atributos, { logica: null, precisao: 61 }); t('tipo escolhido', f.tipo, 'erros'); t('resultado', f.resultado.errosCerteza, 1); t('missoes', f.missoes, { lab: 1, bolso: 0 });
t('foto não zera contagem', f.resp.n, 3);
// envio
t('pendentes', R.retratosPendentes().map(p => p.dia).sort(), ['2026-12-12', '2026-12-13']);
R.marcarEnviados(R.retratosPendentes()); t('nada pendente', R.retratosPendentes().length, 0);
R.registrarRespostaNoRetrato({ materia: 'Redes', acertou: true, confianca: 'certeza' }, madrugada + 5000);
t('só o dia mudado', R.retratosPendentes().map(p => p.dia), ['2026-12-13']);
// aparelho
const id = R.idDoAparelho(); t('id estável', R.idDoAparelho(), id); t('id formato', /^[a-z0-9]{16}$/.test(id), true);
// limite de dias
for (let i = 0; i < 410; i++) R.registrarRespostaNoRetrato({ materia: 'X', acertou: true }, new Date(2025, 0, 1 + i, 12).getTime());
t('guarda 400 dias', Object.keys(R.lerRetratos()).length, R.DIAS_GUARDADOS);
t('apagou os mais antigos', Object.keys(R.lerRetratos()).sort()[0] > '2025-01-01', true);
// dado estragado não quebra
mem.focopro_retratos = '{quebrado'; t('estragado', R.lerRetratos(), {}); R.registrarRespostaNoRetrato({ materia: 'Redes', acertou: true }, d1); t('recomeça', R.retratoDe('2026-12-12').resp.n, 1);
console.log(`retrato: ${ok} ok, ${falha} falhas`);
