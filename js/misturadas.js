// ============================================================
// js/misturadas.js - Misturadas do dia (Protocolo FocoPro, passo 6; v281, 13/12/2026)
// ============================================================
// Ciclo do Protocolo: "10 misturadas inéditas de assuntos antigos", todo dia.
// Por quê: nas inéditas o Nathan acertava 53% na semana de 07 a 13/12, e quase todas vinham logo depois de
// estudar o próprio assunto. Na prova o assunto não é avisado. Aqui as questões vêm de assuntos que ele já
// estudou, uma de cada assunto por vez, matérias atrasadas na prova primeiro, em ordem embaralhada.
//   - inéditas: nunca respondidas, nível Iniciante ou Intermediário (o Avançado só se faltar);
//   - se faltar inédita: completa com as que voltaram depois de 7 dias ou mais (retenção), fora as travadas;
//   - nunca do assunto do Bloco de hoje (esse já tem o passo dele).
// A lista do dia fica guardada (não muda ao reabrir) e conta como feita quando todas foram respondidas hoje.
// Puro com localStorage: sem tela, sem rede.
import { lerLocal, gravarLocal, diaLocal } from './util.js';
import { diasEntre } from './medidas.js';

export const CHAVE_MISTURADAS = 'focopro_misturadas';   // { dia, ids: [...] }
export const TAMANHO = 10;

const chave = (q) => `${q.materia || 'Geral'}|${q.assunto || 'Geral'}`;

// Aleatório previsível pelo dia: a mesma lista no celular e no computador no mesmo dia
function semente(texto) {
    let h = 2166136261;
    for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return h / 4294967296; };
}
function embaralhar(lista, rnd) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

/**
 * Escolhe as misturadas do dia.
 * questoes: o banco; historico: id -> registro; bloco: { materia, assunto } | null; atrasadas: [nome da matéria] na ordem
 * de prioridade (js/equilibrio.js). Devolve { ids, ineditas, retencao, assuntos }.
 */
export function escolherMisturadas({ questoes = [], historico = {}, hoje = diaLocal(), bloco = null, atrasadas = [], tamanho = TAMANHO, estudado = null }) {
    const rnd = semente(`misturadas|${hoje}`);
    const agora = new Date(`${hoje}T12:00:00`).getTime();
    const estudados = new Set();
    (questoes || []).forEach((q) => { const h = historico[String(q.id)]; if (h && h.tentativas > 0 && (!estudado || estudado(q.materia, q.assunto))) estudados.add(chave(q)); });   // v287: depois da limpeza, só assunto estudado
    if (bloco) estudados.delete(`${bloco.materia}|${bloco.assunto}`);

    const ineditas = new Map(), avancadas = new Map(), voltas = new Map();
    (questoes || []).forEach((q) => {
        const k = chave(q);
        if (!estudados.has(k)) return;
        const h = historico[String(q.id)];
        const add = (m) => { if (!m.has(k)) m.set(k, []); m.get(k).push(q); };
        if (!h || !(h.tentativas > 0)) add(Number(q.nivel) >= 3 ? avancadas : ineditas);
        else if (!h.travada && !h.excluidaRevisao && !h.guardadaEstudo && h.ultimaData && diasEntre(h.ultimaData, agora) >= 7) add(voltas);
    });

    const posAtr = new Map((atrasadas || []).map((m, i) => [m, i]));
    // assuntos: matérias atrasadas primeiro (na ordem da prioridade), depois as outras em ordem sorteada
    const ordemAssuntos = (mapa) => {
        const ks = embaralhar([...mapa.keys()], rnd);
        return ks.sort((a, b) => {
            const pa = posAtr.has(a.split('|')[0]) ? posAtr.get(a.split('|')[0]) : 99;
            const pb = posAtr.has(b.split('|')[0]) ? posAtr.get(b.split('|')[0]) : 99;
            return pa - pb;
        });
    };
    const escolhidas = [];
    const usados = new Set();
    // uma por assunto por rodada: mistura de verdade
    const tirar = (mapa, tipo) => {
        const filas = ordemAssuntos(mapa).map((k) => ({ k, fila: embaralhar(mapa.get(k), rnd) }));
        let mexeu = true;
        while (escolhidas.length < tamanho && mexeu) {
            mexeu = false;
            for (const f of filas) {
                if (escolhidas.length >= tamanho) break;
                const q = f.fila.shift();
                if (!q || usados.has(String(q.id))) continue;
                escolhidas.push({ q, tipo }); usados.add(String(q.id)); mexeu = true;
            }
        }
    };
    tirar(ineditas, 'inedita');
    tirar(avancadas, 'inedita');
    tirar(voltas, 'retencao');
    // ordem final: embaralhada, evitando a mesma matéria duas vezes seguidas quando der
    const lista = embaralhar(escolhidas, rnd);
    for (let i = 1; i < lista.length; i++) {
        if (lista[i].q.materia !== lista[i - 1].q.materia) continue;
        const j = lista.findIndex((x, n) => n > i && x.q.materia !== lista[i - 1].q.materia);
        if (j > 0) [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return {
        ids: lista.map((x) => String(x.q.id)),
        ineditas: lista.filter((x) => x.tipo === 'inedita').length,
        retencao: lista.filter((x) => x.tipo === 'retencao').length,
        assuntos: new Set(lista.map((x) => chave(x.q))).size,
    };
}

/** A lista de hoje: a guardada, ou uma nova (e guarda). */
export function misturadasDeHoje(dados) {
    const hoje = dados.hoje || diaLocal();
    const salvo = lerLocal(CHAVE_MISTURADAS, null);
    if (salvo && salvo.dia === hoje && Array.isArray(salvo.ids) && salvo.ids.length) return salvo;
    const e = escolherMisturadas({ ...dados, hoje });
    const novo = { dia: hoje, ids: e.ids, ineditas: e.ineditas, retencao: e.retencao, assuntos: e.assuntos };
    if (e.ids.length) gravarLocal(CHAVE_MISTURADAS, novo);
    return novo;
}

/** Quantas da lista já foram respondidas hoje. */
export function progressoMisturadas(lista, historico = {}, hoje = diaLocal()) {
    const ids = (lista && lista.ids) || [];
    const feitas = ids.filter((id) => { const h = historico[id]; return h && h.ultimaData && diaLocal(h.ultimaData) === hoje; }).length;
    return { feitas, total: ids.length, completo: ids.length > 0 && feitas >= ids.length };
}
