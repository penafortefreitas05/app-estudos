// ============================================================
// js/relatorios.js - Contas dos Relatórios (IA analista, fatia 2, 12/2026)
// ============================================================
// Só calcula: nada de tela, nada de rede. "O código calcula, a IA escreve" (decisão de 11/12):
// a fatia 3 vai mandar à IA exatamente o resumo que sai daqui.
//
// Fontes:
//   - nuvem (historico_respostas): todas as respostas, de todos os aparelhos, desde 29/10;
//     resumidas por dia e guardadas no aparelho (focopro_relatorio_dias), para abrir offline;
//   - retrato diário (js/retrato.js): atributos do candidato, tipo do dia, missões; e as respostas
//     deste aparelho nos dias que a nuvem ainda não trouxe (offline no navio).
import { lerLocal, gravarLocal, diaLocal, somarDias } from './util.js';
import { tipoDaResposta, medidasDoPeriodo, ineditasPorMateria, provaDoPeriodo, provasOrdenadas } from './medidas.js';

export const CHAVE_DIAS = 'focopro_relatorio_dias';
// v2 (v277): conta inéditas e retenção (as medidas do Protocolo); o cache antigo é refeito da nuvem
// v3 (v279): por assunto e dia (ia), para a Regra 3 (js/progressao.js)
const VERSAO = 3;
export const MIN_COMPARAR = 20;          // respostas no período para comparar com o anterior
export const MIN_MATERIA = 8;            // respostas numa matéria para entrar em forte/fraca e comparar
const pct = (a, b) => (b > 0 ? Math.round((a * 100) / b) : null);

export function diaVazio() { return { n: 0, ok: 0, cOk: 0, cErr: 0, dOk: 0, dErr: 0, iN: 0, iOk: 0, rN: 0, rOk: 0, m: {}, im: {}, ia: {} }; }
const CAMPOS = ['n', 'ok', 'cOk', 'cErr', 'dOk', 'dErr', 'iN', 'iOk', 'rN', 'rOk'];

// Meia-noite local de um dia "AAAA-MM-DD", em ms
function inicioDoDia(dia) { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d, 0, 0, 0, 0).getTime(); }

// ---------- cache da nuvem ----------
export function lerCache(userId) {
    const c = lerLocal(CHAVE_DIAS, null);
    // v1 (até a v276) ainda serve para os totais por dia (equilíbrio, sugestão do Simulado) enquanto não
    // há internet; a próxima leitura da nuvem refaz tudo (precisaRefazer) e aí entram as medidas.
    if (!c || ![1, 2, VERSAO].includes(c.v) || (userId && c.userId !== userId) || typeof c.dias !== 'object') return null;
    return c;
}

/** Cache de versão antiga: a próxima busca na nuvem lê tudo de novo, do zero. */
export function precisaRefazer(c) { return !c || c.v !== VERSAO; }

/**
 * Junta linhas da nuvem ({questao_id, materia, acertou, confianca, created_at}) ao cache.
 * As linhas vêm de "desdeDia" em diante: esses dias são refeitos do zero (sem contar duas vezes).
 * v2: o cache guarda, por questão, quando ela foi respondida (q: id -> [ms...], só o necessário),
 * para saber se cada resposta é inédita (primeira vez) ou de retenção (voltou depois de 7+ dias).
 */
// assuntoDe(id) -> { materia, assunto } do banco (v3): sem ele, a resposta não entra na Regra 3.
export function juntarLinhas(cache, linhas, desdeDia, materiaDe, userId, agora = Date.now(), assuntoDe = null) {
    const dias = { ...((cache && cache.dias) || {}) };
    const q = {};
    const corte = desdeDia ? inicioDoDia(desdeDia) : Infinity;
    Object.entries((cache && cache.q) || {}).forEach(([id, ts]) => {
        // o que é de "desdeDia" em diante vai ser contado de novo agora
        const antes = (Array.isArray(ts) ? ts : []).filter((t) => t < corte);
        if (antes.length) q[id] = antes;
    });
    if (desdeDia) Object.keys(dias).forEach((d) => { if (d >= desdeDia) delete dias[d]; });
    let cursor = cache && cache.cursor ? cache.cursor : null;
    const ordem = (linhas || []).filter((l) => l && l.created_at)
        .map((l) => ({ l, t: new Date(l.created_at).getTime() }))
        .filter((x) => Number.isFinite(x.t))
        .sort((a, b) => a.t - b.t);
    ordem.forEach(({ l, t }) => {
        const d = diaLocal(t);
        const x = dias[d] || (dias[d] = diaVazio());
        if (!x.im) x.im = {};
        if (!x.ia) x.ia = {};
        const ok = Boolean(l.acertou), certeza = l.confianca === 'certeza';
        x.n++; if (ok) x.ok++;
        x[certeza ? (ok ? 'cOk' : 'cErr') : (ok ? 'dOk' : 'dErr')]++;
        // a matéria vem gravada na própria resposta (confere com o banco de questões: 1.302 de 1.302 em 12/12)
        const m = String((l.materia && l.materia !== 'Geral' ? l.materia : '') || (materiaDe && materiaDe(l.questao_id)) || 'Sem matéria');
        const pm = x.m[m] || (x.m[m] = [0, 0]);
        pm[0]++; if (ok) pm[1]++;
        const id = String(l.questao_id || '');
        if (id) {
            const ts = q[id] || (q[id] = []);
            const tipo = tipoDaResposta(ts.length ? ts[ts.length - 1] : null, t);
            if (tipo === 'inedita') {
                x.iN = (x.iN || 0) + 1; if (ok) x.iOk = (x.iOk || 0) + 1;
                const pi = x.im[m] || (x.im[m] = [0, 0]);
                pi[0]++; if (ok) pi[1]++;
            } else if (tipo === 'retencao') {
                x.rN = (x.rN || 0) + 1; if (ok) x.rOk = (x.rOk || 0) + 1;
            }
            ts.push(t);
            // Regra 3: por assunto, as respostas "de teste" (inédita ou retenção), certas, erros com certeza, inéditas
            const qa = assuntoDe && assuntoDe(id);
            if (qa && qa.assunto) {
                const ka = `${qa.materia || m}|${qa.assunto}`;
                const a = x.ia[ka] || (x.ia[ka] = [0, 0, 0, 0]);
                if (tipo) { a[0]++; if (ok) a[1]++; }
                if (certeza && !ok) a[2]++;
                if (tipo === 'inedita') a[3]++;
            }
        }
        if (!cursor || l.created_at > cursor) cursor = l.created_at;
    });
    // Poda: a próxima busca refaz a partir do dia do cursor. Basta guardar, por questão, as respostas
    // desse dia em diante e a última antes dele.
    const corteNovo = cursor ? inicioDoDia(diaLocal(cursor)) : Infinity;
    Object.keys(q).forEach((id) => {
        const ts = q[id];
        let k = ts.findIndex((t) => t >= corteNovo);
        if (k < 0) k = ts.length;
        q[id] = ts.slice(Math.max(0, k - 1));
    });
    return { v: VERSAO, userId: userId || (cache && cache.userId) || null, cursor, atualizadoEm: agora, dias, q };
}

export function gravarCache(c) { return gravarLocal(CHAVE_DIAS, c); }

/** De que dia em diante pedir à nuvem: o dia do último registro (refeito inteiro) ou tudo. */
export function desdeQuando(cache) { return cache && cache.v === VERSAO && cache.cursor ? diaLocal(cache.cursor) : null; }

// ---------- dias, juntando nuvem e aparelho ----------
function doRetrato(r) {
    const s = r.resp || {};
    const m = {}, im = {};
    Object.entries(r.porMateria || {}).forEach(([k, v]) => {
        m[k] = [Number(v.n) || 0, Number(v.ok) || 0];
        if (v.iN > 0) im[k] = [Number(v.iN) || 0, Number(v.iOk) || 0];
    });
    return {
        n: s.n || 0, ok: s.ok || 0, cOk: s.certezaOk || 0, cErr: s.certezaErro || 0, dOk: s.duvidaOk || 0, dErr: s.duvidaErro || 0,
        iN: s.iN || 0, iOk: s.iOk || 0, rN: s.rN || 0, rOk: s.rOk || 0, m, im,
        semMedidas: s.iN == null,   // retrato de antes da v277: não sabe inéditas nem retenção
        ia: r.porAssunto && typeof r.porAssunto === 'object' ? r.porAssunto : null,   // v279; null = retrato antigo
    };
}

/**
 * Mapa dia -> números. Nos dias a partir do último da nuvem, se o aparelho tem mais respostas
 * que a nuvem (offline), valem as do aparelho, marcadas fonte 'aparelho'.
 */
export function montarDias(cache, retratos) {
    const dias = {};
    Object.entries((cache && cache.dias) || {}).forEach(([d, x]) => { dias[d] = { ...x, fonte: 'nuvem' }; });
    const limite = desdeQuando(cache);
    Object.values(retratos || {}).forEach((r) => {
        if (!r || !r.dia || !r.resp || !(r.resp.n > 0)) return;
        if (limite && r.dia < limite) return;
        const atual = dias[r.dia];
        if (atual && !(r.resp.n > atual.n)) return;
        const x = doRetrato(r);
        // retrato antigo (sem medidas): fica com as medidas que a nuvem já tinha desse dia
        if (x.semMedidas && atual) ['iN', 'iOk', 'rN', 'rOk', 'im'].forEach((k) => { x[k] = atual[k]; });
        if (!x.ia) x.ia = (atual && atual.ia) || {};
        delete x.semMedidas;
        dias[r.dia] = { ...x, fonte: 'aparelho' };
    });
    return dias;
}

// ---------- períodos ----------
function dataDe(dia) { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d, 12); }

/** { de, ate, rotulo } do período que contém "dia". Semana: segunda a domingo. */
export function periodo(tipo, dia) {
    if (tipo === 'semana') {
        const dt = dataDe(dia);
        const de = somarDias(dia, -((dt.getDay() + 6) % 7));
        return { tipo, de, ate: somarDias(de, 6) };
    }
    if (tipo === 'mes') {
        const [a, m] = dia.split('-').map(Number);
        const de = `${a}-${String(m).padStart(2, '0')}-01`;
        const ate = diaLocal(new Date(a, m, 0, 12));
        return { tipo, de, ate };
    }
    return { tipo: 'dia', de: dia, ate: dia };
}

/** Período anterior do mesmo tipo. No dia, o "anterior" são os 7 dias antes (média por dia estudado). */
export function anterior(p) {
    if (p.tipo === 'semana') return periodo('semana', somarDias(p.de, -7));
    if (p.tipo === 'mes') return periodo('mes', somarDias(p.de, -1));
    return { tipo: 'janela', de: somarDias(p.de, -7), ate: somarDias(p.de, -1) };
}

export function andar(p, passo) {
    if (p.tipo === 'semana') return periodo('semana', somarDias(p.de, 7 * passo));
    if (p.tipo === 'mes') return periodo('mes', passo > 0 ? somarDias(p.ate, 1) : somarDias(p.de, -1));
    return periodo('dia', somarDias(p.de, passo));
}

export function listaDias(de, ate) {
    const out = [];
    for (let d = de; d <= ate && out.length < 40; d = somarDias(d, 1)) out.push(d);
    return out;
}

/** Números de um período. hoje limita os "dias possíveis" (não conta dia que ainda não chegou). */
export function resumir(dias, de, ate, hoje) {
    const t = { de, ate, n: 0, ok: 0, cOk: 0, cErr: 0, dOk: 0, dErr: 0, iN: 0, iOk: 0, rN: 0, rOk: 0, diasEstudados: 0, diasPossiveis: 0, soAparelho: false, porDia: [], m: {}, im: {} };
    listaDias(de, ate).forEach((d) => {
        if (!hoje || d <= hoje) t.diasPossiveis++;
        const x = dias[d];
        t.porDia.push({ dia: d, n: x ? x.n : 0, ok: x ? x.ok : 0 });
        if (!x || !x.n) return;
        t.diasEstudados++;
        if (x.fonte === 'aparelho') t.soAparelho = true;
        CAMPOS.forEach((k) => { t[k] += x[k] || 0; });
        ['m', 'im'].forEach((qual) => Object.entries(x[qual] || {}).forEach(([mat, [n, ok]]) => {
            const pm = t[qual][mat] || (t[qual][mat] = [0, 0]);
            pm[0] += n; pm[1] += ok;
        }));
    });
    t.pct = pct(t.ok, t.n);
    t.materias = Object.entries(t.m)
        .map(([materia, [n, ok]]) => ({ materia, n, ok, pct: pct(ok, n) }))
        .sort((a, b) => b.n - a.n || a.materia.localeCompare(b.materia));
    return t;
}

/** Atributos no começo e no fim do período (retratos com atributos). */
export function atributosNoPeriodo(retratos, de, ate) {
    const com = Object.values(retratos || {})
        .filter((r) => r && r.dia >= de && r.dia <= ate && r.atributos && typeof r.atributos === 'object')
        .sort((a, b) => a.dia.localeCompare(b.dia));
    if (!com.length) return null;
    return { inicio: { dia: com[0].dia, valores: com[0].atributos }, fim: { dia: com[com.length - 1].dia, valores: com[com.length - 1].atributos } };
}

/** Tipos do dia, dias fechados e missões no período (do retrato). */
export function diaADia(retratos, de, ate) {
    const tipos = {}; let lab = 0, bolso = 0, completos = 0;
    Object.values(retratos || {}).forEach((r) => {
        if (!r || r.dia < de || r.dia > ate) return;
        if (r.tipo) tipos[r.tipo] = (tipos[r.tipo] || 0) + 1;
        if (r.missoes) { lab += r.missoes.lab || 0; bolso += r.missoes.bolso || 0; }
        if (r.resultado) completos++;   // o resultado só é gravado no fechamento do dia
    });
    return { tipos, lab, bolso, completos };
}

/** Simulados de prova (20+ questões) do período, do aparelho. */
export function simuladosNoPeriodo(lista, de, ate) {
    return (Array.isArray(lista) ? lista : [])
        .filter((s) => s && s.em && s.total >= 20)
        .map((s) => ({ dia: diaLocal(s.em), total: s.total, acertos: s.acertos || 0, pct: pct(s.acertos || 0, s.total) }))
        .filter((s) => s.dia >= de && s.dia <= ate)
        .sort((a, b) => a.dia.localeCompare(b.dia));
}

/**
 * O relatório inteiro de um período: atual, anterior, comparações, forte/fraca.
 * É este objeto (sem nomes de questão, sem gabarito) que a fatia 3 manda para a IA.
 */
export function relatorio({ dias, retratos, simulados, p, hoje }) {
    const atual = resumir(dias, p.de, p.ate, hoje);
    const ant = anterior(p);
    const antes = resumir(dias, ant.de, ant.ate, hoje);
    const base = (x) => x.n >= MIN_COMPARAR;
    const comp = {};
    if (p.tipo === 'dia') {
        // média por dia estudado nos 7 dias antes
        if (antes.diasEstudados && atual.n) {
            comp.mediaResp = Math.round(antes.n / antes.diasEstudados);
            if (antes.n >= MIN_COMPARAR && atual.n >= 5) comp.deltaPct = atual.pct - antes.pct;
        }
    } else if (base(atual) && base(antes)) {
        comp.deltaPct = atual.pct - antes.pct;
    }
    if (p.tipo !== 'dia' && atual.n && antes.n && atual.diasPossiveis && antes.diasPossiveis) {
        // volume por dia do calendário: semana ou mês ainda em andamento não fica "menor" só por estar no meio
        comp.porDia = Math.round(atual.n / atual.diasPossiveis);
        comp.porDiaAntes = Math.round(antes.n / antes.diasPossiveis);
    }
    const antesMat = Object.fromEntries(antes.materias.map((x) => [x.materia, x]));
    atual.materias.forEach((x) => {
        const a = antesMat[x.materia];
        if (p.tipo !== 'dia' && a && a.n >= MIN_MATERIA && x.n >= MIN_MATERIA) x.delta = x.pct - a.pct;
    });
    const comBase = atual.materias.filter((x) => x.n >= MIN_MATERIA);
    const ordenadas = [...comBase].sort((a, b) => b.pct - a.pct || b.n - a.n);
    const forte = ordenadas.length >= 2 ? ordenadas[0] : null;
    const fraca = ordenadas.length >= 2 ? ordenadas[ordenadas.length - 1] : null;
    return {
        p, atual, antes, comp,
        forte, fraca: fraca && forte && fraca.materia !== forte.materia ? fraca : null,
        atributos: atributosNoPeriodo(retratos, p.de, p.ate),
        rotina: diaADia(retratos, p.de, p.ate),
        simulados: simuladosNoPeriodo(simulados, p.de, p.ate),
    };
}

// ---------- leitura da IA (fatia 3) ----------
export const CHAVE_LEITURAS = 'focopro_relatorio_ia';   // { 'tipo|de': { texto, criadoEm, marca } }

/**
 * O pacote que vai para a IA: só números e nomes de matéria (nunca questão nem gabarito).
 * tipo 'dia' = leitura de HOJE: números de ontem (atual), dos 7 dias antes de hoje e o tipo de hoje.
 */
export function resumoParaIA(rel, { hoje = null, ultimos7 = null, de = null, ate = null, provas = null } = {}) {
    const n = (x) => (x ? { n: x.n, pct: x.pct, cOk: x.cOk, cErr: x.cErr, dOk: x.dOk, dErr: x.dErr, diasEstudados: x.diasEstudados, diasPossiveis: x.diasPossiveis } : null);
    const at = rel.atributos;
    const pacote = {
        tipo: rel.p.tipo, de: de || rel.p.de, ate: ate || rel.p.ate,
        parcial: rel.p.tipo !== 'dia' && rel.atual.diasPossiveis < listaDias(rel.p.de, rel.p.ate).length,
        atual: n(rel.atual),
        antes: rel.antes && rel.antes.n ? n(rel.antes) : null,
        comp: rel.comp,
        materias: rel.atual.materias.slice(0, 12).map((x) => ({ m: x.materia, n: x.n, pct: x.pct, d: x.delta == null ? null : x.delta })),
        forte: rel.forte ? { m: rel.forte.materia, pct: rel.forte.pct } : null,
        fraca: rel.fraca ? { m: rel.fraca.materia, pct: rel.fraca.pct } : null,
        atributos: at ? { diaInicio: at.inicio.dia, inicio: at.inicio.valores, diaFim: at.fim.dia, fim: at.fim.valores } : null,
        rotina: { completos: rel.rotina.completos, missoes: rel.rotina.lab + rel.rotina.bolso, tipos: rel.rotina.tipos, simulados: rel.simulados.map((s) => ({ dia: s.dia, total: s.total, pct: s.pct })) },
    };
    if (hoje) { pacote.hoje = { tipo: hoje.tipo, motivo: hoje.motivo || '' }; pacote.ultimos7 = n(ultimos7); }
    pacote.medidas = medidasParaIA(hoje ? ultimos7 : rel.atual, hoje ? null : rel.antes, ate || rel.p.ate, provas);
    return pacote;
}

/**
 * As 4 medidas do Protocolo no pacote da IA (v278). No Dia, sobre os 7 dias antes de hoje (mais base).
 * Medida sem base vai com n e pct null: a IA diz que ainda é pouco.
 */
export function medidasParaIA(atual, antes, ate, provas) {
    if (!atual) return null;
    const md = medidasDoPeriodo(atual, antes);
    const m = (x) => ({ n: x.n, pct: x.base ? x.pct : null, delta: x.delta });
    const pr = provaDoPeriodo(ate, provas || provasOrdenadas());
    return {
        inedita: m(md.inedita), retencao: m(md.retencao), certezaErro: m(md.certezaErro),
        prova: pr.atual ? { liquida: pr.atual.liquida, pct: pr.atual.pct, itens: pr.atual.itens, doMes: pr.doMes, delta: pr.anterior ? pr.atual.pct - pr.anterior.pct : null } : null,
        ineditasPorMateria: ineditasPorMateria(atual).slice(0, 8).map((x) => ({ m: x.materia, n: x.n, pct: x.pct })),
    };
}

/** Marca curta dos números (para saber se mudaram depois da leitura). */
export function marcaDe(pacote) {
    const s = JSON.stringify(pacote);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
}

export function lerLeitura(tipo, de) {
    const t = lerLocal(CHAVE_LEITURAS, {});
    const x = t && t[`${tipo}|${de}`];
    return x && typeof x.texto === 'string' ? x : null;
}

export function guardarLeitura(tipo, de, { texto, criadoEm, marca }) {
    const t = lerLocal(CHAVE_LEITURAS, {}) || {};
    t[`${tipo}|${de}`] = { texto: String(texto).slice(0, 4000), criadoEm: criadoEm || new Date().toISOString(), marca: marca || null };
    const chaves = Object.keys(t).sort((a, b) => String(t[a].criadoEm).localeCompare(String(t[b].criadoEm)));
    if (chaves.length > 120) chaves.slice(0, chaves.length - 120).forEach((k) => { delete t[k]; });
    return gravarLocal(CHAVE_LEITURAS, t);
}

/** Texto da IA para HTML: escapa tudo, depois só **negrito** e parágrafos. */
export function textoParaHtml(texto, esc) {
    return String(texto || '').trim().split(/\n\s*\n/).map((p) => `<p>${esc(p.trim()).replace(/\*\*([^*]{1,80})\*\*/g, '<b>$1</b>').replace(/\n/g, ' ')}</p>`).join('');
}
