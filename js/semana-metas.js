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
// v289: como vai ser a semana (pergunta na proposta). onde: muda horas e aparelho; foco: acrescenta metas e pesa o "Agora".
export const ONDE = {
    casa: { rotulo: 'Em casa', detalhe: 'computador e celular' },
    celular: { rotulo: 'Só no celular', detalhe: 'sem Laboratório; cartões, questões e missões de bolso' },
    navio: { rotulo: 'No navio', detalhe: '1 h por dia, offline' },
};
export const FOCO = {
    equilibrado: { rotulo: 'Equilibrado', detalhe: 'pelo peso da prova' },
    lab: { rotulo: 'Laboratório', detalhe: 'aprender fazendo (computador)' },
    cartoes: { rotulo: 'Cartões do Aprender', detalhe: 'memória dos conceitos' },
    questoes: { rotulo: 'Questões', detalhe: 'mais treino de prova' },
};
export const AREAS_LAB = {
    bd: { nome: 'Banco de Dados', materia: 'Banco de Dados & Dados' },
    es: { nome: 'Engenharia de Software', materia: 'Engenharia de Software & Agilidade' },
    redes: { nome: 'Redes', materia: 'Redes & Segurança da Informação' },
    so: { nome: 'Sistemas Operacionais', materia: 'Sistemas Operacionais & Hardware' },
    pt: { nome: 'Português', materia: 'Português' },   // v295
    rlm: { nome: 'Raciocínio Lógico', materia: 'Raciocínio Lógico & Matemática' },   // v296
};
export const HORAS_NAVIO = 1;
export const CARTOES_POR_DIA = 15;      // o limite dos "Cartões de hoje"
/** Contexto válido (Laboratório não combina com "só no celular"). */
export function normalizarContexto(c) {
    const onde = c && ONDE[c.onde] ? c.onde : 'casa';
    let foco = c && FOCO[c.foco] ? c.foco : 'equilibrado';
    if (foco === 'lab' && onde === 'celular') foco = 'equilibrado';
    const area = c && AREAS_LAB[c.area] ? c.area : null;
    return { onde, foco, area };
}
/** Área do Laboratório sugerida: item de prova voltando, depois matéria atrasada, depois o peso da prova (BD, ES, Redes, SO). */
export function areaLabSugerida(voltando = {}, atrasadas = []) {
    const v = Object.entries(voltando || {}).filter(([a, n]) => AREAS_LAB[a] && n > 0).sort((a, b) => b[1] - a[1])[0];
    if (v) return v[0];
    const porMat = Object.fromEntries(Object.entries(AREAS_LAB).map(([a, x]) => [x.materia, a]));
    const atr = (atrasadas || []).map((x) => x.materia).find((m) => porMat[m]);
    return atr ? porMat[atr] : 'bd';
}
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
 *   errosAbertos(m, a|null) -> n, errosPorAssunto: [{ materia, assunto, n }], respostasPorDia: [n...] (últimos 14 dias), ultimoSimulado: pct|null,
 *   v289: contexto { onde, foco, area }, horasPerfil, labVoltando { area: n }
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
    const por = (x) => {
        if (reforcar.length >= MAX_REFORCAR || matRef.has(x.materia)) return;
        matRef.add(x.materia);
        // v290: matéria inteira (queda, atrasada) diz QUAIS assuntos treinar dentro dela
        const foco = x.assunto ? undefined : focoDaMateria(x.materia, { fracos: x.fracos, regra3: e.regra3, errosPorAssunto: e.errosPorAssunto, assuntos: e.assuntos, ordem: e.ordem, estudado, usados });
        const { fracos, ...resto } = x;
        reforcar.push({ ...resto, erros: erros(x.materia, x.assunto || null), ...(foco ? { foco } : {}) });
    };
    (e.quedas || []).slice().sort((a, b) => b.queda - a.queda).forEach((q) => por({ materia: q.materia, assunto: null, motivo: 'queda', texto: `caiu ${q.queda} pontos no último simulado`, fracos: q.assuntos }));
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
    const sab = plano.find((d) => d.tipo === 'simulado');
    const simulado = sab ? { dia: sab.dia, alvo: e.ultimoSimulado == null ? 60 : Math.min(85, Math.max(50, Math.round(e.ultimoSimulado) + 5)) } : null;
    const base = { media: Math.round(media * 10) / 10, dias: diasRestantes, horasPerfil: Number(e.horasPerfil) || 2, area: areaLabSugerida(e.labVoltando, e.atrasadas) };

    return aplicarContexto({ semana, inicio: hoje, fim, confirmada: false, novos, reforcar, simulado, base }, e.contexto);
}

/**
 * v289: aplica "como vai ser a semana" (onde + prioridade): horas do dia, metas de questões e metas da prioridade.
 * Mantém os assuntos novos e o reforço (trocas dele continuam valendo).
 */
export function aplicarContexto(s, contexto) {
    const c = normalizarContexto({ area: s.base && s.base.area, ...(contexto || s.contexto || {}) });
    if (!c.area) c.area = (s.base && s.base.area) || 'bd';
    const b = s.base || { media: 0, dias: 1, horasPerfil: 2 };
    const horasDia = c.onde === 'navio' ? HORAS_NAVIO : b.horasPerfil;
    const fator = Math.min(1, horasDia / (b.horasPerfil || 2));
    let novas = s.novos.length * NOVAS_POR_ASSUNTO;
    let meta = arred5(b.media * b.dias * fator);
    if (c.foco === 'questoes') { meta = arred5(meta * 1.3); novas += 10; }
    meta = Math.max(MIN_QUESTOES, novas + 10, meta);
    const extras = [];
    if (c.foco === 'lab') extras.push({ tipo: 'lab', area: c.area, meta: Math.max(2, Math.round(b.dias * 0.5 * fator)) });
    if (c.foco === 'cartoes') extras.push({ tipo: 'cartoes', meta: Math.max(15, arred5(b.dias * CARTOES_POR_DIA * fator)) });
    if (c.onde === 'celular') extras.push({ tipo: 'bolso', meta: Math.max(3, b.dias) });
    return { ...s, contexto: c, horasDia, questoes: { meta, novas }, extras };
}

/**
 * v290: dentro de uma matéria, quais assuntos treinar (até 3), na ordem: os que mais erraram no último simulado,
 * os que a Regra 3 manda voltar à teoria/repetir, os com erros abertos no Caderno; sem nada disso, o próximo
 * assunto da ordem didática que ele ainda não estudou (fora os já escolhidos como novos da semana).
 * Devolve [{ assunto, porque }].
 */
export function focoDaMateria(materia, d = {}) {
    const r = [], vistos = new Set();
    const add = (assunto, porque) => { if (!assunto || vistos.has(assunto) || r.length >= 3) return; vistos.add(assunto); r.push({ assunto, porque }); };
    (d.fracos || []).forEach((x) => add(x.assunto, `acertou ${x.a} de ${x.t} no simulado`));
    (d.regra3 || []).filter((x) => x.materia === materia && R3_REFORCAR[x.estado]).forEach((x) => add(x.assunto, `Regra 3: ${R3_REFORCAR[x.estado]}`));
    (d.errosPorAssunto || []).filter((x) => x.materia === materia && x.n > 0).sort((a, b) => b.n - a.n)
        .forEach((x) => add(x.assunto, `${x.n} ${x.n === 1 ? 'erro aberto' : 'erros abertos'} no Caderno`));
    if (!r.length) {
        const ordem = (d.ordem && d.ordem[materia]) || [];
        const pos = (a) => { const i = ordem.indexOf(a.assunto); return i < 0 ? 999 : i; };
        const est = typeof d.estudado === 'function' ? d.estudado : () => false;
        const prox = (d.assuntos || []).filter((a) => a.materia === materia && (a.nCartoes > 0 || a.nQuestoes > 0) && !(d.usados && d.usados.has(`${a.materia}|${a.assunto}`)))
            .map((a, i) => ({ a, i })).sort((x, y) => pos(x.a) - pos(y.a) || x.i - y.i).map((x) => x.a).find((a) => !est(a.materia, a.assunto));
        if (prox) { add(prox.assunto, 'próximo assunto que você ainda não estudou'); r[r.length - 1].estudar = true; }
    }
    return r;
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
 *   quedaResolvida(m) -> bool, v289: missoes(de, ate) -> { lab, bolso, porArea }, cartoes(de, ate) -> nº de respostas de cartão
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

    // v289: metas da prioridade (Laboratório, cartões, missões de bolso)
    const mis = a.missoes ? a.missoes(s.inicio, s.fim) : { lab: 0, bolso: 0, porArea: {} };
    const extras = (s.extras || []).map((x) => {
        let feitas = 0;
        if (x.tipo === 'lab') feitas = x.area ? (mis.porArea[x.area] || 0) : mis.lab;
        else if (x.tipo === 'bolso') feitas = mis.bolso || 0;
        else if (x.tipo === 'cartoes') feitas = a.cartoes ? a.cartoes(s.inicio, s.fim) : 0;
        return { ...x, feitas, feito: feitas >= x.meta };
    });

    const total = s.novos.length + s.reforcar.length + 1 + (s.simulado ? 1 : 0) + extras.length;
    const metaQ = feitas >= s.questoes.meta && novas >= s.questoes.novas;
    const cumpridas = novos.filter((x) => x.feito).length + reforcar.filter((x) => x.feito).length + (metaQ ? 1 : 0) + (s.simulado && sim >= s.simulado.alvo ? 1 : 0) + extras.filter((x) => x.feito).length;
    // ritmo: fração dos dias da semana que já passaram (hoje conta pela metade)
    const nDias = Math.round((new Date(`${s.fim}T12:00:00`) - new Date(`${s.inicio}T12:00:00`)) / 864e5) + 1;
    const passados = Math.max(0, Math.round((new Date(`${hoje}T12:00:00`) - new Date(`${s.inicio}T12:00:00`)) / 864e5)) + 0.5;
    const esperado = Math.min(1, passados / nDias);
    return {
        novos, reforcar, extras,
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
    return { ...s, novos };
}
/** O que o "Agora" do dia segue da semana confirmada: aparelho, horas e prioridade. */
export function ajusteDoDia(s) {
    if (!s || !s.confirmada || !s.contexto) return null;
    return { celular: s.contexto.onde === 'celular', horas: s.horasDia || null, foco: s.contexto.foco, area: s.contexto.area, onde: s.contexto.onde };
}
/** Tira um item do reforçar. */
export function tirarReforco(s, i) { return { ...s, reforcar: s.reforcar.filter((_, k) => k !== i) }; }
/** O assunto novo marcado para o dia (ou null). */
export function novoDoDia(s, dia) { return (s && s.confirmada && s.novos.find((x) => x.dia === dia)) || null; }
