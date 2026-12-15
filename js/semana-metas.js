// ============================================================
// js/semana-metas.js - Metas da semana no Bloco do dia (v288, 15/12/2026)
// ============================================================
// Pedido do Nathan (15/12): "começar a semana sabendo que essa semana eu vou ver tal assunto novo, fortalecer
// tais matérias ... e no final da semana você será capaz de compreender tais coisas".
// Decisões dele (15/12, 11h): o app PROPÕE e ele ajusta; confirmada, a semana fica FIXA até domingo e só marca o
// andamento; 3 grupos: assuntos novos (com o que vai saber), reforçar (cada um traz os erros dele no Caderno),
// questões + simulado. Começa na semana em curso (semana curta, de hoje até domingo).
//
// Regras (puras; o Bloco do dia junta os dados):
//   Assuntos novos: um por dia de ASSUNTO NOVO que ainda vem na semana (o modelo: seg, qua, sex). Para cada dia, a
//     próxima matéria da vez (atrasadas pela prova primeiro, depois pelo peso da prova, uma matéria por assunto) e
//     nela o primeiro assunto da ordem didática que ele ainda não estudou (sem "Aprendi", sem cartão lido, sem sessão).
//   Reforçar (até 3, matérias diferentes): matéria que caiu no último simulado → assunto que a Regra 3 manda voltar à
//     teoria, levar à Sala ou repetir → assunto com 3+ erros abertos no Caderno → matéria atrasada pela prova.
//     Cada um com os erros em aberto do Caderno (feito = Caderno do item zerado + a meta do motivo).
//   Questões: a média de respostas por dia nas últimas 2 semanas × dias que faltam (mínimo 20, de 5 em 5);
//     novas: 10 por assunto novo. Simulado: se o sábado de simulado ainda vem, alvo = último + 5 (50 a 85), ou 60.
// Guardado em focopro_semana_metas = { 'AAAA-MM-DD' (segunda): semana } (as 8 últimas); vai para a nuvem (chave 'metas').
import { diaLocal, somarDias } from './util.js';

export const CHAVE_METAS = 'focopro_semana_metas';
export const MAX_SEMANAS = 8;
export const MAX_REFORCAR = 3;
export const NOVAS_POR_ASSUNTO = 10;
export const MIN_QUESTOES = 20;
export const META_SESSAO = 75;          // igual ao "avança" da Regra 3
export const TREINO_ATRASADA = 15;      // respostas da matéria atrasada na semana
export const MIN_ERROS_REFORCO = 3;     // assunto com 3+ erros em aberto no Caderno entra no reforço
const R3_REFORCAR = { teoria: 'voltar à teoria', debate: 'levar à Sala de Aula', repete: 'repetir com questões novas' };

const chave = (m, a) => `${m}|${a}`;
const arred5 = (n) => Math.max(0, Math.round(n / 5) * 5);

/** A segunda-feira da semana do dia (AAAA-MM-DD). */
export function segundaDa(dia) {
    const d = new Date(`${dia}T12:00:00`);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return diaLocal(d);
}

export function lerMetas() {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_METAS) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
}
function gravarMetas(v) {
    const ks = Object.keys(v).filter((k) => v[k]).sort();
    ks.slice(0, Math.max(0, ks.length - MAX_SEMANAS)).forEach((k) => { delete v[k]; });
    try { localStorage.setItem(CHAVE_METAS, JSON.stringify(v)); } catch (e) { /* segue na memória */ }
}
/** A semana guardada que contém o dia (ou null). */
export function semanaDe(dia, v = lerMetas()) { const s = v[segundaDa(dia)]; return s && s.semana ? s : null; }
export function guardarSemana(s, agora = Date.now()) {
    const v = lerMetas();
    v[s.semana] = { ...s, em: agora };
    gravarMetas(v);
    return v[s.semana];
}
/** Semanas anteriores (a mais recente primeiro). */
export function semanasAnteriores(dia, v = lerMetas()) {
    const atual = segundaDa(dia);
    return Object.keys(v).filter((k) => k < atual && v[k] && v[k].confirmada).sort().reverse().map((k) => v[k]);
}

/**
 * A proposta da semana. e = {
 *   hoje, plano: [{ dia, tipo }] (diasDoPlano), assuntos: [{ materia, assunto, nQuestoes, nCartoes }],
 *   ordem: { materia: [assuntos na ordem didática] }, pesos: { materia: peso }, atrasadas: [{ materia, razao }],
 *   estudado(m, a) -> bool, regra3: [{ materia, assunto, estado }], quedas: [{ materia, queda }],
 *   errosAbertos(m, a|null) -> n, errosPorAssunto: [{ materia, assunto, n }], respostasPorDia: [n...] (últimos 14 dias), ultimoSimulado: pct|null
 * }
 */
export function proporSemana(e) {
    const hoje = e.hoje || diaLocal();
    const semana = segundaDa(hoje), fim = somarDias(semana, 6);
    const plano = (e.plano || []).filter((d) => d.dia >= hoje && d.dia <= fim);
    const atrasadas = (e.atrasadas || []).map((x) => x.materia);
    const pesos = e.pesos || {};
    const estudado = typeof e.estudado === 'function' ? e.estudado : () => false;
    const erros = typeof e.errosAbertos === 'function' ? e.errosAbertos : () => 0;

    // matérias na ordem da vez: atrasadas (na ordem de prioridade), depois pelo peso da prova
    const materias = [...new Set((e.assuntos || []).map((a) => a.materia))];
    const posAtr = new Map(atrasadas.map((m, i) => [m, i]));
    materias.sort((a, b) => (posAtr.has(a) ? posAtr.get(a) : 99) - (posAtr.has(b) ? posAtr.get(b) : 99) || (pesos[b] || 0) - (pesos[a] || 0) || a.localeCompare(b));
    const proximoDa = (materia, usados) => {
        const daMateria = (e.assuntos || []).filter((a) => a.materia === materia && (a.nCartoes > 0 || a.nQuestoes > 0));
        const ordem = (e.ordem && e.ordem[materia]) || [];
        const pos = (a) => { const i = ordem.indexOf(a.assunto); return i < 0 ? 999 : i; };
        return daMateria.map((a, i) => ({ a, i })).sort((x, y) => pos(x.a) - pos(y.a) || x.i - y.i).map((x) => x.a)
            .find((a) => !usados.has(chave(a.materia, a.assunto)) && !estudado(a.materia, a.assunto)) || null;
    };

    // assuntos novos: um por dia de assunto novo, uma matéria por vez
    const diasNovos = plano.filter((d) => d.tipo === 'novo').map((d) => d.dia);
    const novos = [], usados = new Set(), matUsadas = new Set();
    diasNovos.forEach((dia) => {
        let a = null;
        for (const m of materias) { if (matUsadas.has(m)) continue; a = proximoDa(m, usados); if (a) break; }
        if (!a) for (const m of materias) { a = proximoDa(m, usados); if (a) break; }   // todas usadas: repete matéria
        if (!a) return;
        usados.add(chave(a.materia, a.assunto)); matUsadas.add(a.materia);
        novos.push({ materia: a.materia, assunto: a.assunto, dia });
    });

    // reforçar: queda do simulado → Regra 3 → atrasada; matérias diferentes
    const reforcar = [], matRef = new Set();
    const por = (x) => { if (reforcar.length >= MAX_REFORCAR || matRef.has(x.materia)) return; matRef.add(x.materia); reforcar.push({ ...x, erros: erros(x.materia, x.assunto || null) }); };
    (e.quedas || []).slice().sort((a, b) => b.queda - a.queda).forEach((q) => por({ materia: q.materia, assunto: null, motivo: 'queda', texto: `caiu ${q.queda} pontos no último simulado` }));
    (e.regra3 || []).filter((x) => R3_REFORCAR[x.estado])
        .sort((a, b) => (posAtr.has(a.materia) ? posAtr.get(a.materia) : 99) - (posAtr.has(b.materia) ? posAtr.get(b.materia) : 99))
        .forEach((x) => por({ materia: x.materia, assunto: x.assunto, motivo: x.estado, texto: `a Regra 3 manda ${R3_REFORCAR[x.estado]}` }));
    // o Caderno entra pelo reforço (decisão dele): assunto com 3+ erros em aberto
    (e.errosPorAssunto || []).filter((x) => x.n >= MIN_ERROS_REFORCO).sort((a, b) => b.n - a.n)
        .forEach((x) => por({ materia: x.materia, assunto: x.assunto, motivo: 'caderno', texto: 'erros acumulados no Caderno' }));
    (e.atrasadas || []).forEach((x) => por({ materia: x.materia, assunto: null, motivo: 'atrasada', texto: 'atrasada pelo peso da prova' }));

    // questões e simulado
    const resp = e.respostasPorDia || [];   // os 14 dias, com os dias sem estudo (média honesta)
    const media = resp.length ? resp.reduce((t, n) => t + (Number(n) || 0), 0) / resp.length : 0;
    const diasRestantes = plano.length || 1;
    const novas = novos.length * NOVAS_POR_ASSUNTO;
    const questoes = { meta: Math.max(MIN_QUESTOES, novas + 10, arred5(media * diasRestantes)), novas };
    const sab = plano.find((d) => d.tipo === 'simulado');
    const simulado = sab ? { dia: sab.dia, alvo: e.ultimoSimulado == null ? 60 : Math.min(85, Math.max(50, Math.round(e.ultimoSimulado) + 5)) } : null;

    return { semana, inicio: hoje, fim, confirmada: false, novos, reforcar, questoes, simulado };
}

/**
 * O que ele vai saber no fim da semana, por assunto novo (puro).
 * c: conteúdo do assunto (carregarConteudoAssuntos: minuto/resumo/naoConfundir); cartoes: [{ conceito }].
 */
export function oQueVaiSaber(c, cartoes = []) {
    const frase = (t) => String(t || '').replace(/\s(Exemplo:|Ex\.:).*$/s, '').split(/(?<=[.!?])\s/)[0].trim();
    const linhas = [];
    const central = frase((c && (c.minuto || c.resumo)) || '');
    if (central) linhas.push(`Explicar: ${central}`);
    const par = c && Array.isArray(c.naoConfundir) && c.naoConfundir.length >= 2 ? c.naoConfundir : null;
    if (par) linhas.push(`Não confundir ${par[0].conceito} com ${par[1].conceito}.`);
    const conceitos = [...new Set((cartoes || []).map((x) => x && x.conceito).filter(Boolean))];
    if (!linhas.length && conceitos.length) linhas.push(`Explicar ${conceitos.slice(0, 3).join(', ')}${conceitos.length > 3 ? ` e mais ${conceitos.length - 3} ${conceitos.length - 3 === 1 ? 'conceito' : 'conceitos'}` : ''}.`);
    linhas.push(`Acertar ${META_SESSAO}% das questões novas do assunto.`);
    return linhas;
}

/**
 * Andamento da semana confirmada (puro). a = {
 *   hoje, quandoEstudou(m, a) -> { ms, dia }, errosAbertos(m, a|null), estadoR3(m, a) -> estado|undefined,
 *   dias: mapa dia -> { n, iN, m: { materia: [n, ok] }, ia: { 'm|a': [teste, certas] } }, simulados: [{ em, total, acertos }],
 *   quedaResolvida(m) -> bool
 * }
 */
export function andamento(s, a) {
    const hoje = a.hoje || diaLocal();
    const inicioMs = new Date(`${s.inicio}T00:00:00`).getTime();
    const dias = Object.entries(a.dias || {}).filter(([d]) => d >= s.inicio && d <= s.fim && d <= hoje).map(([, x]) => x || {});
    const soma = (f) => dias.reduce((t, x) => t + (Number(f(x)) || 0), 0);

    const novos = s.novos.map((x) => {
        const q = (a.quandoEstudou && a.quandoEstudou(x.materia, x.assunto)) || {};
        const feito = Boolean((q.ms && q.ms >= inicioMs) || (q.dia && q.dia >= s.inicio));
        return { ...x, feito, atrasado: !feito && x.dia < hoje };
    });

    const reforcar = s.reforcar.map((x) => {
        const agora = a.errosAbertos ? a.errosAbertos(x.materia, x.assunto || null) : 0;
        const fechados = Math.max(0, (x.erros || 0) - agora);
        let sessao = 0;   // melhor % de uma sessão do assunto na semana (3+ respostas de teste)
        if (x.assunto) dias.forEach((d) => { const v = d.ia && d.ia[chave(x.materia, x.assunto)]; if (v && v[0] >= 3) sessao = Math.max(sessao, Math.round((v[1] * 100) / v[0])); });
        const respMat = soma((d) => (d.m && d.m[x.materia] ? d.m[x.materia][0] : 0));
        let ok;
        if (x.motivo === 'caderno') ok = true;   // feito = Caderno do assunto zerado (abaixo)
        else if (x.motivo === 'queda') ok = a.quedaResolvida ? a.quedaResolvida(x.materia) : respMat >= TREINO_ATRASADA;
        else if (x.motivo === 'atrasada') ok = respMat >= TREINO_ATRASADA;
        else { const est = a.estadoR3 ? a.estadoR3(x.materia, x.assunto) : undefined; ok = sessao >= META_SESSAO || (est && !R3_REFORCAR[est]); }
        const feito = Boolean(ok) && agora === 0;
        return { ...x, errosAgora: agora, fechados, sessao, respMat, ok: Boolean(ok), feito };
    });

    const feitas = soma((d) => d.n), novas = soma((d) => d.iN);
    const sim = s.simulado ? (a.simulados || []).filter((x) => x && x.em && x.total && diaLocal(new Date(x.em)) >= s.inicio && diaLocal(new Date(x.em)) <= s.fim)
        .map((x) => Math.round((x.acertos * 100) / x.total)).reduce((m, p) => Math.max(m, p), -1) : -1;

    const total = s.novos.length + s.reforcar.length + 1 + (s.simulado ? 1 : 0);
    const metaQ = feitas >= s.questoes.meta && novas >= s.questoes.novas;
    const cumpridas = novos.filter((x) => x.feito).length + reforcar.filter((x) => x.feito).length + (metaQ ? 1 : 0) + (s.simulado && sim >= s.simulado.alvo ? 1 : 0);
    // ritmo: fração dos dias da semana que já passaram (hoje conta pela metade)
    const nDias = Math.round((new Date(`${s.fim}T12:00:00`) - new Date(`${s.inicio}T12:00:00`)) / 864e5) + 1;
    const passados = Math.max(0, Math.round((new Date(`${hoje}T12:00:00`) - new Date(`${s.inicio}T12:00:00`)) / 864e5)) + 0.5;
    const esperado = Math.min(1, passados / nDias);
    return {
        novos, reforcar,
        questoes: { feitas, novas, meta: s.questoes.meta, metaNovas: s.questoes.novas, ok: metaQ, ritmo: Math.round(s.questoes.meta * esperado) },
        simulado: s.simulado ? { ...s.simulado, feito: sim >= 0, pct: sim >= 0 ? sim : null, ok: sim >= s.simulado.alvo } : null,
        cumpridas, total, terminou: hoje > s.fim,
    };
}

/** Troca o assunto novo de um dia (antes ou depois de confirmar). */
export function trocarNovo(s, i, materia, assunto) {
    const novos = s.novos.slice();
    if (!novos[i]) return s;
    novos[i] = { ...novos[i], materia, assunto };
    return { ...s, novos, questoes: { ...s.questoes, novas: novos.length * NOVAS_POR_ASSUNTO } };
}
/** Tira um item do reforçar. */
export function tirarReforco(s, i) { return { ...s, reforcar: s.reforcar.filter((_, k) => k !== i) }; }
/** O assunto novo marcado para o dia (ou null). */
export function novoDoDia(s, dia) { return (s && s.confirmada && s.novos.find((x) => x.dia === dia)) || null; }
