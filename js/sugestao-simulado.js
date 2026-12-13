// ============================================================
// js/sugestao-simulado.js - "Sugestão do app" no Simulado (12/2026)
// ============================================================
// Pedido do Nathan (12/12): ao abrir o Simulado, já saber quais matérias testar.
// Regra simples, sem IA e sem internet (usa os dias que os Relatórios já guardam):
//   - janela = desde o último simulado de prova (entre 3 e 14 dias atrás; sem simulado, 7 dias);
//   - "estudou": matéria com MIN_ESTUDOU+ respostas na janela -> entra na sugestão (até MAX_MATERIAS, as mais estudadas);
//   - "parada": matéria com MIN_HISTORICO+ respostas no total e nenhuma há DIAS_PARADA+ dias -> só avisa (cor âmbar);
//   - Regra 2 do Protocolo (12/12): a matéria mais atrasada pelo peso da prova (js/equilibrio.js) entra também,
//     mesmo sem estudo recente: a nota cai, e é esse o diagnóstico que interessa;
//   - quantidade: 40 no dia de simulado (ou com 3+ matérias), 20 nos outros.
// Só calcula; quem desenha é js/simulado-tela.js.
import { diaLocal, somarDias } from './util.js';

export const MIN_ESTUDOU = 8;
export const MAX_MATERIAS = 5;
export const MIN_HISTORICO = 15;
export const DIAS_PARADA = 14;

const diasEntre = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);

/**
 * dias: mapa dia -> { n, ok, m: { materia: [n, ok] } } (js/relatorios.js -> montarDias)
 * simulados: lista com { em, total } (simulados de prova: total >= 20)
 * disponiveis: nomes de matéria que existem no banco de questões
 */
export function sugerirSimulado({ dias, simulados = [], hoje = diaLocal(), disponiveis = [], diaDeSimulado = false, atrasadas = [] }) {
    const existe = new Set(disponiveis);
    const ultimo = (Array.isArray(simulados) ? simulados : [])
        .filter((s) => s && s.em && s.total >= 20)
        .map((s) => diaLocal(s.em))
        .filter((d) => d < hoje)
        .sort().pop() || null;
    let desde = ultimo ? somarDias(ultimo, 1) : somarDias(hoje, -6);
    if (diasEntre(desde, hoje) < 2) desde = somarDias(hoje, -2);
    if (diasEntre(desde, hoje) > 13) desde = somarDias(hoje, -13);

    const porMateria = {};
    Object.entries(dias || {}).forEach(([d, x]) => {
        Object.entries((x && x.m) || {}).forEach(([mat, par]) => {
            const [n, ok] = Array.isArray(par) ? par : [0, 0];
            const t = porMateria[mat] || (porMateria[mat] = { materia: mat, n: 0, ok: 0, total: 0, ultimo: null });
            t.total += n;
            if (n && (!t.ultimo || d > t.ultimo)) t.ultimo = d;
            if (d >= desde && d <= hoje) { t.n += n; t.ok += ok; }
        });
    });
    const lista = Object.values(porMateria).filter((t) => !existe.size || existe.has(t.materia));
    const estudou = lista.filter((t) => t.n >= MIN_ESTUDOU)
        .sort((a, b) => b.n - a.n || a.materia.localeCompare(b.materia))
        .map((t) => ({ ...t, pct: Math.round((t.ok * 100) / t.n) }));
    const escolhidas = estudou.slice(0, MAX_MATERIAS);
    const paradas = lista.filter((t) => t.total >= MIN_HISTORICO && t.ultimo && diasEntre(t.ultimo, hoje) >= DIAS_PARADA)
        .map((t) => ({ materia: t.materia, dias: diasEntre(t.ultimo, hoje) }))
        .sort((a, b) => b.dias - a.dias);
    // a mais atrasada pela prova que ainda não está na lista (e existe no banco) entra puxada pelo peso
    const atr = (Array.isArray(atrasadas) ? atrasadas : []).filter((a) => a && a.materia && (!existe.size || existe.has(a.materia)));
    const puxada = atr.find((a) => !escolhidas.some((t) => t.materia === a.materia)) || null;
    // menor acerto entre as escolhidas: o simulado é para ela também
    const maisFraca = escolhidas.length >= 2 ? [...escolhidas].sort((a, b) => a.pct - b.pct)[0] : null;
    return {
        desde, ultimoSimulado: ultimo,
        materias: [...escolhidas.map((t) => t.materia), ...(puxada ? [puxada.materia] : [])],
        puxada: puxada ? { materia: puxada.materia, razao: puxada.razao } : null,
        atrasadas: Object.fromEntries(atr.map((a) => [a.materia, a.razao])),
        detalhe: Object.fromEntries(estudou.map((t) => [t.materia, { n: t.n, pct: t.pct, escolhida: escolhidas.includes(t) }])),
        paradas: Object.fromEntries(paradas.map((p) => [p.materia, p.dias])),
        maisFraca: maisFraca ? { materia: maisFraca.materia, pct: maisFraca.pct } : null,
        qtd: diaDeSimulado || escolhidas.length + (puxada ? 1 : 0) >= 3 ? 40 : 20,
        semBase: escolhidas.length === 0 && !puxada,
    };
}
