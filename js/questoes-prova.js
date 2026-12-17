// ============================================================
// js/questoes-prova.js - Questões de prova real (v294, 17/12/2026)
// ============================================================
// Pedido do Nathan (16/12): um espaço só com questões de prova, para se testar no formato da prova.
// Decisões (17/12): as questões de prova real ficam GUARDADAS (fora do treino normal, das Misturadas
// e do Simulado) para servirem de termômetro; a entrada é uma aba no Simulado.
//   · Reservada = origem 'prova' e nunca respondida. Depois de respondida, segue a vida normal
//     (revisão, Caderno, Reestudar).
//   · Liberada = reservada de um assunto já estudado (mesma regra da revisão: js/assuntos-estudados.js).
//   · Termômetro = acerto na 1ª resposta das questões de prova, contra o das outras questões.
// Puro: sem tela, sem rede. "estudado(materia, assunto)" vem de fora.
import { ordemFixa } from './util.js';

export const PADRAO_SESSAO = 10;
export const OPCOES_SESSAO = [10, 20];
export const MIN_BASE = 10;      // respostas para o termômetro valer (igual às medidas)
export const META = 75;          // a mesma meta das inéditas (Protocolo)

export const ehDeProva = (q) => String((q && q.origem) || '').trim().toLowerCase() === 'prova';
const respondida = (h) => Boolean(h && h.tentativas > 0);
export const ehReservada = (q, historico = {}) => ehDeProva(q) && !respondida(historico[String(q.id)]);
const ehCE = (q) => String((q && q.tipo) || '').toLowerCase() === 'certo_errado';

/** Separa o banco: as de treino (sem as reservadas) e todas as de prova real. */
export function separarBanco(todas, historico = {}) {
    const treino = [], provas = [];
    (todas || []).forEach((q) => {
        if (ehDeProva(q)) provas.push(q);
        if (!ehReservada(q, historico)) treino.push(q);
    });
    return { treino, provas };
}

/**
 * Primeira resposta da questão: { ok } ou null (não dá para saber).
 * h.primeira (v294) é gravado na 1ª resposta; antes disso, "recentes" guarda as 5 últimas:
 * com até 5 tentativas, a primeira ainda está lá.
 */
export function primeiraResposta(h) {
    if (!respondida(h)) return null;
    if (h.primeira === 0 || h.primeira === 1) return { ok: h.primeira === 1 };
    const r = Array.isArray(h.recentes) ? h.recentes : [];
    if (h.tentativas <= r.length && r.length) return { ok: r[r.length - h.tentativas] === 1 };
    return null;
}

const pct = (a, b) => (b > 0 ? Math.round((a * 100) / b) : null);

/**
 * Termômetro: acerto na 1ª resposta nas questões de prova e nas outras.
 * Formato igual ao das medidas (js/medidas.js): { n, x, pct, base, meta, naMeta }.
 * liquida: certas − erradas na 1ª resposta, só nos itens Certo/Errado (regra Cebraspe).
 */
export function termometro(todas, historico = {}) {
    const p = { n: 0, x: 0, ceC: 0, ceE: 0 }, a = { n: 0, x: 0 };
    (todas || []).forEach((q) => {
        const pr = primeiraResposta(historico[String(q.id)]);
        if (!pr) return;
        const alvo = ehDeProva(q) ? p : a;
        alvo.n += 1; if (pr.ok) alvo.x += 1;
        if (alvo === p && ehCE(q)) { if (pr.ok) p.ceC += 1; else p.ceE += 1; }
    });
    const med = (o) => {
        const base = o.n >= MIN_BASE;
        return { n: o.n, x: o.x, pct: pct(o.x, o.n), base, meta: META, naMeta: base ? pct(o.x, o.n) >= META : null };
    };
    return { prova: { ...med(p), liquida: p.ceC - p.ceE, ce: p.ceC + p.ceE }, app: med(a) };
}

const chaveDaProva = (q) => [q.banca || '', q.ano || '', q.orgao || '', q.cargo || ''].join('|');

/** Nome curto da prova: "Bacen 2024", "TCU 2026"... (o órgão vem às vezes longo, com a sigla entre parênteses). */
export function nomeDaProva(orgao, ano) {
    const o = String(orgao || '').trim();
    const sigla = (o.match(/\(([^)]+)\)\s*$/) || [])[1];
    const curto = sigla || o;
    const bonito = /^bacen$/i.test(curto) ? 'Bacen' : curto;
    return `${bonito}${ano ? ` ${ano}` : ''}`.trim() || 'Prova';
}

/**
 * As provas do banco, da mais nova para a mais velha:
 * { chave, nome, banca, ano, orgao, cargo, total, feitas, acertos (1ª resposta), liberadas, guardadas, ids (liberadas, na ordem da prova) }
 */
export function provasDoBanco(provas, historico = {}, estudado = () => true) {
    const g = new Map();
    (provas || []).forEach((q) => {
        const k = chaveDaProva(q);
        if (!g.has(k)) g.set(k, { chave: k, nome: nomeDaProva(q.orgao, q.ano), banca: q.banca || '', ano: Number(q.ano) || 0, orgao: q.orgao || '', cargo: q.cargo || '', total: 0, feitas: 0, acertos: 0, comPrimeira: 0, liberadas: 0, guardadas: 0, ids: [] });
        const p = g.get(k);
        p.total += 1;
        const h = historico[String(q.id)];
        if (respondida(h)) {
            p.feitas += 1;
            const pr = primeiraResposta(h);
            if (pr) { p.comPrimeira += 1; if (pr.ok) p.acertos += 1; }
        } else if (estudado(q.materia, q.assunto)) { p.liberadas += 1; p.ids.push(String(q.id)); }
        else p.guardadas += 1;
    });
    return [...g.values()]
        .map((p) => ({ ...p, pct: pct(p.acertos, p.comPrimeira) }))
        .sort((x, y) => y.ano - x.ano || x.nome.localeCompare(y.nome));
}

/**
 * Sessão de questões de prova: só liberadas (nunca respondidas, assunto estudado).
 * Uma prova escolhida → na ordem da prova. Todas → matérias intercaladas, a ordem muda por dia.
 */
export function sessaoDeProva(provas, historico = {}, estudado = () => true, { n = PADRAO_SESSAO, chave = null, dia = '' } = {}) {
    const livres = (provas || []).filter((q) => !respondida(historico[String(q.id)]) && estudado(q.materia, q.assunto)
        && (!chave || chaveDaProva(q) === chave));
    if (chave) return livres.slice(0, n || livres.length).map((q) => String(q.id));
    // matérias intercaladas: cada matéria em ordem sorteada do dia; depois uma de cada por rodada
    const porMat = new Map();
    livres.forEach((q) => { const m = q.materia || 'Geral'; if (!porMat.has(m)) porMat.set(m, []); porMat.get(m).push(q); });
    const filas = [...porMat.entries()].map(([m, l]) => ordemFixa(l.length, `${dia}|${m}`).map((i) => l[i]));
    const ordemMat = ordemFixa(filas.length, `${dia}|materias`).map((i) => filas[i]);
    const saida = [];
    for (let r = 0; saida.length < livres.length; r++) {
        ordemMat.forEach((f) => { if (f[r]) saida.push(f[r]); });
    }
    return saida.slice(0, n || saida.length).map((q) => String(q.id));
}

/** Assuntos que, estudados, liberam mais questões de prova (mais questões primeiro). */
export function assuntosParaLiberar(provas, historico = {}, estudado = () => true, max = 5) {
    const g = new Map();
    (provas || []).forEach((q) => {
        if (respondida(historico[String(q.id)]) || estudado(q.materia, q.assunto)) return;
        const k = `${q.materia}|${q.assunto}`;
        if (!g.has(k)) g.set(k, { materia: q.materia, assunto: q.assunto, n: 0 });
        g.get(k).n += 1;
    });
    const lista = [...g.values()].sort((a, b) => b.n - a.n || String(a.assunto).localeCompare(String(b.assunto)));
    return { lista: lista.slice(0, max), assuntos: lista.length, questoes: lista.reduce((s, x) => s + x.n, 0) };
}
