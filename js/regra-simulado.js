// ============================================================
// js/regra-simulado.js - Regra do simulado do Protocolo FocoPro (v285, 14/12/2026)
// ============================================================
// Protocolo (Regra 3): "matéria que caiu 10+ pontos no simulado entra nos dias da semana seguinte".
// Compara cada matéria do último simulado com o simulado anterior que teve a mesma matéria.
// Só conta matéria com 8+ questões nos dois simulados (com menos, uma questão sozinha já muda 12+ pontos).
// Vale por 7 dias depois do simulado. Sai antes se ele treinar a matéria: 15 respostas a partir do dia seguinte.
// Puro: recebe os simulados e os dias (js/relatorios.js montarDias), devolve a lista. Sem tela, sem rede.

export const MIN_QUESTOES = 8;
export const QUEDA_MIN = 10;      // pontos percentuais
export const DIAS_VALE = 7;
export const META_TREINO = 15;    // respostas na matéria depois do simulado para dar a queda como tratada

const pct = (v) => Math.round((v.a * 100) / v.t);
function diaDe(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function somar(dia, n) {
    const [a, m, d] = dia.split('-').map(Number);
    const x = new Date(a, m - 1, d + n, 12);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
const valida = (v) => v && Number(v.t) >= MIN_QUESTOES;

/** Assuntos mais fracos da matéria no simulado (para treinar primeiro). */
function assuntosFracos(v) {
    return Object.entries((v && v.s) || {})
        .filter(([, x]) => x && x.t > 0 && x.a < x.t)
        .map(([assunto, x]) => ({ assunto, t: x.t, a: x.a, pct: pct(x) }))
        .sort((x, y) => x.pct - y.pct || y.t - x.t)
        .slice(0, 3);
}

/**
 * Quedas do último simulado contra o anterior, por matéria.
 * simulados: [{ em, porMateria: { materia: { t, a, s } } }] (qualquer ordem).
 * Devolve [{ materia, antes, depois, queda, qAntes, qDepois, diaAntes, dia, ate, assuntos }], maior queda primeiro.
 */
export function quedasDoUltimo(simulados) {
    const lista = (simulados || []).filter((s) => s && s.em && s.porMateria && diaDe(s.em)).sort((a, b) => String(b.em).localeCompare(String(a.em)));
    if (!lista.length) return [];
    const ult = lista[0];
    const dia = diaDe(ult.em);
    const out = [];
    Object.entries(ult.porMateria).forEach(([materia, v]) => {
        if (!valida(v)) return;
        const ant = lista.slice(1).find((s) => valida(s.porMateria[materia]));
        if (!ant) return;
        const va = ant.porMateria[materia];
        const queda = pct(va) - pct(v);
        if (queda < QUEDA_MIN) return;
        out.push({
            materia, antes: pct(va), depois: pct(v), queda,
            qAntes: [va.a, va.t], qDepois: [v.a, v.t],
            diaAntes: diaDe(ant.em), dia, ate: somar(dia, DIAS_VALE), assuntos: assuntosFracos(v),
        });
    });
    return out.sort((a, b) => b.queda - a.queda || a.materia.localeCompare(b.materia));
}

/** Respostas na matéria do dia seguinte ao simulado até hoje (dias: mapa dia -> { m: { materia: [n, ok] } }). */
export function treinoDepois(dias, materia, dia, hoje) {
    let n = 0, ok = 0;
    Object.entries(dias || {}).forEach(([d, x]) => {
        if (d <= dia || d > hoje) return;
        const v = x && x.m && x.m[materia];
        if (v) { n += Number(v[0]) || 0; ok += Number(v[1]) || 0; }
    });
    return { n, ok };
}

/**
 * Quedas que ainda valem hoje: até 7 dias depois do simulado e sem o treino de 15 respostas.
 * Cada uma ganha { treino: { n, ok }, falta }.
 */
export function quedasValendo(simulados, dias, hoje) {
    return quedasDoUltimo(simulados)
        .filter((q) => hoje >= q.dia && hoje <= q.ate)
        .map((q) => { const treino = treinoDepois(dias, q.materia, q.dia, hoje); return { ...q, treino, falta: Math.max(0, META_TREINO - treino.n) }; })
        .filter((q) => q.falta > 0);
}

/**
 * Questões para treinar a matéria que caiu (até n): primeiro os assuntos mais fracos do simulado,
 * dentro deles as nunca respondidas, depois as que ele errou por último; acertadas com certeza ficam de fora.
 * Questão do simulado conta como respondida (ele acabou de ver). Devolve ids.
 */
export function treinoDaQueda(q, questoes, historico, n = META_TREINO) {
    const fracos = new Map((q.assuntos || []).map((x, i) => [x.assunto, i]));
    const cand = (questoes || []).filter((x) => x && x.materia === q.materia).map((x) => {
        const h = (historico || {})[String(x.id)];
        const novo = !h || !h.tentativas;
        if (!novo && h.ultimaResposta === 'certo' && h.ultimaConfianca === 'certeza') return null;
        return { id: x.id, a: fracos.has(x.assunto) ? fracos.get(x.assunto) : 9, s: novo ? 0 : h.ultimaResposta === 'errado' ? 1 : 2, nv: Number(x.nivel) || 2 };
    }).filter(Boolean);
    cand.sort((x, y) => (x.a < 9 ? 0 : 1) - (y.a < 9 ? 0 : 1) || x.s - y.s || x.a - y.a || x.nv - y.nv || String(x.id).localeCompare(String(y.id), undefined, { numeric: true }));
    return cand.slice(0, n).map((x) => x.id);
}

export const dataCurta = (dia) => (dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}` : '');
export const nomeCurto = (m) => String(m || '').replace(/ &.*$/, '').replace(/,.*$/, '');
