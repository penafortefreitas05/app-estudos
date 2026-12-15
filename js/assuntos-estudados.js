// ============================================================
// js/assuntos-estudados.js - Limpeza da revisão: só fica o que você já estudou (v287, 15/12/2026)
// ============================================================
// Pedido do Nathan (15/12): questões de assunto que ele nunca estudou (vindas de simulado) estavam caindo
// na revisão, e a resposta virava chute. Os dados não separam "respondi" de "aprendi" (Linux, Windows Server:
// dezenas de respostas, nenhum estudo), então quem decide é ele, numa varredura única por assunto.
//
// Regra, depois da varredura:
//   assunto estudado = a decisão dele na varredura (ou depois) · ou "Aprendi" · ou abriu os cartões pela abertura
//   assunto não estudado → as questões dele ficam GUARDADAS: fora da revisão, do Caderno e das contas do dia.
//   Nada é apagado: o histórico e os Relatórios não mudam. Quando o assunto vira estudado, as questões voltam
//   (erro volta hoje; o resto, no dia que estava marcado ou amanhã) — em revisao.js (aplicarGuardadas).
// Antes da varredura nada muda. As decisões vão para a nuvem (estado_estudo, chave 'estudados').
import { lerAprendidos, assuntoAprendido } from './leitura.js';
import { diaLocal } from './util.js';

export const CHAVE_ESTUDADOS = 'focopro_assuntos_estudados';   // { id: { k: 'materia|assunto', sim, em } }
export const ID_VARREDURA = '_varredura';                        // { k: '_', sim: true, em }
const chave = (m, a) => `${m}|${a}`;

/** id curto e estável para o assunto (cabe nos 80 caracteres da nuvem). */
export function idDoAssunto(k) {
    let h1 = 5381, h2 = 52711;
    for (let i = 0; i < k.length; i++) { const c = k.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; }
    return 'a' + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

export function lerEstudados() {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_ESTUDADOS) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
}
function gravar(v) { try { localStorage.setItem(CHAVE_ESTUDADOS, JSON.stringify(v)); } catch (e) { /* segue na memória */ } avisar(); }
// O app.js escuta e reaplica a regra no histórico (as questões saem ou voltam na hora)
function avisar() { try { if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new Event('focopro:estudado')); } catch (e) { /* sem tela */ } }

export function varreduraFeita(v = lerEstudados()) { return Boolean(v[ID_VARREDURA] && v[ID_VARREDURA].sim); }

/** true / false pela decisão dele; undefined se nunca decidiu. */
export function decisao(materia, assunto, v = lerEstudados()) {
    const d = v[idDoAssunto(chave(materia, assunto))];
    return d && typeof d.sim === 'boolean' ? d.sim : undefined;
}

export function ehEstudado(materia, assunto, { v = lerEstudados(), aprendidos = lerAprendidos() } = {}) {
    if (!varreduraFeita(v)) return true;               // antes da varredura, nada muda
    const d = decisao(materia, assunto, v);
    if (d !== undefined) return d;
    return assuntoAprendido(materia, assunto, aprendidos);
}

/** Marca o assunto como estudado (ou não). Devolve true se mudou algo. */
export function marcarEstudado(materia, assunto, sim = true, agora = Date.now()) {
    if (!materia || !assunto) return false;
    const v = lerEstudados();
    const k = chave(materia, assunto), id = idDoAssunto(k);
    if (v[id] && v[id].sim === sim) return false;
    v[id] = { k, sim: Boolean(sim), em: agora };
    gravar(v);
    return true;
}

/** Grava a varredura: decisoes = [{ materia, assunto, sim }]. */
export function salvarVarredura(decisoes, agora = Date.now()) {
    const v = lerEstudados();
    (decisoes || []).forEach((d) => {
        if (!d || !d.materia || !d.assunto) return;
        const k = chave(d.materia, d.assunto);
        v[idDoAssunto(k)] = { k, sim: Boolean(d.sim), em: agora };
    });
    v[ID_VARREDURA] = { k: '_', sim: true, em: agora, dia: diaLocal(agora) };
    gravar(v);
    return v;
}

// Questão "na revisão" para a contagem da tela: tem dia marcado, ou está como erro/dúvida, ou já foi guardada.
function contaNaRevisao(h) {
    if (!h || h.excluidaRevisao || h.travada) return false;
    if (h.guardadaEstudo) return Boolean(h.guardadaEstudo.revisaoEm) || ['erro', 'duvida'].includes(h.guardadaEstudo.status);
    return Boolean(h.revisaoEm) || ['erro', 'duvida'].includes(h.status);
}

/**
 * A lista da varredura: só assuntos com questões respondidas.
 * Devolve [{ materia, assuntos: [{ materia, assunto, respondidas, naRevisao, aprendi, decisao, marcado }] }],
 * matérias e assuntos na ordem de mais questões na revisão.
 */
export function listaDaVarredura(questoes, historico, { v = lerEstudados(), aprendidos = lerAprendidos() } = {}) {
    const por = new Map();
    (questoes || []).forEach((q) => {
        const h = historico && historico[String(q.id)];
        if (!h || !h.tentativas || !q.materia || !q.assunto) return;
        const k = chave(q.materia, q.assunto);
        if (!por.has(k)) {
            const aprendi = assuntoAprendido(q.materia, q.assunto, aprendidos);
            const d = decisao(q.materia, q.assunto, v);
            por.set(k, { materia: q.materia, assunto: q.assunto, respondidas: 0, naRevisao: 0, aprendi, decisao: d, marcado: d !== undefined ? d : aprendi });
        }
        const x = por.get(k);
        x.respondidas++;
        if (contaNaRevisao(h)) x.naRevisao++;
    });
    const materias = new Map();
    por.forEach((x) => { if (!materias.has(x.materia)) materias.set(x.materia, []); materias.get(x.materia).push(x); });
    return [...materias.entries()].map(([materia, assuntos]) => ({
        materia,
        assuntos: assuntos.sort((a, b) => b.naRevisao - a.naRevisao || b.respondidas - a.respondidas || a.assunto.localeCompare(b.assunto)),
    })).sort((a, b) => b.assuntos.reduce((s, x) => s + x.naRevisao, 0) - a.assuntos.reduce((s, x) => s + x.naRevisao, 0) || a.materia.localeCompare(b.materia));
}

/**
 * Para revisao.js: uma fábrica chamada a cada aplicação (lê as decisões e os "Aprendi" uma vez só).
 * Devolve null antes da varredura; depois, (id) => true se a questão deve ficar guardada.
 */
export function criarFiltroGuarda(questoes) {
    const mapa = new Map((questoes || []).map((q) => [String(q.id), q]));
    return () => {
        const v = lerEstudados();
        if (!varreduraFeita(v)) return null;
        const aprendidos = lerAprendidos(), memo = new Map();
        return (id) => {
            const q = mapa.get(String(id));
            if (!q || !q.materia || !q.assunto) return false;
            const k = chave(q.materia, q.assunto);
            if (!memo.has(k)) memo.set(k, !ehEstudado(q.materia, q.assunto, { v, aprendidos }));
            return memo.get(k);
        };
    };
}
