// ============================================================
// js/lab-feitas.js - Missões do Laboratório e de bolso que contam no Meu dia (pedido do Nathan, 01/12/2026)
// ============================================================
// Cada missão concluída entra num registro com data e hora (focopro_lab_feitas_log; o prefixo focopro_lab_ faz ele
// entrar no backup "Salvar meu progresso"). Para os dias antes deste registro existir, usa a data "em" que cada
// laboratório já guardava no seu progresso. A mesma missão conta uma vez por dia. Tudo local: funciona sem internet.

import { diaLocal, lerLocal as ler } from './util.js';
const LOG = 'focopro_lab_feitas_log';
const MAX_LOG = 800;
// [chave do progresso, tipo]
const FONTES = [
    ['focopro_lab_missoes', 'lab'], ['focopro_lab_so_missoes', 'lab'], ['focopro_lab_bd_missoes', 'lab'], ['focopro_lab_es_missoes', 'lab'], ['focopro_lab_pt_missoes', 'lab'], ['focopro_lab_rlm_missoes', 'lab'],
    ['focopro_lab_bolso_missoes', 'bolso'], ['focopro_lab_bolso_bd_missoes', 'bolso'], ['focopro_lab_jogo_missoes', 'bolso']
];

// Data local AAAA-MM-DD: vem de util.js (os laboratórios importam daqui)
export { diaLocal };

// v289: espelho por missão e dia ({ 'fonte|id|dia': { fonte, id, dia, em } }), que vai para a nuvem (chave 'missoes'):
// as metas da semana contam o Laboratório feito no computador também no celular. O log continua (backup).
export const MAPA = 'focopro_lab_feitas_mapa';
const MAX_MAPA = 600;
function gravarMapa(m) {
    const ks = Object.keys(m).filter((k) => m[k]).sort((a, b) => (m[a].em || 0) - (m[b].em || 0));
    ks.slice(0, Math.max(0, ks.length - MAX_MAPA)).forEach((k) => { delete m[k]; });
    try { localStorage.setItem(MAPA, JSON.stringify(m)); } catch (e) { /* segue */ }
}
/** Leva para o espelho as missões do log que ainda não estão lá (uma vez por missão e dia). */
export function completarMapa() {
    const m = ler(MAPA, {}) || {};
    let mudou = false;
    ler(LOG, []).forEach((r) => {
        if (!r || !r.fonte) return;
        const dia = diaLocal(r.em), k = `${r.fonte}|${r.id}|${dia}`;
        if (!m[k]) { m[k] = { fonte: r.fonte, id: String(r.id), dia, em: Date.parse(r.em) || Date.now() }; mudou = true; }
    });
    if (mudou) gravarMapa(m);
    return m;
}

export function registrarMissaoFeita(fonte, id) {
    try {
        const log = ler(LOG, []);
        log.push({ fonte, id: String(id), em: new Date().toISOString() });
        localStorage.setItem(LOG, JSON.stringify(log.slice(-MAX_LOG)));
        const m = ler(MAPA, {}) || {}, dia = diaLocal(), k = `${fonte}|${id}|${dia}`;
        if (!m[k]) { m[k] = { fonte, id: String(id), dia, em: Date.now() }; gravarMapa(m); }
    } catch (e) { /* sem armazenamento: segue */ }
    // avisa o app (o atalho "Hoje" da tela Questões se redesenha)
    try { window.dispatchEvent(new CustomEvent('focopro:missao-feita', { detail: { fonte, id } })); } catch (e) { /* segue */ }
}

// Devolve [{ dia: 'AAAA-MM-DD', lab, bolso }] dos últimos `dias` dias, o último é hoje
export function missoesPorDia(dias = 7, agora = Date.now()) {
    const tipoDe = Object.fromEntries(FONTES);
    const vistos = new Set();
    const conta = {};
    const somar = (fonte, id, dia) => {
        const k = `${fonte}|${id}|${dia}`;
        if (!dia || vistos.has(k)) return;
        vistos.add(k);
        const t = tipoDe[fonte] || 'lab';
        conta[dia] = conta[dia] || { lab: 0, bolso: 0 };
        conta[dia][t]++;
    };
    ler(LOG, []).forEach(r => somar(r.fonte, r.id, diaLocal(r.em)));
    Object.values(ler(MAPA, {}) || {}).forEach(r => { if (r && r.fonte) somar(r.fonte, r.id, r.dia); });   // v289: inclui as de outro aparelho
    FONTES.forEach(([fonte]) => {
        const prog = ler(fonte, {});
        Object.entries(prog || {}).forEach(([id, p]) => {
            if (!p || !p.em) return;
            // data curta (gravada antes de 01/12) fica como está; data com hora vira o dia local
            somar(fonte, id, String(p.em).length <= 10 ? String(p.em) : diaLocal(p.em));
        });
    });
    const saida = [];
    for (let i = dias - 1; i >= 0; i--) {
        const d = new Date(agora); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
        const dia = diaLocal(d);
        saida.push({ dia, ...(conta[dia] || { lab: 0, bolso: 0 }) });
    }
    return saida;
}

// v289: área de cada fonte (metas da semana)
export const AREA_DA_FONTE = {
    focopro_lab_missoes: 'redes', focopro_lab_so_missoes: 'so', focopro_lab_bd_missoes: 'bd', focopro_lab_es_missoes: 'es', focopro_lab_pt_missoes: 'pt', focopro_lab_rlm_missoes: 'rlm',
    focopro_lab_bolso_missoes: 'bolso', focopro_lab_bolso_bd_missoes: 'bolso', focopro_lab_jogo_missoes: 'jogo',
};
/** Missões de um período (dias AAAA-MM-DD, inclusive): { lab, bolso, porArea: { redes, so, bd, es, bolso, jogo } } */
export function missoesNoPeriodo(de, ate) {
    const tipoDe = Object.fromEntries(FONTES);
    const vistos = new Set(), r = { lab: 0, bolso: 0, porArea: {} };
    const somar = (fonte, id, dia) => {
        const k = `${fonte}|${id}|${dia}`;
        if (!dia || dia < de || dia > ate || vistos.has(k)) return;
        vistos.add(k);
        r[tipoDe[fonte] || 'lab']++;
        const a = AREA_DA_FONTE[fonte] || 'lab';
        r.porArea[a] = (r.porArea[a] || 0) + 1;
    };
    ler(LOG, []).forEach(x => x && somar(x.fonte, x.id, diaLocal(x.em)));
    Object.values(ler(MAPA, {}) || {}).forEach(x => x && x.fonte && somar(x.fonte, x.id, x.dia));
    FONTES.forEach(([fonte]) => Object.entries(ler(fonte, {}) || {}).forEach(([id, p]) => {
        if (p && p.em) somar(fonte, id, String(p.em).length <= 10 ? String(p.em) : diaLocal(p.em));
    }));
    return r;
}
