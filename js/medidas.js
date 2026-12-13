// ============================================================
// js/medidas.js - As 4 medidas do Protocolo FocoPro (v277, 13/12/2026)
// ============================================================
// O Protocolo (claude/00-comece-aqui/protocolo-focopro-12-12.md) mede o progresso por 4 números,
// não pelo volume de estudo:
//   1. Acerto em inéditas: questão respondida pela primeira vez. É a melhor amostra de como
//      seria na prova (ainda não decorou a resposta). A marca "misturada" (fora do assunto do dia)
//      entra no passo 6 do Protocolo; por enquanto conta toda primeira resposta.
//   2. Retenção: a mesma questão de volta depois de 7 dias ou mais. Mede se ficou.
//   3. Erro com certeza: das respostas marcadas "Tenho certeza", quantas estavam erradas.
//      No Cebraspe é o erro mais caro: você marcou achando que sabia, e ele anula um acerto.
//   4. Nota da prova do mês: prova oficial anterior completa, nota líquida (certos − errados),
//      digitada por ele. Fica no aparelho e entra no "Salvar meu progresso".
// As metas são escolhas do Protocolo (a de inéditas é a mesma da Regra 3), não números de estudo.
// Puro: sem tela, sem rede.
import { lerLocal, gravarLocal, diaLocal } from './util.js';

export const DIAS_RETENCAO = 7;
export const MIN_MEDIDA = 10;   // respostas para a medida valer (abaixo: "pouca base")
export const METAS = { inedita: 75, retencao: 70, certezaErro: 10 };

/** Dias de calendário entre dois instantes (ms), pelo dia local. */
export function diasEntre(deMs, ateMs) {
    const meioDia = (d) => { const [x, m, y] = d.split('-').map(Number); return Date.UTC(x, m - 1, y); };
    return Math.round((meioDia(diaLocal(ateMs)) - meioDia(diaLocal(deMs))) / 86400000);
}

/**
 * Esta resposta é inédita, de retenção, ou nenhuma das duas?
 * anteriorMs: quando a questão foi respondida pela última vez antes desta (null/0 = nunca).
 */
export function tipoDaResposta(anteriorMs, agoraMs) {
    if (!anteriorMs) return 'inedita';
    return diasEntre(anteriorMs, agoraMs) >= DIAS_RETENCAO ? 'retencao' : null;
}

/** Pelo registro do histórico da questão ANTES de aplicar a resposta (js/revisao.js). */
export function tipoPeloHistorico(h, agoraMs = Date.now()) {
    if (!h || !(h.tentativas > 0)) return 'inedita';
    return h.ultimaData ? tipoDaResposta(h.ultimaData, agoraMs) : null;
}

const pct = (a, b) => (b > 0 ? Math.round((a * 100) / b) : null);

/**
 * As 4 medidas de um resumo de período (js/relatorios.js -> resumir) e do anterior.
 * Cada uma: { n, ok|err, pct, base (n >= MIN_MEDIDA), meta, naMeta, delta (só com base nos dois) }.
 */
export function medidasDoPeriodo(atual, antes) {
    const med = (n, x, meta, menorMelhor, nA, xA) => {
        const p = pct(x, n), pA = pct(xA, nA);
        const base = n >= MIN_MEDIDA;
        return {
            n, x, pct: p, base, meta,
            naMeta: base ? (menorMelhor ? p <= meta : p >= meta) : null,
            delta: base && nA >= MIN_MEDIDA ? p - pA : null,
        };
    };
    const a = atual || {}, b = antes || {};
    const comCerteza = (r) => (r.cOk || 0) + (r.cErr || 0);
    return {
        inedita: med(a.iN || 0, a.iOk || 0, METAS.inedita, false, b.iN || 0, b.iOk || 0),
        retencao: med(a.rN || 0, a.rOk || 0, METAS.retencao, false, b.rN || 0, b.rOk || 0),
        certezaErro: med(comCerteza(a), a.cErr || 0, METAS.certezaErro, true, comCerteza(b), b.cErr || 0),
    };
}

/** Inéditas por matéria (níveis por matéria), só com base. Mais fraca primeiro. */
export function ineditasPorMateria(atual, min = 8) {
    return Object.entries((atual && atual.im) || {})
        .filter(([, [n]]) => n >= min)
        .map(([materia, [n, ok]]) => ({ materia, n, ok, pct: pct(ok, n), naMeta: pct(ok, n) >= METAS.inedita }))
        .sort((x, y) => x.pct - y.pct || y.n - x.n);
}

// ---------- prova do mês ----------
export const CHAVE_PROVAS = 'focopro_provas_mes';   // { id: { dia, nome, itens, certos, errados, em } }

export function lerProvas() {
    const v = lerLocal(CHAVE_PROVAS, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

/** Confere os números. Devolve { ok: true, prova } ou { ok: false, erro }. */
export function validarProva({ dia, nome, itens, certos, errados }) {
    const n = (x) => (x === '' || x == null ? NaN : Number(x));
    const I = n(itens), C = n(certos), E = n(errados);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dia || ''))) return { ok: false, erro: 'Escolha a data em que você fez a prova.' };
    if (![I, C, E].every((x) => Number.isInteger(x) && x >= 0)) return { ok: false, erro: 'Itens, certos e errados precisam ser números inteiros.' };
    if (I < 10 || I > 300) return { ok: false, erro: 'A prova precisa ter entre 10 e 300 itens.' };
    if (C + E > I) return { ok: false, erro: `Certos + errados (${C + E}) passa do total de itens (${I}).` };
    const nm = String(nome || '').trim().slice(0, 60) || 'Prova oficial';
    return { ok: true, prova: { dia, nome: nm, itens: I, certos: C, errados: E } };
}

export function registrarProva(dados, agora = Date.now()) {
    const v = validarProva(dados);
    if (!v.ok) return v;
    const todas = lerProvas();
    const id = `p${agora.toString(36)}`;
    todas[id] = { ...v.prova, em: agora };
    gravarLocal(CHAVE_PROVAS, todas);
    return { ok: true, id, prova: todas[id] };
}

export function apagarProva(id) {
    const todas = lerProvas();
    if (!todas[id]) return false;
    delete todas[id];
    gravarLocal(CHAVE_PROVAS, todas);
    return true;
}

/** Nota líquida do Cebraspe: cada errado anula um certo. pct sobre o total de itens. */
export function notaLiquida(p) {
    const liquida = p.certos - p.errados;
    return { liquida, pct: Math.round((liquida * 100) / p.itens), brancos: p.itens - p.certos - p.errados };
}

/** Lista em ordem de data (mais antiga primeiro), com a nota. */
export function provasOrdenadas(todas = lerProvas()) {
    return Object.entries(todas)
        .filter(([, p]) => p && p.dia && p.itens > 0)
        .map(([id, p]) => ({ id, ...p, ...notaLiquida(p) }))
        .sort((a, b) => a.dia.localeCompare(b.dia) || (a.em || 0) - (b.em || 0));
}

/**
 * A prova do mês para um período: a última feita no mês do fim do período (ou antes, se o mês ainda não tem),
 * e a anterior a ela, para comparar. { atual, anterior, doMes } (doMes: a atual é deste mês).
 */
export function provaDoPeriodo(ate, lista = provasOrdenadas()) {
    const ate2 = String(ate);
    const ateAqui = lista.filter((p) => p.dia <= ate2);
    if (!ateAqui.length) return { atual: null, anterior: null, doMes: false };
    const atual = ateAqui[ateAqui.length - 1];
    return { atual, anterior: ateAqui.length > 1 ? ateAqui[ateAqui.length - 2] : null, doMes: atual.dia.slice(0, 7) === ate2.slice(0, 7) };
}
