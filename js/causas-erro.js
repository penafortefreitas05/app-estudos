// ============================================================
// js/causas-erro.js - Regra 1 do Protocolo FocoPro: todo erro é um chamado (12/2026)
// ============================================================
// Depois de errar, o aluno marca POR QUE errou. A causa decide o conserto e quando a questão volta.
// Combinado com o Nathan em 12/12/2026 (doc "Protocolo FocoPro de estudo").
//
// Fica numa lista própria do aparelho (como as travadas), porque o histórico é refeito a partir da nuvem
// e a agenda seria recalculada sem a causa: aplicarCausas() reaplica depois de cada carga (revisao.js).
// Entra no backup (lab-backup.js). Nuvem: fica para depois (precisa de coluna nova em historico_respostas).
import { lerLocal, gravarLocal, diaLocal, somarDias } from './util.js';

export const CHAVE_CAUSAS = 'focopro_causas_erro';
const MAX_HIST = 6;

// Ordem fixa na tela. dias = quando a questão volta depois do erro.
export const CAUSAS = {
    nao_sabia: { rotulo: 'Não sabia', curto: 'não sabia', dias: 1, conserto: 'Conserto: teoria curta do assunto e algumas questões dele. Ela volta amanhã.' },
    esqueci: { rotulo: 'Esqueci', curto: 'esqueci', dias: 3, conserto: 'Conserto: revisão espaçada, sem teoria nova. Ela volta em 3 dias, depois 7 e 21.' },
    li_errado: { rotulo: 'Li errado / pegadinha', curto: 'li errado', dias: 3, conserto: 'Conserto: anote a armadilha (palavra como "sempre", "apenas", "exceto", negação, troca de termo). Ela volta em 3 dias, misturada com outras.' },
    chute: { rotulo: 'Chute / tempo', curto: 'chute', dias: 2, conserto: 'Conserto: na prova Cebraspe, errado anula certo; sem base, deixar em branco vale mais. Ela volta em 2 dias.' },
};
export const ORDEM_CAUSAS = ['nao_sabia', 'esqueci', 'li_errado', 'chute'];

export function lerCausas() {
    const t = lerLocal(CHAVE_CAUSAS, {});
    return t && typeof t === 'object' && !Array.isArray(t) ? t : {};
}

/** A causa marcada para o erro mais recente da questão, ou null. */
export function causaDe(id) {
    const r = lerCausas()[String(id)];
    return r && r.ultima && CAUSAS[r.ultima.causa] ? r.ultima : null;
}

/**
 * Marca (ou troca) a causa do erro de hoje da questão. Trocar no mesmo dia substitui; um erro de outro dia
 * entra no histórico. Devolve o registro salvo ou null (causa inválida).
 */
export function registrarCausa(id, causa, momento = Date.now()) {
    if (!CAUSAS[causa]) return null;
    const t = lerCausas();
    const k = String(id);
    const dia = diaLocal(momento);
    const r = t[k] && typeof t[k] === 'object' ? t[k] : { hist: [] };
    if (!Array.isArray(r.hist)) r.hist = [];
    if (r.hist.length && r.hist[r.hist.length - 1].dia === dia) r.hist[r.hist.length - 1] = { causa, dia };
    else r.hist.push({ causa, dia });
    if (r.hist.length > MAX_HIST) r.hist = r.hist.slice(-MAX_HIST);
    r.ultima = { causa, dia, em: momento };
    t[k] = r;
    gravarLocal(CHAVE_CAUSAS, t);
    return r.ultima;
}

/**
 * Reaplica a agenda pela causa: só no erro que ainda é o último da questão (mesmo dia), sem mexer em questão
 * travada (3 erros: vai para o Reestudar) nem tirada da revisão. Muda o histórico; devolve quantas mudou.
 */
export function aplicarCausas(historico, causas = lerCausas()) {
    if (!historico || typeof historico !== 'object') return 0;
    let n = 0;
    Object.entries(causas).forEach(([id, r]) => {
        const h = historico[id];
        const u = r && r.ultima;
        if (!h || !u || !CAUSAS[u.causa]) return;
        if (h.ultimaResposta !== 'errado' || !h.ultimaData || diaLocal(h.ultimaData) !== u.dia) return;
        h.causaErro = u.causa;
        if (h.travada || h.excluidaRevisao || h.guardadaEstudo) return;
        const alvo = somarDias(u.dia, CAUSAS[u.causa].dias);
        if (h.revisaoEm !== alvo) { h.revisaoEm = alvo; n++; }
    });
    return n;
}

/** Quantos erros de cada causa entre dois dias (inclusive), pelo histórico de causas deste aparelho. */
export function contarCausas(de, ate, causas = lerCausas()) {
    const cont = { nao_sabia: 0, esqueci: 0, li_errado: 0, chute: 0 };
    Object.values(causas).forEach((r) => {
        (Array.isArray(r && r.hist) ? r.hist : []).forEach((x) => {
            if (x && CAUSAS[x.causa] && x.dia >= de && x.dia <= ate) cont[x.causa]++;
        });
    });
    return cont;
}

/** Leitura curta do padrão: qual causa domina (com 5+ erros marcados) e o que isso quer dizer. */
export function leituraDasCausas(cont) {
    const total = ORDEM_CAUSAS.reduce((s, k) => s + (cont[k] || 0), 0);
    if (total < 5) return null;
    const [top] = [...ORDEM_CAUSAS].sort((a, b) => (cont[b] || 0) - (cont[a] || 0));
    const pct = Math.round(((cont[top] || 0) * 100) / total);
    if (pct < 40) return { causa: null, total, texto: 'Nenhuma causa domina: os erros estão espalhados.' };
    const o = {
        nao_sabia: 'o problema principal é conteúdo: mais teoria curta antes das questões.',
        esqueci: 'o problema principal é memória: as revisões precisam ser feitas no dia.',
        li_errado: 'o problema principal é leitura da banca: mais itens Cebraspe e atenção às palavras-armadilha.',
        chute: 'o problema principal é estratégia: na regra Cebraspe, deixar em branco quando não sabe.',
    };
    return { causa: top, total, pct, texto: `${pct}% dos erros marcados são "${CAUSAS[top].curto}": ${o[top]}` };
}
