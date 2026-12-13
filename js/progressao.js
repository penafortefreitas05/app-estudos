// ============================================================
// js/progressao.js - Regra 3 do Protocolo FocoPro: os dados decidem avançar ou repetir, por assunto (v279)
// ============================================================
// Protocolo (13/12/2026): "75%+ em inéditas em 2 sessões e nenhum erro com certeza -> avança ·
// 60-74% ou erro com certeza -> repete com questões novas · < 60% -> volta à teoria ·
// 2 sessões < 50% com 'não sabia' -> aula de debate na Sala de Aula."
//
// Ajuste honesto aos dados: um assunto tem em média 8 questões no banco, então as inéditas acabam
// em uma ou duas sessões. Por isso a sessão conta as respostas "de teste": inéditas e as que voltaram
// depois de 7 dias ou mais (retenção). Nenhuma das duas é a questão vista ontem.
// Sessão = um dia com 3 ou mais respostas de teste no assunto.
// Os números por dia e por assunto vêm do resumo dos Relatórios (campo ia: [teste, certas, erroComCerteza, inéditas]).
// Puro: sem tela, sem rede.

export const MIN_SESSAO = 3;
export const LIMITES = { avanca: 75, repete: 60, debate: 50 };

export const ESTADOS = {
    teoria: { rotulo: 'Voltar à teoria', curto: 'teoria', ordem: 0 },
    debate: { rotulo: 'Levar à Sala de Aula', curto: 'debate', ordem: 1 },
    repete: { rotulo: 'Repetir com questões novas', curto: 'repetir', ordem: 2 },
    confirma: { rotulo: 'Falta 1 sessão para avançar', curto: 'confirmar', ordem: 3 },
    avanca: { rotulo: 'Pode avançar', curto: 'avançar', ordem: 4 },
};

const pct = (ok, n) => Math.round((ok * 100) / n);

/** dias (mapa dia -> { ia }) -> { 'materia|assunto': [sessões, da mais recente] } */
export function sessoesPorAssunto(dias) {
    const out = {};
    Object.entries(dias || {}).forEach(([dia, x]) => {
        Object.entries((x && x.ia) || {}).forEach(([k, v]) => {
            const [n, ok, cErr, iN] = (Array.isArray(v) ? v : []).map((y) => Number(y) || 0);
            if (n < MIN_SESSAO) return;
            (out[k] || (out[k] = [])).push({ dia, n, ok, cErr, iN, pct: pct(ok, n) });
        });
    });
    Object.values(out).forEach((l) => l.sort((a, b) => b.dia.localeCompare(a.dia)));
    return out;
}

/**
 * Estado do assunto pelas duas últimas sessões.
 * naoSabia(dias): quantos erros marcados "não sabia" neste assunto naqueles dias.
 */
export function estadoDoAssunto(sessoes, naoSabia = () => 0) {
    const [ult, pen] = sessoes || [];
    if (!ult) return null;
    const duas = pen ? [ult, pen] : [ult];
    const comCerteza = duas.reduce((s, x) => s + x.cErr, 0);
    if (pen && ult.pct < LIMITES.debate && pen.pct < LIMITES.debate && naoSabia([ult.dia, pen.dia]) > 0) {
        return { estado: 'debate', motivo: `duas sessões abaixo de ${LIMITES.debate}% (${pen.pct}% e ${ult.pct}%) com erros de "não sabia"` };
    }
    if (ult.pct < LIMITES.repete) return { estado: 'teoria', motivo: `${ult.pct}% na última sessão (${ult.ok} de ${ult.n})` };
    if (ult.pct < LIMITES.avanca) return { estado: 'repete', motivo: `${ult.pct}% na última sessão (${ult.ok} de ${ult.n})` };
    if (comCerteza) return { estado: 'repete', motivo: `${ult.pct}% na última sessão, mas ${comCerteza} ${comCerteza === 1 ? 'erro' : 'erros'} com certeza` };
    if (!pen) return { estado: 'confirma', motivo: `${ult.pct}% numa sessão (${ult.ok} de ${ult.n}); falta outra para confirmar` };
    if (pen.pct < LIMITES.avanca) return { estado: 'confirma', motivo: `${ult.pct}% agora, mas ${pen.pct}% na sessão anterior; falta outra acima de ${LIMITES.avanca}%` };
    return { estado: 'avanca', motivo: `${pen.pct}% e ${ult.pct}% nas duas últimas sessões, sem erro com certeza` };
}

const chave = (materia, assunto) => `${materia || 'Geral'}|${assunto || 'Geral'}`;

/**
 * A Regra 3 para todos os assuntos com sessão.
 * questoes: o banco ({ id, materia, assunto }); historico: id -> registro (para contar questões novas);
 * causas: lerCausas() de js/causas-erro.js.
 * Devolve { lista: [{ materia, assunto, estado, motivo, sessoes, novas, total }], contagem: { estado: n } }
 * na ordem: teoria, debate, repete, confirma, avanca (o que precisa de ação primeiro).
 */
export function regra3({ dias, questoes = [], historico = {}, causas = {} }) {
    const porAssunto = sessoesPorAssunto(dias);
    const banco = new Map();
    (questoes || []).forEach((q) => {
        const k = chave(q.materia, q.assunto);
        const x = banco.get(k) || { ids: [], novas: 0 };
        x.ids.push(String(q.id));
        const h = historico[String(q.id)];
        if (!h || !(h.tentativas > 0)) x.novas++;
        banco.set(k, x);
    });
    const lista = [];
    Object.entries(porAssunto).forEach(([k, sessoes]) => {
        const b = banco.get(k);
        const naoSabia = (diasSessao) => (b ? b.ids : []).reduce((s, id) => {
            const c = causas[id];
            return s + ((c && Array.isArray(c.hist) ? c.hist : []).filter((x) => x && x.causa === 'nao_sabia' && diasSessao.includes(x.dia)).length);
        }, 0);
        const e = estadoDoAssunto(sessoes, naoSabia);
        if (!e) return;
        const i = k.indexOf('|');
        lista.push({ materia: k.slice(0, i), assunto: k.slice(i + 1), ...e, sessoes: sessoes.slice(0, 2), novas: b ? b.novas : 0, total: b ? b.ids.length : 0 });
    });
    lista.sort((a, b) => ESTADOS[a.estado].ordem - ESTADOS[b.estado].ordem || a.sessoes[0].pct - b.sessoes[0].pct || a.assunto.localeCompare(b.assunto));
    const contagem = Object.fromEntries(Object.keys(ESTADOS).map((s) => [s, lista.filter((x) => x.estado === s).length]));
    return { lista, contagem };
}

/** Mapa 'materia|assunto' -> estado (para marcar o seletor de assunto). */
export function estadosPorChave(r) {
    return Object.fromEntries(((r && r.lista) || []).map((x) => [chave(x.materia, x.assunto), x.estado]));
}
