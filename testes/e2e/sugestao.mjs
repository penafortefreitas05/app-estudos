// Checagens de js/sugestao-simulado.js (node testes/e2e/sugestao.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const S = await import(new URL('../../js/sugestao-simulado.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const D = (m) => ({ n: 0, ok: 0, m });
const dias = {
    '2026-11-20': D({ Arquitetura: [20, 10] }),                       // parada: 22 dias
    '2026-12-04': D({ Redes: [30, 20], Português: [10, 9] }),          // antes do último simulado (05/12)
    '2026-12-05': D({ Redes: [5, 5] }),                                // dia do simulado: fora da janela
    '2026-12-08': D({ Redes: [20, 17], Dev: [9, 6], ES: [5, 5] }),
    '2026-12-10': D({ Redes: [10, 9], ES: [5, 5], SO: [12, 11], BD: [4, 4] }),
    '2026-12-11': D({ Dev: [8, 7], BD: [7, 7], Direito: [7, 7], RLM: [4, 4] }),
};
const disp = ['Arquitetura', 'Redes', 'Português', 'Dev', 'ES', 'SO', 'BD', 'Direito', 'RLM'];
const s = S.sugerirSimulado({ dias, simulados: [{ em: '2026-12-05T15:00:00Z', total: 40 }, { em: '2026-12-10T15:00:00Z', total: 10 }], hoje: '2026-12-12', disponiveis: disp, diaDeSimulado: true });
t('janela começa no dia seguinte ao último simulado de prova', [s.ultimoSimulado, s.desde], ['2026-12-05', '2026-12-06']);
t('matérias estudadas (8+), mais estudadas primeiro', s.materias, ['Redes', 'Dev', 'SO', 'BD', 'ES']);
t('Direito com 7 fica fora', s.detalhe.Direito, undefined);
t('detalhe Redes', s.detalhe.Redes, { n: 30, pct: 87, escolhida: true });
t('mais fraca', s.maisFraca, { materia: 'Dev', pct: 76 });
t('parada há 22 dias', s.paradas, { Arquitetura: 22 });
t('Português não está parada (8 dias)', 'Português' in s.paradas, false);
t('dia de simulado -> 40', s.qtd, 40);
// sem simulado: últimos 7 dias
const s2 = S.sugerirSimulado({ dias, simulados: [], hoje: '2026-12-12', disponiveis: disp });
t('sem simulado: 7 dias', s2.desde, '2026-12-06');
// simulado ontem: janela mínima de 3 dias (hoje e 2 antes)
const s3 = S.sugerirSimulado({ dias, simulados: [{ em: '2026-12-11T20:00:00Z', total: 30 }], hoje: '2026-12-12', disponiveis: disp });
t('janela mínima', s3.desde, '2026-12-10');
t('janela mínima pega SO e Dev', s3.materias.includes('SO') && s3.materias.includes('Dev'), true);
// simulado há muito tempo: no máximo 14 dias
const s4 = S.sugerirSimulado({ dias, simulados: [{ em: '2026-10-01T12:00:00Z', total: 40 }], hoje: '2026-12-12', disponiveis: disp });
t('janela máxima', s4.desde, '2026-11-29');
t('com 14 dias, Redes soma 65', s4.detalhe.Redes.n, 65);
// matéria que não existe mais no banco não é sugerida
const s5 = S.sugerirSimulado({ dias, hoje: '2026-12-12', disponiveis: ['Redes'] });
t('só matérias do banco', s5.materias, ['Redes']);
t('1 matéria -> 20 questões', s5.qtd, 20);
const s6 = S.sugerirSimulado({ dias: {}, hoje: '2026-12-12', disponiveis: disp });
t('sem base', [s6.semBase, s6.materias.length], [true, 0]);
// Regra 2: a mais atrasada entra puxada pelo peso
const s7 = S.sugerirSimulado({ dias, simulados: [{ em: '2026-12-05T15:00:00Z', total: 40 }], hoje: '2026-12-12', disponiveis: disp, atrasadas: [{ materia: 'Português', razao: 0.2 }, { materia: 'RLM', razao: 0.5 }] });
t('puxada pelo peso entra no fim', [s7.materias.at(-1), s7.puxada], ['Português', { materia: 'Português', razao: 0.2 }]);
t('mapa das atrasadas', s7.atrasadas, { 'Português': 0.2, RLM: 0.5 });
const s8 = S.sugerirSimulado({ dias, simulados: [{ em: '2026-12-05T15:00:00Z', total: 40 }], hoje: '2026-12-12', disponiveis: disp, atrasadas: [{ materia: 'Dev', razao: 0.6 }, { materia: 'RLM', razao: 0.5 }] });
t('atrasada já escolhida: pega a próxima', s8.puxada.materia, 'RLM');
const s9 = S.sugerirSimulado({ dias: {}, hoje: '2026-12-12', disponiveis: disp, atrasadas: [{ materia: 'Português', razao: 0 }] });
t('sem estudo recente mas com atrasada: sugere só ela', [s9.semBase, s9.materias, s9.qtd], [false, ['Português'], 20]);
console.log(`sugestao.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
