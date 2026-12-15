// Checagens de js/lab-feitas.js (v289: espelho das missões e contagem por período) (node testes/e2e/labfeitas.mjs)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
globalThis.window = { dispatchEvent() {} }; globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
const L = await import(new URL('../../js/lab-feitas.js', import.meta.url));
let ok = 0, falha = 0; const t = (n, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', n, JSON.stringify(a), JSON.stringify(b))));
mem.focopro_lab_feitas_log = JSON.stringify([{ fonte: 'focopro_lab_bd_missoes', id: 'bd-1', em: '2026-12-15T13:00:00.000Z' }, { fonte: 'focopro_lab_bd_missoes', id: 'bd-1', em: '2026-12-15T14:00:00.000Z' }, { fonte: 'focopro_lab_so_missoes', id: 'so-2', em: '2026-12-10T13:00:00.000Z' }]);
const m = L.completarMapa();
t('mapa do log: uma por missão e dia', Object.keys(m).length, 2);
mem.focopro_lab_feitas_mapa = JSON.stringify({ ...m, 'focopro_lab_jogo_missoes|c1|2026-12-16': { fonte: 'focopro_lab_jogo_missoes', id: 'c1', dia: '2026-12-16', em: 1 }, 'focopro_lab_es_missoes|es-3|2026-12-16': { fonte: 'focopro_lab_es_missoes', id: 'es-3', dia: '2026-12-16', em: 2 } });
const r = L.missoesNoPeriodo('2026-12-14', '2026-12-20');
t('período: lab e bolso de outro aparelho', [r.lab, r.bolso, r.porArea], [2, 1, { bd: 1, jogo: 1, es: 1 }]);
L.registrarMissaoFeita('focopro_lab_bolso_missoes', 'b9');
t('registrar entra no mapa', Object.values(JSON.parse(mem.focopro_lab_feitas_mapa)).some(x => x.id === 'b9'), true);
console.log(`labfeitas: ${ok} ok, ${falha} falha(s)`);
