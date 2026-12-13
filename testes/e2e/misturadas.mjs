// Checagens de js/misturadas.js (node testes/e2e/misturadas.mjs, na pasta do app)
process.env.TZ = 'America/Sao_Paulo';
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const X = await import(new URL('../../js/misturadas.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const ms = (s) => new Date(s).getTime();
// banco: 4 matérias, 2 assuntos cada, 6 questões por assunto (nível 1 e 2), mais 2 de nível 3 em cada
const Q = [];
for (const m of ['Redes', 'Português', 'BD', 'RLM']) for (const a of ['A', 'B']) for (let i = 0; i < 8; i++) Q.push({ id: `${m}-${a}-${i}`, materia: m, assunto: `${m} ${a}`, nivel: i < 6 ? 1 + (i % 2) : 3 });
Q.push({ id: 'nunca-1', materia: 'Eco', assunto: 'Eco A', nivel: 1 });   // assunto nunca estudado
const H = {};
// estudou: Redes A, Redes B, Português A, BD A (2 respondidas em cada); RLM nada
for (const k of ['Redes-A', 'Redes-B', 'Português-A', 'BD-A']) { H[`${k}-0`] = { tentativas: 1, ultimaData: ms('2026-12-12T10:00:00-03:00') }; H[`${k}-1`] = { tentativas: 2, ultimaData: ms('2026-12-01T10:00:00-03:00') }; }
H['BD-A-0'].travada = true;
const e = X.escolherMisturadas({ questoes: Q, historico: H, hoje: '2026-12-13', bloco: { materia: 'Redes', assunto: 'Redes B' }, atrasadas: ['Português', 'BD'] });
const mat = (id) => id.split('-')[0];
const asu = (id) => id.split('-').slice(0, 2).join('-');
t('10 questões', e.ids.length, 10);
t('só de assuntos estudados (sem RLM, sem Eco, sem o do Bloco)', [...new Set(e.ids.map(asu))].sort(), ['BD-A', 'Português-A', 'Redes-A']);
t('todas inéditas', [e.ineditas, e.retencao], [10, 0]);
t('nenhuma já respondida', e.ids.filter((id) => H[id]).length, 0);
t('nível 1 e 2 antes do 3', e.ids.filter((id) => Number(id.split('-')[2]) >= 6).length, 0);
t('sem a mesma matéria duas vezes seguidas', e.ids.some((id, i) => i && mat(id) === mat(e.ids[i - 1])), false);
t('mesmo dia = mesma lista', X.escolherMisturadas({ questoes: Q, historico: H, hoje: '2026-12-13', bloco: { materia: 'Redes', assunto: 'Redes B' }, atrasadas: ['Português', 'BD'] }).ids, e.ids);
t('outro dia = outra ordem', JSON.stringify(X.escolherMisturadas({ questoes: Q, historico: H, hoje: '2026-12-14', bloco: null, atrasadas: [] }).ids) !== JSON.stringify(e.ids), true);
// poucas inéditas: completa com nível 3 e depois com as de 7+ dias (sem travada)
const H2 = {};
Q.filter((q) => q.materia === 'Português' && q.assunto === 'Português A').forEach((q, i) => { H2[q.id] = { tentativas: 1, ultimaData: ms(i < 3 ? '2026-12-01T10:00:00-03:00' : '2026-12-12T10:00:00-03:00') }; });
delete H2['Português-A-6']; delete H2['Português-A-7'];
H2['Português-A-0'].travada = true;
const e2 = X.escolherMisturadas({ questoes: Q, historico: H2, hoje: '2026-12-13' });
t('só 1 assunto estudado: 2 de nível 3 + 2 de retenção (a travada fica fora)', [e2.ids.length, e2.ineditas, e2.retencao, e2.ids.includes('Português-A-0')], [4, 2, 2, false]);
// guardada no dia e progresso
const l = X.misturadasDeHoje({ questoes: Q, historico: H, hoje: '2026-12-13', atrasadas: ['Português'] });
t('guardada', JSON.parse(mem[X.CHAVE_MISTURADAS]).dia, '2026-12-13');
const H3 = { ...H, [l.ids[0]]: { tentativas: 1, ultimaData: ms('2026-12-13T20:00:00-03:00') }, [l.ids[1]]: { tentativas: 1, ultimaData: ms('2026-12-13T20:05:00-03:00') } };
t('reabrir no dia com histórico novo: mesma lista', X.misturadasDeHoje({ questoes: Q, historico: H3, hoje: '2026-12-13' }).ids, l.ids);
t('progresso', X.progressoMisturadas(l, H3, '2026-12-13'), { feitas: 2, total: 10, completo: false });
t('sem nada estudado: vazia', X.escolherMisturadas({ questoes: Q, historico: {}, hoje: '2026-12-13' }).ids, []);
console.log(`misturadas.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
