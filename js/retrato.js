// ============================================================
// js/retrato.js - Retrato diário (IA analista, fatia 1, 12/2026)
// ============================================================
// Por dia, guarda o que aconteceu, para os relatórios do dia, da semana e do mês:
//   - cada resposta, na hora: total, acertos, certeza/dúvida, por matéria, origem (questão ou simulado);
//   - uma "foto" do dia (atualizada ao abrir o app e alguns segundos depois de responder):
//     os 5 atributos do candidato, o tipo do dia, o resultado do fechamento e as missões feitas.
// O app só calculava os atributos na hora; sem esta foto, o relatório do mês não saberia quanto era antes.
// Fica no aparelho (entra no "Salvar meu progresso") e vai para a nuvem por aparelho: celular e computador
// no mesmo dia somam, um não apaga o outro.
// Nada aqui depende de rede: offline, o retrato continua sendo gravado e sobe quando houver sinal.
import { lerLocal, gravarLocal, diaLocal } from './util.js';

export const CHAVE_RETRATOS = 'focopro_retratos';            // { 'AAAA-MM-DD': retrato }
const CHAVE_ENVIO = 'focopro_retratos_envio';                // { 'AAAA-MM-DD': atualizadoEm já enviado }
const CHAVE_APARELHO = 'focopro_aparelho_id';
const CHAVE_LOG_DIA = 'focopro_lab_dia_log';                 // do motor do dia (js/dia.js)
export const DIAS_GUARDADOS = 400;
export const VERSAO_RETRATO = 1;

function vazio(dia) {
    return {
        v: VERSAO_RETRATO, dia,
        resp: { n: 0, ok: 0, certezaOk: 0, certezaErro: 0, duvidaOk: 0, duvidaErro: 0, iN: 0, iOk: 0, rN: 0, rOk: 0 },
        porMateria: {},
        porAssunto: {},
        origem: { questoes: 0, simulado: 0 },
        atributos: null, tipo: null, resultado: null, missoes: null,
        atualizadoEm: 0,
    };
}

export function lerRetratos() {
    const v = lerLocal(CHAVE_RETRATOS, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

export function retratoDe(dia) {
    const r = lerRetratos()[dia];
    return r && typeof r === 'object' ? r : null;
}

function guardar(todos) {
    const dias = Object.keys(todos).sort();
    if (dias.length > DIAS_GUARDADOS) dias.slice(0, dias.length - DIAS_GUARDADOS).forEach((d) => { delete todos[d]; });
    return gravarLocal(CHAVE_RETRATOS, todos);
}

function comDia(dia, mexer, agora) {
    const todos = lerRetratos();
    const r = { ...vazio(dia), ...(todos[dia] || {}) };
    mexer(r);
    r.atualizadoEm = agora;
    todos[dia] = r;
    guardar(todos);
    return r;
}

/** Uma resposta (questão do dia a dia ou do simulado). confianca: 'certeza' | 'duvida' (sem marcação conta como dúvida). */
// tipo (v277, medidas do Protocolo): 'inedita' (primeira vez), 'retencao' (voltou depois de 7+ dias) ou null.
// assunto (v279, Regra 3): por assunto, [teste (inédita ou retenção), certas, erros com certeza, inéditas].
export function registrarRespostaNoRetrato({ materia, assunto = null, acertou, confianca, origem = 'questoes', tipo = null } = {}, agora = Date.now()) {
    const dia = diaLocal(agora);
    return comDia(dia, (r) => {
        const certeza = confianca === 'certeza';
        // retrato de antes da v277 neste dia: as medidas começam a contar a partir de agora
        r.resp = { ...vazio(dia).resp, ...r.resp };
        r.resp.n++;
        if (tipo === 'inedita') { r.resp.iN++; if (acertou) r.resp.iOk++; }
        else if (tipo === 'retencao') { r.resp.rN++; if (acertou) r.resp.rOk++; }
        if (acertou) r.resp.ok++;
        r.resp[certeza ? (acertou ? 'certezaOk' : 'certezaErro') : (acertou ? 'duvidaOk' : 'duvidaErro')]++;
        const m = String(materia || 'Sem matéria');
        const pm = r.porMateria[m] || { n: 0, ok: 0 };
        const novo = { ...pm, n: pm.n + 1, ok: pm.ok + (acertou ? 1 : 0) };
        if (tipo === 'inedita') { novo.iN = (pm.iN || 0) + 1; novo.iOk = (pm.iOk || 0) + (acertou ? 1 : 0); }
        r.porMateria = { ...r.porMateria, [m]: novo };
        if (assunto) {
            const ka = `${m}|${assunto}`;
            const a = [...((r.porAssunto || {})[ka] || [0, 0, 0, 0])];
            if (tipo === 'inedita' || tipo === 'retencao') { a[0]++; if (acertou) a[1]++; }
            if (certeza && !acertou) a[2]++;
            if (tipo === 'inedita') a[3]++;
            r.porAssunto = { ...(r.porAssunto || {}), [ka]: a };
        }
        r.origem = { ...vazio(dia).origem, ...r.origem };
        r.origem[origem === 'simulado' ? 'simulado' : 'questoes']++;
    }, agora);
}

/**
 * Foto do dia. atributos: a lista de calcularAtributos() (js/personagem.js); missoes: { lab, bolso } de hoje.
 * O tipo e o resultado vêm do registro do motor do dia (focopro_lab_dia_log).
 */
export function fotografarDia({ atributos = null, missoes = null } = {}, agora = Date.now()) {
    const dia = diaLocal(agora);
    const log = lerLocal(CHAVE_LOG_DIA, []);
    const doDia = Array.isArray(log) ? log.find((x) => x && x.dia === dia) : null;
    return comDia(dia, (r) => {
        if (Array.isArray(atributos)) {
            r.atributos = Object.fromEntries(atributos.map((a) => [a.id, a.valor == null ? null : Number(a.valor)]));
        }
        if (doDia) {
            r.tipo = doDia.escolhido || doDia.sugerido || r.tipo;
            if (doDia.resultado) r.resultado = doDia.resultado;
        }
        if (missoes) r.missoes = { lab: Number(missoes.lab) || 0, bolso: Number(missoes.bolso) || 0 };
    }, agora);
}

// ---------- envio para a nuvem (por aparelho) ----------
export function idDoAparelho() {
    let id = lerLocal(CHAVE_APARELHO, null);
    if (typeof id !== 'string' || !/^[a-z0-9]{8,32}$/.test(id)) {
        id = Array.from({ length: 16 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
        gravarLocal(CHAVE_APARELHO, id);
    }
    return id;
}

/** Dias mudados desde o último envio: [{ dia, dados }] */
export function retratosPendentes() {
    const enviados = lerLocal(CHAVE_ENVIO, {});
    return Object.values(lerRetratos())
        .filter((r) => r && r.dia && (r.atualizadoEm || 0) > (Number(enviados[r.dia]) || 0))
        .map((r) => ({ dia: r.dia, dados: r }));
}

export function marcarEnviados(lista) {
    const enviados = lerLocal(CHAVE_ENVIO, {});
    lista.forEach(({ dia, dados }) => { enviados[dia] = dados.atualizadoEm || 0; });
    // só guarda a marca dos dias que ainda existem
    const existem = lerRetratos();
    Object.keys(enviados).forEach((d) => { if (!existem[d]) delete enviados[d]; });
    gravarLocal(CHAVE_ENVIO, enviados);
}
