// ============================================================
// js/sincronia.js - O que ficava só no aparelho passa a ir para a nuvem (v284, 14/12/2026)
// ============================================================
// Antes: a memória dos cartões, as causas dos erros, os itens de prova do Laboratório e as provas do mês
// ficavam só no aparelho (e no "Salvar meu progresso"). O Nathan usa o celular e o computador: o que ele
// fazia num não aparecia no outro. Agora cada item vai para public.estado_estudo (uma linha por item).
//
// Como funciona:
//   1. Buscar: o que mudou na nuvem desde a última vez (pelo relógio do servidor, atualizado_em).
//      Para cada item, fica o MAIS NOVO (pelo "em" de cada um: quando foi respondido/marcado).
//   2. Enviar: os itens do aparelho que mudaram desde a última sincronia (comparando com um espelho do que
//      já foi para a nuvem). Item apagado no aparelho vai como "apagado" (dados null).
//      A nuvem só aceita se o "em" for igual ou mais novo que o que ela tem (função sincronizar_estado).
// Sem internet: nada muda; tudo continua no aparelho e sobe na próxima vez.
// Este módulo não fala com a rede: recebe as funções de ler e enviar (js/supabase.js) — fácil de testar.
import { lerLocal, gravarLocal } from './util.js';

export const LOJAS = {
    cartoes: 'focopro_cartoes_memoria',
    causas: 'focopro_causas_erro',
    lab_itens: 'focopro_lab_itens_prova',
    provas: 'focopro_provas_mes', estudados: 'focopro_assuntos_estudados', metas: 'focopro_semana_metas', missoes: 'focopro_lab_feitas_mapa',
};
export const CHAVE_ESPELHO = 'focopro_sync_espelho';   // { userId, cursor, itens: { 'chave|item': marca } }
const LOTE = 200;
const MAX_DADOS = 3800;   // a nuvem aceita até 4 KB por item

// Quando o item mudou pela última vez (ms). Os antigos, sem "em", usam o que tiverem.
function diaMs(d) { const t = Date.parse(`${d}T12:00:00`); return Number.isFinite(t) ? t : 0; }
export function recencia(chave, v) {
    if (!v || typeof v !== 'object') return 0;
    const em = Number(v.em) || 0;
    if (chave === 'causas' || chave === 'lab_itens') return Math.max(em, Number(v.ultima && v.ultima.em) || 0);
    if (chave === 'cartoes') {
        if (em) return em;   // com "em" (v284 em diante) vale só ele: o dia do hist (meio-dia) passaria na frente de uma mudança da manhã
        const h = Array.isArray(v.hist) && v.hist.length ? v.hist[v.hist.length - 1].d : null;
        return Math.max(h ? diaMs(h) : 0, v.visto ? diaMs(v.visto) : 0);
    }
    return em;
}

// Marca curta do conteúdo (para saber se mudou desde a última sincronia)
export function marca(v) {
    const s = JSON.stringify(v);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36) + s.length.toString(36);
}

function lerLoja(chave) { const v = lerLocal(LOJAS[chave], {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }

export function lerEspelho(userId) {
    const e = lerLocal(CHAVE_ESPELHO, null);
    return e && e.userId === userId && e.itens ? e : { userId, cursor: null, itens: {} };
}

/**
 * Junta o que veio da nuvem ao aparelho. linhas: [{ chave, item, dados, em, atualizado_em }].
 * Fica o mais novo; empate fica o do aparelho. Devolve { aplicados, cursor }.
 */
export function aplicarDaNuvem(linhas, espelho) {
    const lojas = {};
    let aplicados = 0;
    let cursor = espelho.cursor;
    (linhas || []).forEach((l) => {
        if (!l || !LOJAS[l.chave] || !l.item) return;
        if (!cursor || l.atualizado_em > cursor) cursor = l.atualizado_em;
        const loja = lojas[l.chave] || (lojas[l.chave] = lerLoja(l.chave));
        const local = loja[l.item];
        const k = `${l.chave}|${l.item}`;
        const emNuvem = Number(l.em) || 0;
        const emLocal = local ? recencia(l.chave, local) : 0;
        const localMudou = local && espelho.itens[k] !== marca(local);
        if (l.dados == null) {   // apagado em outro aparelho
            if (local && (!localMudou || emNuvem >= emLocal)) { delete loja[l.item]; aplicados++; }
            delete espelho.itens[k];
            return;
        }
        if (!local && espelho.itens[k] === marca(l.dados)) return;   // apagado aqui depois da última sincronia: a mesma versão relida não volta (o apagado sobe no envio)
        if (!local || emNuvem > emLocal || (!localMudou && emNuvem >= emLocal)) {
            loja[l.item] = l.dados; aplicados++;
            espelho.itens[k] = marca(l.dados);
        } else if (!localMudou) {
            espelho.itens[k] = marca(local);
        }
        // senão: o do aparelho é mais novo; o espelho fica diferente e ele sobe no envio
    });
    Object.entries(lojas).forEach(([chave, v]) => gravarLocal(LOJAS[chave], v));
    espelho.cursor = cursor;
    return { aplicados, cursor };
}

/** O que precisa subir: itens novos ou mudados, e os apagados (estavam no espelho e sumiram). */
export function pendentesParaEnviar(espelho, agora = Date.now()) {
    const itens = [];
    const vistos = new Set();
    Object.keys(LOJAS).forEach((chave) => {
        const loja = lerLoja(chave);
        Object.entries(loja).forEach(([item, v]) => {
            const k = `${chave}|${item}`;
            vistos.add(k);
            if (!item || item.length > 80) return;
            const m = marca(v);
            if (espelho.itens[k] === m) return;
            if (JSON.stringify(v).length > MAX_DADOS) return;   // grande demais: fica só no aparelho (não acontece com os formatos atuais)
            itens.push({ chave, item, dados: v, em: recencia(chave, v) || agora, _marca: m });
        });
    });
    Object.keys(espelho.itens).forEach((k) => {
        if (vistos.has(k)) return;
        const i = k.indexOf('|');
        itens.push({ chave: k.slice(0, i), item: k.slice(i + 1), dados: null, em: agora, _marca: null });
    });
    return itens;
}

let rodando = null;
/**
 * Uma rodada completa: buscar, juntar, enviar. ler(cursor) -> linhas | null; enviar(itens) -> true | false.
 * Devolve { ok, recebidos, enviados } (ok false = sem rede ou erro; tenta de novo na próxima).
 */
export function sincronizar(userId, { ler, enviar }) {
    if (!userId) return Promise.resolve({ ok: false });
    if (rodando) return rodando;
    rodando = (async () => {
        const espelho = lerEspelho(userId);
        const linhas = await ler(espelho.cursor);
        if (!Array.isArray(linhas)) return { ok: false };
        const { aplicados } = aplicarDaNuvem(linhas, espelho);
        gravarLocal(CHAVE_ESPELHO, espelho);
        const pend = pendentesParaEnviar(espelho);
        let enviados = 0;
        for (let i = 0; i < pend.length; i += LOTE) {
            const lote = pend.slice(i, i + LOTE);
            const ok = await enviar(lote.map(({ _marca, ...x }) => x));
            if (!ok) { gravarLocal(CHAVE_ESPELHO, espelho); return { ok: false, recebidos: aplicados, enviados }; }
            lote.forEach((x) => { const k = `${x.chave}|${x.item}`; if (x._marca) espelho.itens[k] = x._marca; else delete espelho.itens[k]; });
            enviados += lote.length;
            gravarLocal(CHAVE_ESPELHO, espelho);
        }
        return { ok: true, recebidos: aplicados, enviados };
    })().finally(() => { rodando = null; });
    return rodando;
}
