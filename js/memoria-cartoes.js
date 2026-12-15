// ============================================================
// js/memoria-cartoes.js - Aprender 3.0: cada cartão com memória própria (v280, 13/12/2026)
// ============================================================
// Pedido do Nathan (13/12): "ter um controle melhor sobre esses cartões, levar para outro nível".
// Dados dele: os assuntos marcados "Aprendi" tinham 68% nas questões inéditas contra 72% dos que ele nunca
// marcou. Ler e marcar não virava acerto. Por isso:
//   1. o cartão já lido volta como PERGUNTA: a frente mostra só o conceito; ele tenta lembrar, vira e marca
//      Lembrei / Quase / Não lembrei (puxar da memória fixa mais do que reler; mesmo princípio do Protocolo);
//   2. cada cartão tem nível e data de volta (1, 3, 7, 21, 45 dias). "Cartões de hoje" = os que venceram.
// Fica no aparelho (funciona offline no navio) e entra no "Salvar meu progresso". Nuvem: depois, com o "pode".
// Puro com localStorage: sem tela, sem rede.
import { lerLocal, gravarLocal, diaLocal, somarDias } from './util.js';

export const CHAVE_MEMORIA = 'focopro_cartoes_memoria';   // { idDoCartao: { n, prox, visto, hist: [{ d, r }] } }
export const INTERVALOS = [1, 3, 7, 21, 45];              // dias até voltar, pelo nível (0 a 4)
export const NIVEL_FIRME = 3;                              // lembrou em 3 voltas seguidas (a última depois de 7 dias)
export const LIMITE_HOJE = 15;                             // ~5 minutos por dia
const MAX_HIST = 8;
export const RESPOSTAS = {
    nao: { rotulo: 'Não lembrei', tecla: '1' },
    quase: { rotulo: 'Quase', tecla: '2' },
    lembrei: { rotulo: 'Lembrei', tecla: '3' },
};

export function lerMemoria() {
    const v = lerLocal(CHAVE_MEMORIA, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

/** Primeira leitura do cartão: entra na memória com nível 0 e volta amanhã. Ler de novo não muda nada. */
export function registrarLeitura(id, hoje = diaLocal()) {
    const t = lerMemoria();
    const k = String(id);
    if (t[k]) return t[k];
    t[k] = { n: 0, prox: somarDias(hoje, INTERVALOS[0]), visto: hoje, hist: [], em: Date.now() };   // em: para a nuvem (v284)
    gravarLocal(CHAVE_MEMORIA, t);
    return t[k];
}

/**
 * Resposta do cartão como pergunta.
 * lembrei: sobe um nível e volta mais tarde · quase: fica no nível e volta amanhã · não lembrei: volta ao 0, amanhã.
 * Responder de novo no mesmo dia troca a resposta do dia (não sobe dois níveis).
 */
export function responderCartao(id, resposta, hoje = diaLocal()) {
    if (!RESPOSTAS[resposta]) return null;
    const t = lerMemoria();
    const k = String(id);
    const atual = t[k] || { n: 0, prox: hoje, visto: hoje, hist: [] };
    const hist = Array.isArray(atual.hist) ? [...atual.hist] : [];
    // mesmo dia: parte do nível de antes da primeira resposta de hoje
    let n = Number(atual.n) || 0;
    if (hist.length && hist[hist.length - 1].d === hoje) { n = Number(hist[hist.length - 1].nAntes) || 0; hist.pop(); }
    const nAntes = n;
    if (resposta === 'lembrei') n = Math.min(n + 1, INTERVALOS.length - 1);
    else if (resposta === 'nao') n = 0;
    const dias = resposta === 'lembrei' ? INTERVALOS[n] : 1;
    hist.push({ d: hoje, r: resposta, nAntes });
    t[k] = { n, prox: somarDias(hoje, dias), visto: atual.visto || hoje, hist: hist.slice(-MAX_HIST), em: Date.now() };
    gravarLocal(CHAVE_MEMORIA, t);
    return t[k];
}

/** 'novo' (nunca lido), 'aprendendo' ou 'firme'. */
export function estadoDoCartao(id, memoria = lerMemoria()) {
    const s = memoria[String(id)];
    if (!s) return 'novo';
    return (Number(s.n) || 0) >= NIVEL_FIRME ? 'firme' : 'aprendendo';
}

/** Cartões vencidos (já lidos e com a volta marcada para hoje ou antes): os mais atrasados e mais fracos primeiro. */
export function vencidos(cartoes, hoje = diaLocal(), memoria = lerMemoria()) {
    return (cartoes || [])
        .filter((c) => c && c.id && memoria[c.id] && memoria[c.id].prox <= hoje)
        .sort((a, b) => memoria[a.id].prox.localeCompare(memoria[b.id].prox) || (memoria[a.id].n - memoria[b.id].n) || String(a.id).localeCompare(String(b.id)));
}

/** { lista: até LIMITE_HOJE, total vencidos } */
export function cartoesDeHoje(cartoes, hoje = diaLocal(), memoria = lerMemoria(), limite = LIMITE_HOJE) {
    const v = vencidos(cartoes, hoje, memoria);
    return { lista: v.slice(0, limite), total: v.length };
}

/** Por assunto: { n, novos, aprendendo, firmes, vencidos } */
export function resumoDoAssunto(cartoes, hoje = diaLocal(), memoria = lerMemoria()) {
    const r = { n: 0, novos: 0, aprendendo: 0, firmes: 0, vencidos: 0 };
    (cartoes || []).forEach((c) => {
        if (!c || !c.id || c.tipo === 'comparar') return;
        r.n++;
        const e = estadoDoCartao(c.id, memoria);
        if (e === 'novo') r.novos++; else if (e === 'firme') r.firmes++; else r.aprendendo++;
        if (memoria[c.id] && memoria[c.id].prox <= hoje) r.vencidos++;
    });
    return r;
}

/** Respostas de um período (para os Relatórios): { n, lembrei, quase, nao } */
export function respostasNoPeriodo(de, ate, memoria = lerMemoria()) {
    const r = { n: 0, lembrei: 0, quase: 0, nao: 0 };
    Object.values(memoria).forEach((s) => (Array.isArray(s && s.hist) ? s.hist : []).forEach((h) => {
        if (!h || h.d < de || h.d > ate || !RESPOSTAS[h.r]) return;
        r.n++; r[h.r]++;
    }));
    return r;
}
