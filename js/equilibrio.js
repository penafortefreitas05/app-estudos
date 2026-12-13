// ============================================================
// js/equilibrio.js - Protocolo FocoPro, Regra 2: as matérias crescem niveladas (12/2026)
// ============================================================
// Compara o que o aluno respondeu nas últimas 4 semanas com o peso de cada matéria na prova da régua
// (hoje Bacen TI, js/modelo-prova.js). razão = fatia das respostas ÷ fatia da prova.
//   < 0,7 atrasada (prioridade para assunto novo e no simulado) · 0,7 a 1,5 no ritmo · > 1,5 adiantada (só revisão)
// Só calcula. Usa os dias que os Relatórios guardam (todos os aparelhos) + o retrato deste aparelho.
import { diaLocal, somarDias } from './util.js';

export const JANELA_DIAS = 28;
export const LIMITE_ATRASADA = 0.7;
export const LIMITE_ADIANTADA = 1.5;
export const MIN_BASE = 40;   // abaixo disso o período não diz nada sobre equilíbrio

export function faixaDe(razao) {
    if (razao < LIMITE_ATRASADA) return 'atrasada';
    if (razao > LIMITE_ADIANTADA) return 'adiantada';
    return 'ritmo';
}

/**
 * dias: mapa dia -> { m: { materia: [n, ok] } } (js/relatorios.js -> montarDias)
 * pesos: [[materia, itens]] (modelo da prova)
 * Devolve { de, ate, total, semBase, materias: [{ materia, n, ok, pct, fatia, peso, razao, faixa }] } na ordem do peso.
 */
export function calcularEquilibrio({ dias, pesos, hoje = diaLocal(), janela = JANELA_DIAS }) {
    const ate = hoje, de = somarDias(hoje, -(janela - 1));
    const porMateria = {};
    Object.entries(dias || {}).forEach(([d, x]) => {
        if (d < de || d > ate) return;
        Object.entries((x && x.m) || {}).forEach(([mat, par]) => {
            const [n, ok] = Array.isArray(par) ? par : [0, 0];
            const t = porMateria[mat] || (porMateria[mat] = { n: 0, ok: 0 });
            t.n += n; t.ok += ok;
        });
    });
    const lista = (Array.isArray(pesos) ? pesos : []).filter(([, itens]) => itens > 0);
    const totalItens = lista.reduce((s, [, itens]) => s + itens, 0);
    // só conta respostas de matérias da prova (as de fora não entram na fatia)
    const total = lista.reduce((s, [mat]) => s + ((porMateria[mat] && porMateria[mat].n) || 0), 0);
    const materias = lista.map(([materia, itens]) => {
        const t = porMateria[materia] || { n: 0, ok: 0 };
        const fatia = total ? t.n / total : 0;
        const peso = itens / totalItens;
        const razao = peso ? fatia / peso : 0;
        return { materia, n: t.n, ok: t.ok, pct: t.n ? Math.round((t.ok * 100) / t.n) : null, fatia, peso, itens, razao, faixa: faixaDe(razao) };
    }).sort((a, b) => b.itens - a.itens || a.materia.localeCompare(b.materia));
    return { de, ate, total, semBase: total < MIN_BASE, materias };
}

/** As atrasadas em ordem de prioridade: a que mais deixa de pontos da prova em aberto primeiro. */
export function atrasadas(eq) {
    if (!eq || eq.semBase) return [];
    // quanto da prova está faltando = peso × (1 − razão): Português pouco estudado pesa mais que Arquitetura zerada
    const falta = (m) => m.peso * (1 - m.razao);
    return eq.materias.filter((m) => m.faixa === 'atrasada').sort((a, b) => falta(b) - falta(a) || b.itens - a.itens);
}

/** "0,2×" — a razão em texto curto, com vírgula. */
export function razaoTexto(r) {
    return `${(Math.round(r * 10) / 10).toFixed(1).replace('.', ',')}×`;
}
