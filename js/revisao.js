// ============================================================
// js/revisao.js - Revisão espaçada e status de cada questão (FocoPro)
// ============================================================
// Uma regra só, usada em três lugares: resposta no modo estudo (app.js), correção do
// simulado (simulado.js) e reconstrução do histórico a partir da nuvem (storage.js).
//
// Como funciona:
//   - Errou: a questão entra na revisão e volta amanhã (nível 0).
//   - Acertou "na dúvida": não prova que sabe; volta amanhã, sem subir de nível.
//   - Acertou "com certeza" no dia da revisão (ou depois): sobe de nível e o intervalo cresce
//     (1 → 3 → 7 → 21 dias). Passou da revisão de 21 dias: sai da revisão como Dominada.
//   - Acertou de novo no MESMO dia do erro: não conta. Lembrar 1 minuto depois de ver o
//     gabarito é memória de curto prazo, não aprendizado (antes isso já virava "Superada").
//   - Fora da revisão: Dominada quando acerta com certeza em 2 dias diferentes.
//   - Regra da fila (13/11/2026, decidida pelo Nathan):
//     · Dominada mais cedo: 2 acertos com certeza em revisões seguidas (nível 2) bastam, desde que a
//       questão NUNCA tenha sido errada com certeza. Quem já errou com certeza faz a cadeia completa.
//     · Dominada não some para sempre: volta numa checagem aos 45 dias e outra aos 90. Errou a
//       checagem: volta ao nível 0. Acertou na dúvida: recomeça a revisão.
//     · Acerto na dúvida volta em 2 dias (antes, 1).

import { diaLocal } from './storage.js';
import { somarDias } from './util.js';
import { aplicarCausas } from './causas-erro.js';

// Dias até a próxima revisão, por nível
export const INTERVALOS = [1, 7, 14, 30]; // 30/11/2026: acerto com certeza volta em 7 dias ou mais, crescendo (era 1, 3, 7, 21)
// Regra da fila (13/11/2026)
export const NIVEL_DOMINA_CEDO = 2;      // 2 acertos com certeza em revisões seguidas
export const CHECAGENS = [45, 90];       // dias até cada checagem de uma Dominada
export const INTERVALO_DUVIDA = 3;       // acerto na dúvida volta em 3 dias (era 2)
export const INTERVALO_ERRO_DUVIDA = 2;  // erro na dúvida volta em 2 dias; erro com certeza continua em 1

// Marca a questão como Dominada e agenda a 1ª checagem
function dominar(h, hoje) {
    h.status = 'dominada';
    h.checagem = 1;
    h.revisaoEm = somarDias(hoje, CHECAGENS[0]);
}

// Soma dias a uma data "AAAA-MM-DD" no calendário local: vem de util.js
export { somarDias };

export function novoRegistro() {
    return {
        acertos: 0,
        erros: 0,
        tentativas: 0,
        ultimaResposta: null,
        ultimaEscolha: null,
        recentes: [],
        status: 'novo',
        anotacao: ""
    };
}

/**
 * Registra uma resposta no histórico da questão (muda o objeto h).
 * resposta: { acertou, confianca: 'certeza' | 'duvida', momento (ms), letra? }
 * Sem confiança informada (respostas antigas) conta como "certeza".
 */
function aplicarRespostaBase(h, { acertou, confianca, momento = Date.now(), letra = null }) {
    const hoje = diaLocal(momento);
    const comCerteza = confianca !== 'duvida';
    const emRevisao = Boolean(h.revisaoEm);
    if (h.nivel === undefined) h.nivel = 0; // marca o registro como do formato novo

    h.tentativas = (h.tentativas || 0) + 1;
    if (h.tentativas === 1) h.primeira = acertou ? 1 : 0;   // v294: termômetro das questões de prova
    if (acertou) h.acertos = (h.acertos || 0) + 1;
    else h.erros = (h.erros || 0) + 1;

    if (!Array.isArray(h.recentes)) h.recentes = [];
    h.recentes.push(acertou ? 1 : 0);
    if (h.recentes.length > 5) h.recentes.shift();

    h.ultimaResposta = acertou ? 'certo' : 'errado';
    if (letra) h.ultimaEscolha = String(letra).trim().toUpperCase();
    h.ultimaConfianca = comCerteza ? 'certeza' : 'duvida';
    h.ultimaData = momento;

    if (!acertou) {
        if (letra) h.letraErrada = String(letra).trim().toUpperCase();
        h.nivel = 0;
        h.revisaoEm = somarDias(hoje, comCerteza ? INTERVALOS[0] : INTERVALO_ERRO_DUVIDA);
        h.status = 'erro';
        h.erroComCerteza = comCerteza;
        if (comCerteza) h.jaErrouComCerteza = true;
        h.checagem = 0;
        return h;
    }

    if (!comCerteza) {
        // Acerto no chute: revisa amanhã, sem subir de nível
        if (!emRevisao || h.status === 'dominada') {
            // Dúvida na checagem de uma Dominada: não sabe mais, recomeça a revisão
            h.nivel = 0;
            h.status = 'duvida';
            h.checagem = 0;
        }
        h.revisaoEm = somarDias(hoje, INTERVALO_DUVIDA);
        return h;
    }

    // Acerto com certeza
    if (h.ultimoDiaAcerto !== hoje) {
        h.diasComAcerto = (h.diasComAcerto || 0) + 1;
        h.ultimoDiaAcerto = hoje;
    }

    if (emRevisao) {
        if (hoje >= h.revisaoEm && h.status === 'dominada') {
            // Checagem de Dominada (45 e depois 90 dias): acertou, passa para a próxima ou encerra
            const prox = h.checagem || 1;
            if (prox < CHECAGENS.length) { h.checagem = prox + 1; h.revisaoEm = somarDias(hoje, CHECAGENS[prox]); }
            else { h.checagem = CHECAGENS.length + 1; h.revisaoEm = null; }
            return h;
        }
        if (hoje >= h.revisaoEm) {
            h.nivel = (h.nivel || 0) + 1;
            h.erroComCerteza = false;
            if (h.nivel >= INTERVALOS.length || (h.nivel >= NIVEL_DOMINA_CEDO && !h.jaErrouComCerteza)) {
                dominar(h, hoje);
            } else {
                h.revisaoEm = somarDias(hoje, INTERVALOS[h.nivel]);
                h.status = 'superado';
            }
        }
        // Antes do dia marcado: não conta, a agenda continua a mesma
        return h;
    }

    if ((h.diasComAcerto || 0) >= 2) dominar(h, hoje);
    else h.status = 'acerto';
    return h;
}

/**
 * Registra uma resposta. Questão tirada da revisão (h.excluidaRevisao) continua contando
 * acertos e erros, mas não volta para a fila: a agenda fica vazia.
 */
export function aplicarResposta(h, resposta) {
    aplicarRespostaBase(h, resposta);
    if (h.excluidaRevisao) { h.revisaoEm = null; h.status = statusFora(h.status); return h; }
    // v255: errou 3 vezes (no total) -> trava: sai da revisão até o assunto ser reestudado.
    // Acertou -> destrava. A liberação feita no "Reestudar" é reaplicada ao carregar (aplicarTravadas).
    if (!resposta.acertou && (h.erros || 0) >= ERROS_TRAVA) { h.travada = true; h.revisaoEm = null; }
    else if (h.travada) {
        delete h.travada;
        // Estava fora da revisão (sem agenda): o acerto a traz de volta, para amanhã
        if (!h.revisaoEm && h.status !== 'dominada') h.revisaoEm = somarDias(diaLocal(resposta.momento || Date.now()), 1);
    }
    return h;
}

// ============================================================
// QUESTÕES TRAVADAS (v255, 02/12/2026, pedido do Nathan)
// ============================================================
// "Se eu errar 3 vezes, essa questão não tem que ficar voltando: tem que me direcionar a estudar o assunto."
// Travada = 3 erros ou mais no total e a última resposta errada. Fica fora da revisão (sem agenda) e o
// assunto entra no "Reestudar" do Bloco do dia. Ao tocar "Estudei", as questões do assunto são liberadas
// (lista própria no aparelho, id -> quando liberou, porque o histórico da nuvem recalcula a agenda) e voltam
// à revisão no mesmo dia. Errou de novo depois de liberar: trava de novo.
export const ERROS_TRAVA = 3;
export const CHAVE_LIBERADAS = 'focopro_lab_liberadas'; // entra no "Salvar meu progresso"
export function lerLiberadas() {
    try { const v = JSON.parse(localStorage.getItem(CHAVE_LIBERADAS) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
    catch (e) { return {}; }
}
export function aplicarTravadas(historico) {
    if (!historico || typeof historico !== 'object') return historico;
    const lib = lerLiberadas();
    Object.keys(historico).forEach((id) => {
        const h = historico[id];
        if (!h || h.excluidaRevisao) return;
        const trava = (h.erros || 0) >= ERROS_TRAVA && h.ultimaResposta === 'errado';
        if (!trava) { if (h.travada) delete h.travada; return; }
        if (lib[id] && lib[id] >= (h.ultimaData || 0)) {
            if (h.travada) delete h.travada;
            if (!h.revisaoEm) h.revisaoEm = diaLocal(lib[id]);
        } else { h.travada = true; h.revisaoEm = null; }
    });
    return historico;
}
/** Libera as questões (ids) para voltar à revisão hoje. Devolve quantas liberou. */
export function liberarTravadas(historico, ids, agora = Date.now()) {
    const lib = lerLiberadas();
    let n = 0;
    ids.forEach((id) => {
        const h = historico && historico[String(id)];
        if (!h || !h.travada) return;
        lib[String(id)] = agora;
        delete h.travada; h.revisaoEm = diaLocal(agora); n++;
    });
    try { localStorage.setItem(CHAVE_LIBERADAS, JSON.stringify(lib)); } catch (e) { /* vale até fechar o app */ }
    return n;
}
/**
 * v287 (15/12, pedido do Nathan): estudou o assunto DEPOIS do último erro (Aprendi, abertura do assunto ou
 * cartões revisados) = mesmo efeito do "Estudei" do Bloco. Antes, só o botão do Bloco liberava.
 * quandoEstudou(materia, assunto) -> { ms, dia } (ms: momento exato; dia: 'AAAA-MM-DD' quando só se sabe o dia).
 */
export function liberarPorEstudo(historico, questoes, quandoEstudou, agora = Date.now()) {
    if (!historico || typeof quandoEstudou !== 'function') return 0;
    const ids = [], memo = new Map();
    (questoes || []).forEach((q) => {
        const h = historico[String(q.id)];
        if (!h || !h.travada || h.guardadaEstudo) return;
        const k = chaveDoAssunto(q);
        if (!memo.has(k)) memo.set(k, quandoEstudou(q.materia, q.assunto) || {});
        const e = memo.get(k), ult = Number(h.ultimaData) || 0;
        if ((e.ms && e.ms > ult) || (e.dia && e.dia > diaLocal(ult))) ids.push(String(q.id));
    });
    return ids.length ? liberarTravadas(historico, ids, agora) : 0;
}
/** Assuntos com questões travadas: [{ materia, assunto, ids, n }], o que tem mais primeiro. */
export function assuntosParaReestudar(questoes, historico) {
    const g = new Map();
    (questoes || []).forEach((q) => {
        const h = historico[String(q.id)];
        if (!h || !h.travada || h.guardadaEstudo) return;   // v287: assunto nunca estudado não pede reestudo
        const k = chaveDoAssunto(q);
        if (!g.has(k)) g.set(k, { materia: q.materia || 'Geral', assunto: q.assunto || 'Geral', ids: [], n: 0 });
        const x = g.get(k); x.ids.push(String(q.id)); x.n++;
    });
    return [...g.values()].sort((a, b) => b.n - a.n || a.assunto.localeCompare(b.assunto));
}
/**
 * "Onde focar" (v255): acerto por assunto com tudo o que já foi respondido.
 * Devolve { foco: [{ materia, assunto, pct, tentativas, erros, travadas }], bem: [...], dominadas, travadas }.
 * foco: até 3 assuntos com 5+ tentativas e acerto abaixo de 70%, o pior primeiro. bem: até 3 com 80%+.
 */
export function ondeFocar(questoes, historico) {
    const g = new Map();
    let dominadas = 0, travadas = 0;
    (questoes || []).forEach((q) => {
        const h = historico[String(q.id)];
        if (!h || !h.tentativas) return;
        if (h.status === 'dominada') dominadas++;
        if (h.travada) travadas++;
        const k = chaveDoAssunto(q);
        if (!g.has(k)) g.set(k, { materia: q.materia || 'Geral', assunto: q.assunto || 'Geral', tentativas: 0, acertos: 0, erros: 0, travadas: 0, dominadas: 0 });
        const x = g.get(k);
        x.tentativas += h.tentativas || 0; x.acertos += h.acertos || 0; x.erros += h.erros || 0;
        if (h.travada) x.travadas++;
        if (h.status === 'dominada') x.dominadas++;
    });
    const lista = [...g.values()].filter((x) => x.tentativas >= 5).map((x) => ({ ...x, pct: Math.round((x.acertos / x.tentativas) * 100) }));
    const foco = lista.filter((x) => x.pct < 70).sort((a, b) => a.pct - b.pct || b.erros - a.erros).slice(0, 3);
    const bem = lista.filter((x) => x.pct >= 80).sort((a, b) => b.pct - a.pct || b.tentativas - a.tentativas).slice(0, 3);
    return { foco, bem, dominadas, travadas };
}

// ============================================================
// QUESTÕES TIRADAS DA REVISÃO (30/11/2026, pedido do Nathan)
// ============================================================
// Questão de teste ou avançada demais pode ser tirada do banco de revisão. A lista fica no aparelho
// (id -> como a questão estava) e é reaplicada toda vez que o histórico é carregado, porque o
// histórico da nuvem não sabe da exclusão e sobrescreveria o registro.
// Superada e Dominada continuam contando pontos da conta; os outros estados viram "excluida"
const statusFora = (st) => (st === 'dominada' || st === 'superado' ? st : 'excluida');
export const CHAVE_EXCLUIDAS = 'appEstudos_RevisaoExcluidas';

export function lerExcluidas() {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_EXCLUIDAS) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
}
function gravarExcluidas(v) {
    try { localStorage.setItem(CHAVE_EXCLUIDAS, JSON.stringify(v)); } catch (e) { /* sem espaço: vale só até fechar o app */ }
}

/** Aplica a lista de excluídas ao histórico (muda o objeto). Chamada ao carregar o histórico. */
export function aplicarExclusoes(historico) {
    if (!historico || typeof historico !== 'object') return historico;
    const lista = lerExcluidas();
    Object.keys(lista).forEach((id) => {
        const h = historico[id];
        if (!h) return;
        if (!h.excluidaRevisao) h.excluidaRevisao = true;
        if (h.revisaoEm) h.revisaoEm = null;
        h.status = statusFora(h.status);
    });
    aplicarAdiadas(historico);
    aplicarTravadas(historico); // v255
    aplicarCausas(historico);   // Protocolo FocoPro (12/12): a causa do erro decide quando a questão volta
    aplicarGuardadas(historico); // v287: assunto não estudado fica fora (por último: vale sobre as outras regras)
    return historico;
}

// v287: QUESTÕES GUARDADAS ATÉ ESTUDAR O ASSUNTO (js/assuntos-estudados.js). O app.js define a fábrica do filtro
// quando o banco carrega. Guardada: fora da revisão (como as excluídas), lembrando como estava; quando o assunto
// vira estudado, volta: erro volta hoje; o resto no dia que estava marcado (ou amanhã); dominada continua dominada.
let fabricaGuarda = null;
export function definirGuarda(fabrica) { fabricaGuarda = typeof fabrica === 'function' ? fabrica : null; }
export function aplicarGuardadas(historico, hoje = diaLocal()) {
    if (!historico || typeof historico !== 'object') return { guardadas: 0, voltaram: 0 };
    const guardar = fabricaGuarda ? fabricaGuarda() : null;
    let guardadas = 0, voltaram = 0;
    Object.keys(historico).forEach((id) => {
        const h = historico[id];
        if (!h || typeof h !== 'object') return;
        if (guardar && guardar(id)) {
            if (h.excluidaRevisao && !h.guardadaEstudo) return;   // já está fora pela exclusão dele
            // resposta nova numa questão já guardada (ex.: simulado): o retrato passa a ser o da resposta nova
            if (!h.guardadaEstudo || h.revisaoEm || (h.status && h.status !== 'excluida' && h.status !== h.guardadaEstudo.status && h.status !== statusFora(h.guardadaEstudo.status)))
                h.guardadaEstudo = { status: h.status || 'novo', revisaoEm: h.revisaoEm || null };
            h.revisaoEm = null;
            h.status = statusFora(h.status);
            guardadas++;
        } else if (h.guardadaEstudo) {
            const a = h.guardadaEstudo;
            delete h.guardadaEstudo;
            voltaram++;
            if (h.excluidaRevisao) return;
            if (h.ultimaResposta === 'errado') { h.status = 'erro'; h.revisaoEm = hoje; h.nivel = 0; }
            else if (a.status === 'dominada' || a.status === 'superado') { h.status = a.status; h.revisaoEm = a.revisaoEm || null; }
            else if (a.status && a.status !== 'excluida') { h.status = a.status; h.revisaoEm = a.revisaoEm && a.revisaoEm > hoje ? a.revisaoEm : somarDias(hoje, 1); }
            else { h.status = h.tentativas ? 'acerto' : 'novo'; h.revisaoEm = somarDias(hoje, 1); }
        }
    });
    return { guardadas, voltaram };
}

/** Tira a questão da revisão. Guarda como ela estava para poder devolver. */
export function excluirDaRevisao(historico, id, agora = Date.now()) {
    const k = String(id);
    const h = historico && historico[k];
    if (!h) return false;
    const lista = lerExcluidas();
    if (!lista[k]) lista[k] = { em: agora, status: h.status || 'novo', revisaoEm: h.revisaoEm || null };
    gravarExcluidas(lista);
    h.excluidaRevisao = true; h.revisaoEm = null; h.status = statusFora(h.status);
    return true;
}

/** Devolve a questão à revisão: erro volta hoje; o resto volta amanhã. */
export function devolverARevisao(historico, id, hoje = diaLocal()) {
    const k = String(id);
    const lista = lerExcluidas();
    const antes = lista[k];
    delete lista[k];
    gravarExcluidas(lista);
    const h = historico && historico[k];
    if (!h) return false;
    delete h.excluidaRevisao;
    if (h.ultimaResposta === 'errado') { h.status = 'erro'; h.revisaoEm = hoje; h.nivel = 0; }
    else if (antes && antes.status && antes.status !== 'excluida') { h.status = antes.status; h.revisaoEm = antes.revisaoEm && antes.revisaoEm > hoje ? antes.revisaoEm : somarDias(hoje, 1); }
    else { h.status = h.tentativas ? 'acerto' : 'novo'; h.revisaoEm = somarDias(hoje, 1); }
    return true;
}

// Regra da fila (R3): a questão "descansa" fora do Praticar quando já está Dominada (até a checagem)
// ou foi acertada com certeza nos últimos 7 dias. Se vence hoje, não descansa.
export const DIAS_DESCANSO = 7;
export function descansa(h, hoje = diaLocal()) {
    if (!h || !h.tentativas || venceHoje(h, hoje)) return false;
    if (h.status === 'dominada') return true;
    if (h.ultimaResposta === 'certo' && h.ultimaConfianca === 'certeza' && h.ultimaData) {
        return somarDias(diaLocal(h.ultimaData), DIAS_DESCANSO) > hoje;
    }
    return false;
}

// Prioridade pela forma como a questão entrou (pedido de 30/11): errou com certeza, errou na dúvida,
// acertou na dúvida e, por último, acertou com certeza.
export function categoriaPrioridade(h) {
    if (!h) return 4;
    if (h.ultimaResposta === 'errado') return h.ultimaConfianca === 'duvida' ? 1 : 0;
    return h.ultimaConfianca === 'duvida' ? 2 : 3;
}
export function compararPrioridade(ha, hb, ida = '', idb = '') {
    const ca = categoriaPrioridade(ha), cb = categoriaPrioridade(hb);
    if (ca !== cb) return ca - cb;
    if (ha.revisaoEm !== hb.revisaoEm) return ha.revisaoEm < hb.revisaoEm ? -1 : 1;
    return String(ida).localeCompare(String(idb));
}

// A questão vence hoje (ou já venceu)?
export function venceHoje(h, hoje = diaLocal()) {
    return Boolean(h && h.revisaoEm && h.revisaoEm <= hoje);
}

/**
 * Históricos gravados antes da revisão espaçada não têm agenda.
 * Erro antigo: entra na revisão para hoje. "Superada" antiga: nível 1, revisão em 3 dias
 * a partir da última resposta. Não mexe em quem já tem agenda.
 */
export function normalizarRegistroAntigo(h) {
    if (!h || typeof h !== 'object') return h;
    // Dominada da regra antiga (sumia para sempre): ganha a checagem de 45 dias contada da última resposta
    if (h.status === 'dominada' && !h.revisaoEm && h.checagem === undefined) {
        h.checagem = 1;
        h.revisaoEm = somarDias(h.ultimaData ? diaLocal(h.ultimaData) : diaLocal(), CHECAGENS[0]);
    }
    if (h.nivel !== undefined) return h;
    const hoje = diaLocal();
    const diaUltima = h.ultimaData ? diaLocal(h.ultimaData) : hoje;
    if (h.status === 'erro' || (h.ultimaResposta === 'errado' && h.status !== 'superado')) {
        h.nivel = 0;
        h.revisaoEm = hoje;
        h.status = 'erro';
    } else if (h.status === 'superado') {
        h.nivel = 1;
        h.revisaoEm = somarDias(diaUltima, INTERVALOS[1]);
    } else if (h.tentativas > 0) {
        h.nivel = 0;
        h.diasComAcerto = h.diasComAcerto || 1;
        h.ultimoDiaAcerto = h.ultimoDiaAcerto || diaUltima;
        if (h.status !== 'dominada') h.status = 'acerto';
    }
    return h;
}

// "25/10" a partir de "2026-10-25"
export function formatarDiaCurto(dia) {
    if (!dia) return "";
    const [, m, d] = dia.split('-');
    return `${d}/${m}`;
}


// ============================================================
// FILA DO DIA: teto fixo e amostra por assunto (decidido com o Nathan em 05/11/2026)
// ============================================================
// Antes, "Revisar hoje" mostrava TODAS as questões vencidas (46, depois de uma semana parada
// seriam centenas). Agora:
//   - no máximo TETO_DIARIO questões por dia;
//   - no máximo POR_ASSUNTO de cada assunto (errou 10 de um assunto: entram 3);
//   - se a amostra do assunto foi bem (2 ou mais acertos com certeza no mesmo dia), as outras
//     vencidas desse assunto ficam em pausa (3 dias; 7 se já foi bem em mais de um dia);
//   - o resto não some: fica no Caderno de erros e volta quando chegar a vez.
// Tudo sai do histórico (que vem da nuvem), então celular e computador chegam ao mesmo resultado.

export const TETO_DIARIO = 20; // 30/11/2026: era 15; a média de revisões do Nathan é 20 por dia
export const POR_ASSUNTO = 3;
const CHAVE_FILA_DIA = 'appEstudos_FilaDia';
// Lotes extras do dia ("Revisar mais 10"): ficam só no aparelho. A fila da nuvem continua a do começo do dia.
const CHAVE_FILA_EXTRA = 'appEstudos_FilaExtra';
export const LOTE_EXTRA = 10;

export const chaveDoAssunto = (q) => `${q.materia || 'Geral'}|${q.assunto || 'Geral'}`;

const diaDe = (h) => (h && h.ultimaData ? diaLocal(h.ultimaData) : null);

// Dias de pausa do assunto hoje (0 = sem pausa). hs: históricos das questões do assunto.
export function pausaDoAssunto(hs, hoje = diaLocal()) {
    const bons = {}; // dia -> quantas questões foram bem nesse dia
    let ultimoErro = null;
    hs.forEach((h) => {
        const d = diaDe(h);
        if (!d) return;
        if (h.ultimaResposta === 'errado') {
            if (!ultimoErro || d > ultimoErro) ultimoErro = d;
        } else if (h.ultimaResposta === 'certo' && h.ultimaConfianca === 'certeza' && (h.nivel || 0) >= 1) {
            bons[d] = (bons[d] || 0) + 1;
        }
    });
    const diasBons = Object.keys(bons).filter((d) => bons[d] >= 2).sort();
    if (!diasBons.length) return 0;
    const ultimoBom = diasBons[diasBons.length - 1];
    if (ultimoErro && ultimoErro >= ultimoBom) return 0;
    const pausa = diasBons.length >= 2 ? 7 : 3;
    return somarDias(ultimoBom, pausa) > hoje ? pausa : 0;
}

/**
 * Escolhe a fila do dia. Pura: mesmo histórico e mesmo dia dão a mesma fila.
 * Devolve { fila: [questões], venciam, pausadas, adiadas }.
 */
export function montarFilaDoDia(questoes, historico, hoje = diaLocal(), { teto = TETO_DIARIO, porAssunto = POR_ASSUNTO, soPausadas = false } = {}) {
    const grupos = new Map();
    questoes.forEach((q) => {
        const k = chaveDoAssunto(q);
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(q);
    });

    let venciam = 0, pausadas = 0;
    const candidatos = [];
    grupos.forEach((qs) => {
        const hs = qs.map((q) => historico[String(q.id)]).filter(Boolean);
        const vencidas = qs.filter((q) => venceHoje(historico[String(q.id)], hoje));
        if (!vencidas.length) return;
        venciam += vencidas.length;
        const emPausa = pausaDoAssunto(hs, hoje) > 0;
        if (emPausa) pausadas += vencidas.length;
        if (emPausa !== soPausadas) return; // fila normal pula as pausadas; soPausadas (lote extra) pega só elas
        vencidas.sort((a, b) => compararPrioridade(historico[String(a.id)], historico[String(b.id)], a.id, b.id));
        candidatos.push(vencidas);
    });

    // Assuntos com mais questões vencidas e mais atrasadas primeiro
    candidatos.sort((x, y) => {
        if (x.length !== y.length) return y.length - x.length;
        const ax = historico[String(x[0].id)].revisaoEm, ay = historico[String(y[0].id)].revisaoEm;
        return ax < ay ? -1 : ax > ay ? 1 : 0;
    });

    // Uma de cada assunto por rodada, até o teto: a fila mistura assuntos em vez de despejar um só
    const fila = [];
    const rodadas = Math.min(porAssunto, Math.max(0, ...candidatos.map((l) => l.length)));
    for (let rodada = 0; rodada < rodadas && fila.length < teto; rodada++) {
        for (const lista of candidatos) {
            if (fila.length >= teto) break;
            if (lista[rodada]) fila.push(lista[rodada]);
        }
    }
    return { fila, venciam, pausadas, adiadas: venciam - pausadas - fila.length };
}

// A fila escolhida de manhã fica guardada no aparelho para o dia inteiro: sem isso, cada
// questão respondida faria entrar outra no lugar e o dia nunca acabaria.
let filaAtual = { ids: new Set(), restantes: [], total: 0, feitas: 0, venciam: 0 };

function lerFilaDoDia() {
    try {
        const f = JSON.parse(localStorage.getItem(CHAVE_FILA_DIA) || 'null');
        return f && typeof f.dia === 'string' && Array.isArray(f.ids) ? f : null;
    } catch (e) { return null; }
}

export function atualizarFilaDoDia(questoes, historico, hoje = diaLocal()) {
    if (!Array.isArray(questoes) || !questoes.length) return filaAtual;
    let salva = lerFilaDoDia();
    if (!salva || salva.dia !== hoje) {
        const r = montarFilaDoDia(questoes, historico, hoje);
        salva = { dia: hoje, ids: r.fila.map((q) => String(q.id)), venciam: r.venciam };
        // Fila vazia não é gravada: o histórico pode ainda não ter chegado
        if (salva.ids.length) {
            try { localStorage.setItem(CHAVE_FILA_DIA, JSON.stringify(salva)); } catch (e) { /* refaz na próxima */ }
        }
    }
    const porId = new Map(questoes.map((q) => [String(q.id), q]));
    const extra = lerExtra(hoje).filter((id) => !salva.ids.includes(id));
    const presentes = [...salva.ids, ...extra].filter((id) => porId.has(id));
    const restantes = presentes
        .filter((id) => venceHoje(historico[id], hoje))
        .map((id) => porId.get(id));
    filaAtual = {
        ids: new Set(restantes.map((q) => String(q.id))),
        restantes,
        total: presentes.length,
        feitas: presentes.length - restantes.length,
        venciam: salva.venciam || 0,
        extras: extra.length
    };
    return filaAtual;
}

function lerExtra(hoje) {
    try {
        const e = JSON.parse(localStorage.getItem(CHAVE_FILA_EXTRA) || 'null');
        return e && e.dia === hoje && Array.isArray(e.ids) ? e.ids.map(String) : [];
    } catch (e) { return []; }
}

// Vencidas que ainda podem entrar num lote extra hoje, na mesma ordem da fila
// (erro com certeza primeiro, assuntos misturados). Assuntos em pausa ficam de fora (regra do método).
// Pedido de 29/11: num dia em que quase tudo vencido está em assuntos em pausa, a fila sai curta (ex.: 6)
// e ele não alcança a meta de 20. Os lotes extras pegam primeiro as vencidas fora de pausa e, depois,
// as dos assuntos em pausa. A fila automática do dia continua respeitando a pausa.
function candidatasExtras(questoes, historico, hoje) {
    const opc = { teto: Infinity, porAssunto: Infinity };
    const normais = montarFilaDoDia(questoes, historico, hoje, opc);
    const pausa = montarFilaDoDia(questoes, historico, hoje, { ...opc, soPausadas: true });
    const ja = new Set([...(lerFilaDoDia() || { ids: [] }).ids, ...lerExtra(hoje)]);
    const lista = [...normais.fila, ...pausa.fila].filter((q) => !ja.has(String(q.id)));
    return { lista, pausadas: normais.pausadas, venciam: normais.venciam };
}

export function extrasDisponiveis(questoes, historico, hoje = diaLocal()) {
    if (!Array.isArray(questoes) || !questoes.length) return 0;
    return candidatasExtras(questoes, historico, hoje).lista.length;
}

/** Põe mais um lote de vencidas na fila de hoje. Devolve quantas entraram. */
export function ampliarFilaDoDia(questoes, historico, n = LOTE_EXTRA, hoje = diaLocal()) {
    const novas = candidatasExtras(questoes, historico, hoje).lista.slice(0, n).map((q) => String(q.id));
    if (!novas.length) return 0;
    try { localStorage.setItem(CHAVE_FILA_EXTRA, JSON.stringify({ dia: hoje, ids: [...lerExtra(hoje), ...novas] })); } catch (e) { return 0; }
    atualizarFilaDoDia(questoes, historico, hoje);
    return novas.length;
}

/**
 * Relatório de revisões vencidas (só contagens). Devolve
 * { total, pausadas, naFilaHoje, maisAntiga (dia), diasMaisAntiga, materias: [{ materia, total, assuntos: [{ assunto, total, pausado, maisAntiga }] }] }
 */
export function relatorioVencidas(questoes, historico, hoje = diaLocal()) {
    const porMateria = new Map();
    let total = 0, maisAntiga = null;
    const grupos = new Map();
    questoes.forEach((q) => { const k = chaveDoAssunto(q); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(q); });
    let pausadas = 0;
    grupos.forEach((qs) => {
        const vencidas = qs.filter((q) => venceHoje(historico[String(q.id)], hoje));
        if (!vencidas.length) return;
        const hs = qs.map((q) => historico[String(q.id)]).filter(Boolean);
        const pausado = pausaDoAssunto(hs, hoje) > 0;
        if (pausado) pausadas += vencidas.length;
        const antiga = vencidas.map((q) => historico[String(q.id)].revisaoEm).sort()[0];
        if (!maisAntiga || antiga < maisAntiga) maisAntiga = antiga;
        total += vencidas.length;
        const materia = vencidas[0].materia || 'Geral';
        if (!porMateria.has(materia)) porMateria.set(materia, { materia, total: 0, assuntos: [] });
        const m = porMateria.get(materia);
        m.total += vencidas.length;
        m.assuntos.push({ assunto: vencidas[0].assunto || 'Geral', total: vencidas.length, pausado, maisAntiga: antiga });
    });
    const materias = [...porMateria.values()].sort((a, b) => b.total - a.total);
    materias.forEach((m) => m.assuntos.sort((a, b) => b.total - a.total || a.assunto.localeCompare(b.assunto)));
    const dias = maisAntiga ? Math.round((Date.parse(hoje + 'T12:00:00') - Date.parse(maisAntiga + 'T12:00:00')) / 864e5) : 0;
    return { total, pausadas, naFilaHoje: filaAtual.restantes.length, maisAntiga, diasMaisAntiga: dias, materias };
}

// ============================================================
// DISTRIBUIR AS VENCIDAS (30/11/2026, pedido do Nathan)
// ============================================================
// Quando vencem mais questões do que cabem num dia (ex.: 55 para uma meta de 20), a tela Revisões
// espalha o excedente nos próximos dias, errou com certeza primeiro e acertou com certeza por último. A agenda nova fica numa lista
// própria (id -> data) porque o histórico da nuvem recalcula a agenda e apagaria a mudança.
// A data só vale enquanto a questão não for respondida de novo (depois disso a regra normal manda).
export const CHAVE_ADIADAS = 'appEstudos_RevisaoAdiadas';

export function lerAdiadas() {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_ADIADAS) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
}
function gravarAdiadas(v) {
    try {
        if (Object.keys(v).length) localStorage.setItem(CHAVE_ADIADAS, JSON.stringify(v));
        else localStorage.removeItem(CHAVE_ADIADAS);
    } catch (e) { /* sem espaço: vale só até fechar o app */ }
}

// Uma adiada ainda vale se a questão não foi respondida depois do adiamento
const adiadaVale = (h, a) => Boolean(h && a && !h.excluidaRevisao && (h.ultimaData || 0) <= a.em);

/** Reaplica as datas adiadas ao histórico (chamada ao carregar, junto com as exclusões). */
export function aplicarAdiadas(historico) {
    const lista = lerAdiadas();
    const ids = Object.keys(lista);
    if (!ids.length || !historico) return historico;
    let limpar = false;
    ids.forEach((id) => {
        const h = historico[id], a = lista[id];
        if (!adiadaVale(h, a)) { delete lista[id]; limpar = true; return; }
        if (h.revisaoEm && h.revisaoEm < a.para) h.revisaoEm = a.para;
    });
    if (limpar) gravarAdiadas(lista);
    return historico;
}

const idsDaFilaDeHoje = (hoje) => {
    const f = lerFilaDoDia();
    return [...(f && f.dia === hoje ? f.ids : []), ...lerExtra(hoje)];
};

/**
 * Plano de distribuição, sem mexer em nada. Devolve
 * { total, lotes: [{ dia, ids }], ficamHoje, naoCabem }. Hoje conta o que já foi feito hoje.
 */
export function planejarDistribuicao(questoes, historico, hoje = diaLocal(), porDia = TETO_DIARIO) {
    const vencidas = (questoes || []).filter((q) => venceHoje(historico[String(q.id)], hoje));
    vencidas.sort((a, b) => compararPrioridade(historico[String(a.id)], historico[String(b.id)], a.id, b.id));
    const feitas = idsDaFilaDeHoje(hoje).filter((id) => historico[id] && !venceHoje(historico[id], hoje)).length;
    const vagasHoje = Math.max(0, porDia - feitas);
    const lotes = [];
    let i = 0, dia = hoje, vagas = vagasHoje;
    while (i < vencidas.length) {
        const ids = vencidas.slice(i, i + vagas).map((q) => String(q.id));
        lotes.push({ dia, ids });
        i += vagas;
        dia = somarDias(dia, 1);
        vagas = porDia;
    }
    const ficamHoje = lotes.length && lotes[0].dia === hoje ? lotes[0].ids : [];
    return { total: vencidas.length, lotes, ficamHoje, naoCabem: vencidas.length - ficamHoje.length };
}

/** Aplica o plano: o que passa de hoje ganha data nova; a fila de hoje é refeita com o que fica. */
export function aplicarDistribuicao(historico, plano, hoje = diaLocal(), agora = Date.now()) {
    const lista = lerAdiadas();
    const adiados = new Set();
    plano.lotes.forEach((l) => {
        if (l.dia === hoje) return;
        l.ids.forEach((id) => {
            const h = historico[id];
            if (!h) return;
            lista[id] = { de: lista[id] ? lista[id].de : h.revisaoEm, para: l.dia, em: agora };
            h.revisaoEm = l.dia;
            adiados.add(id);
        });
    });
    gravarAdiadas(lista);
    // Fila de hoje: tira as adiadas e põe as que ficam (as já feitas continuam contadas)
    const salva = lerFilaDoDia();
    const base = (salva && salva.dia === hoje ? salva.ids : []).filter((id) => !adiados.has(id));
    const entram = plano.ficamHoje.filter((id) => !base.includes(id) && !lerExtra(hoje).includes(id));
    guardarFilaDoDia({ dia: hoje, ids: [...base, ...entram], venciam: plano.total });
    try {
        const e = lerExtra(hoje).filter((id) => !adiados.has(id));
        localStorage.setItem(CHAVE_FILA_EXTRA, JSON.stringify({ dia: hoje, ids: e }));
    } catch (e) { /* refaz na próxima */ }
    return adiados.size;
}

/** Quantas questões têm data adiada que ainda vale (para mostrar "Desfazer"). */
export function totalAdiadas(historico) {
    const lista = lerAdiadas();
    return Object.keys(lista).filter((id) => adiadaVale(historico[id], lista[id]) && historico[id].revisaoEm === lista[id].para).length;
}

/** Volta as questões adiadas para a data que tinham antes da distribuição. */
export function desfazerDistribuicao(historico) {
    const lista = lerAdiadas();
    let n = 0;
    Object.keys(lista).forEach((id) => {
        const h = historico[id], a = lista[id];
        if (adiadaVale(h, a) && h.revisaoEm === a.para && a.de) { h.revisaoEm = a.de; n++; }
    });
    gravarAdiadas({});
    return n;
}

// Usada na sincronização com a nuvem: a fila gravada no aparelho para hoje (ou null)
export const filaGuardadaHoje = (hoje = diaLocal()) => { const f = lerFilaDoDia(); return f && f.dia === hoje ? f : null; };
export function guardarFilaDoDia(f) {
    try { localStorage.setItem(CHAVE_FILA_DIA, JSON.stringify({ dia: f.dia, ids: f.ids, venciam: f.venciam || 0 })); } catch (e) { /* refaz na próxima */ }
}

export const filaDeHoje = () => filaAtual;
export const naFila = (id) => filaAtual.ids.has(String(id));
