// ============================================================
// js/dia.js - Motor do dia: que TIPO de dia é hoje e quais passos ele tem (FocoPro, v253, 02/12/2026)
// ============================================================
// Pedido do Nathan e da Sala de Aula (01/12): um motor só dando a direção, "como academia": nem todo dia
// é igual. O app SUGERE o tipo pelos números (regra abaixo) e a pessoa troca com um toque.
// Espinha fixa todo dia: Revisar hoje no começo e Fechamento no fim. O miolo muda com o tipo.
// Regras puras + guarda no aparelho (chaves focopro_lab_*: entram no "Salvar meu progresso").
// Resposta da Central: claude/05-app-e-design/resposta-central-bloco-do-dia-modelos-01-12.md

const CHAVE_DIA = 'focopro_lab_dia_tipo';     // { dia, sugerido, escolhido, motivo }
const CHAVE_LOG = 'focopro_lab_dia_log';      // [{ dia, sugerido, escolhido, motivo, numeros }] (medição)
const CHAVE_FEITOS = 'focopro_lab_dia_passos'; // { dia, feitos: [ids marcados à mão] }

// Limites (01/12, com os números reais: Caderno 19 em aberto, ~2,2 erros com certeza por dia).
// Revisar em 4 semanas, com a medição do log.
export const LIMITES = { caderno: 15, errosCerteza3d: 5, anotacoes: 3, retestes: 1, horasLeve: 0.5 };

export const TIPOS = {
    novo: { nome: 'Assunto novo', dia: 'dia de assunto novo', ic: '📗', resumo: 'aprender um assunto e treinar com questões novas' },
    erros: { nome: 'Erros', dia: 'dia de erros', ic: '🩹', resumo: 'corrigir o que você errou, dizendo a causa' },
    reteste: { nome: 'Reteste', dia: 'dia de reteste', ic: '🔁', resumo: 'puxar da memória o que já estudou' },
    simulado: { nome: 'Simulado', dia: 'dia de simulado', ic: '⏱️', resumo: 'prova com tempo e análise dos erros' },
    leve: { nome: 'Dia leve', dia: 'dia leve', ic: '🌿', resumo: 'só o essencial: revisão e 1 cartão' }
};
export const ORDEM_TIPOS = ['novo', 'erros', 'reteste', 'simulado', 'leve'];

// Passos de cada tipo (a espinha entra em volta). auto = o app marca sozinho quando dá para saber.
const ESPINHA_INICIO = { id: 'revisar', titulo: 'Revisar hoje', ajuda: 'A fila do dia (até 20 questões, no máximo 3 por assunto). Sempre primeiro.' };
const ESPINHA_FIM = { id: 'fechamento', titulo: 'Fechamento', ajuda: 'Uma linha: o que travou hoje e o que fazer amanhã (5 min).' };
const MIOLO = {
    novo: [
        { id: 'erros-bloco', titulo: 'Erros do assunto', ajuda: 'Se o assunto já tem erros, comece por eles (até 5).' },
        { id: 'rever', titulo: 'Estudar o assunto', ajuda: 'Cartões do Aprender (ou o vídeo) do assunto do bloco.' },
        { id: 'questoes', titulo: 'Questões novas do assunto', ajuda: 'Pelo menos 5 que você ainda não respondeu.' }
    ],
    erros: [
        { id: 'caderno', titulo: 'Caderno de erros', ajuda: 'Até 10 erros. Antes de ver a resposta, diga a causa e marque o tipo do erro.' },
        { id: 'refazer', titulo: 'Refazer o que errou', ajuda: 'Refaça as erradas no Foco (pelo menos 5).' }
    ],
    reteste: [
        { id: 'anotacoes', titulo: 'Revisar as anotações das aulas', ajuda: 'Responda de cabeça antes de abrir cada resumo.' },
        { id: 'retestes', titulo: 'Retestes marcados', ajuda: 'Os retestes vencidos do Bloco do dia (abaixo).' }
    ],
    simulado: [
        { id: 'simulado', titulo: 'Simulado com tempo', ajuda: 'Rápido de 60 ou Prova completa. Marque "dúvida" quando não tiver certeza.' },
        { id: 'analise', titulo: 'Analisar os erros do simulado', ajuda: 'No Caderno: errou com certeza primeiro.' }
    ],
    leve: [
        { id: 'cartao', titulo: 'Ler 1 cartão', ajuda: 'Um assunto do Aprender, sem pressa.' }
    ]
};
export function passosDoTipo(tipo) { return [ESPINHA_INICIO, ...(MIOLO[tipo] || MIOLO.novo), ESPINHA_FIM]; }

// ---------- datas ----------
export function diaLocal(d = new Date()) {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
function diaAnterior(dia, n) { const d = new Date(`${dia}T12:00:00`); d.setDate(d.getDate() - n); return diaLocal(d); }
const ler = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? padrao : v; } catch (e) { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço: segue */ } };

// ---------- números que a regra usa (tudo do aparelho: funciona sem internet) ----------
// historico: { id: { erros, ultimaResposta, ultimaConfianca, ultimaData, excluidaRevisao } }
export function numerosDoDia({ historico = {}, retestesVencidos = 0, anotacoesVencidas = 0, horas = 0, agora = Date.now() } = {}) {
    let cadernoAberto = 0, errosCerteza3d = 0;
    const limite3d = agora - 3 * 86400000;
    Object.values(historico || {}).forEach((h) => {
        if (!h || h.excluidaRevisao) return;
        const errou = h.ultimaResposta === 'errado';
        if (errou && (h.erros || 0) > 0) cadernoAberto++;
        if (errou && h.ultimaConfianca === 'certeza' && Number(h.ultimaData) >= limite3d) errosCerteza3d++;
    });
    return { cadernoAberto, errosCerteza3d, retestesVencidos: Number(retestesVencidos) || 0, anotacoesVencidas: Number(anotacoesVencidas) || 0, horas: Number(horas) || 0 };
}

// ---------- a regra ----------
// Devolve { tipo, motivo }. Ordem: leve → simulado (sábado) → reteste → erros → novo.
// Trava: o mesmo tipo (fora "novo") não é sugerido 3 dias seguidos; passa para o próximo da ordem.
export function sugerirTipo(n, { agora = new Date(), anteriores = [] } = {}) {
    const dow = (agora instanceof Date ? agora : new Date(agora)).getDay();
    const repetido = (t) => anteriores.length >= 2 && anteriores.slice(0, 2).every((x) => x === t);
    if (dow === 0) return { tipo: 'leve', motivo: 'Domingo: dia leve, para descansar sem parar.' };
    if (n.horas && n.horas <= LIMITES.horasLeve) return { tipo: 'leve', motivo: `Seu perfil diz ${Math.round(n.horas * 60)} min por dia: dia leve.` };
    if (dow === 6) return { tipo: 'simulado', motivo: 'Sábado: dia de simulado.' };
    if ((n.retestesVencidos >= LIMITES.retestes || n.anotacoesVencidas >= LIMITES.anotacoes) && !repetido('reteste')) {
        const partes = [n.anotacoesVencidas && `${n.anotacoesVencidas} ${n.anotacoesVencidas === 1 ? 'anotação vencida' : 'anotações vencidas'}`, n.retestesVencidos && `${n.retestesVencidos} ${n.retestesVencidos === 1 ? 'reteste vencido' : 'retestes vencidos'}`].filter(Boolean);
        return { tipo: 'reteste', motivo: `Você tem ${partes.join(' e ')}.` };
    }
    if ((n.cadernoAberto >= LIMITES.caderno || n.errosCerteza3d >= LIMITES.errosCerteza3d) && !repetido('erros')) {
        return { tipo: 'erros', motivo: n.cadernoAberto >= LIMITES.caderno
            ? `O Caderno tem ${n.cadernoAberto} erros em aberto (o limite é ${LIMITES.caderno}).`
            : `${n.errosCerteza3d} erros com certeza nos últimos 3 dias (o limite é ${LIMITES.errosCerteza3d}).` };
    }
    return { tipo: 'novo', motivo: 'Nada acumulado acima dos limites: dia de avançar.' };
}

// ---------- o dia de hoje (sugerido + escolhido), guardado ----------
function tiposAnteriores(hoje) {
    const log = ler(CHAVE_LOG, []);
    return [1, 2].map((i) => { const d = diaAnterior(hoje, i); const r = log.find((x) => x.dia === d); return r ? (r.escolhido || r.sugerido) : null; });
}
// Calcula (ou lê) o tipo de hoje. A sugestão é fixada na primeira vez que o dia abre, para não mudar
// no meio do dia enquanto a pessoa faz os passos; ela só muda se a pessoa trocar.
export function tipoDeHoje(numeros, agora = new Date()) {
    const hoje = diaLocal(agora);
    const salvo = ler(CHAVE_DIA, null);
    if (salvo && salvo.dia === hoje && TIPOS[salvo.sugerido]) {
        return { tipo: TIPOS[salvo.escolhido] ? salvo.escolhido : salvo.sugerido, sugerido: salvo.sugerido, motivo: salvo.motivo, trocado: Boolean(salvo.escolhido && salvo.escolhido !== salvo.sugerido) };
    }
    const s = sugerirTipo(numeros, { agora, anteriores: tiposAnteriores(hoje) });
    gravar(CHAVE_DIA, { dia: hoje, sugerido: s.tipo, escolhido: null, motivo: s.motivo });
    registrar(hoje, { sugerido: s.tipo, escolhido: null, motivo: s.motivo, numeros });
    return { tipo: s.tipo, sugerido: s.tipo, motivo: s.motivo, trocado: false };
}
export function trocarTipo(tipo, agora = new Date()) {
    if (!TIPOS[tipo]) return;
    const hoje = diaLocal(agora);
    const salvo = ler(CHAVE_DIA, null) || { dia: hoje, sugerido: tipo, motivo: '' };
    salvo.dia = hoje; salvo.escolhido = tipo;
    gravar(CHAVE_DIA, salvo);
    registrar(hoje, { escolhido: tipo });
}
function registrar(dia, dados) {
    const log = ler(CHAVE_LOG, []);
    const i = log.findIndex((x) => x.dia === dia);
    if (i >= 0) log[i] = { ...log[i], ...dados }; else log.push({ dia, ...dados });
    gravar(CHAVE_LOG, log.slice(-120));
}
// Medição (pedido da Sala de Aula): o fechamento grava os números do dia junto do tipo
export function registrarResultadoDoDia(resultado, agora = new Date()) { registrar(diaLocal(agora), { resultado }); }
export function lerLogDoDia() { return ler(CHAVE_LOG, []); }

// ---------- passos marcados à mão (por dia; o app soma os automáticos na hora de mostrar) ----------
export function feitosAMao(agora = new Date()) {
    const r = ler(CHAVE_FEITOS, null);
    return new Set(r && r.dia === diaLocal(agora) && Array.isArray(r.feitos) ? r.feitos : []);
}
export function alternarFeito(id, agora = new Date()) {
    const f = feitosAMao(agora);
    if (f.has(id)) f.delete(id); else f.add(id);
    gravar(CHAVE_FEITOS, { dia: diaLocal(agora), feitos: [...f] });
}
export function marcarFeito(id, agora = new Date()) {
    const f = feitosAMao(agora);
    if (f.has(id)) return;
    f.add(id);
    gravar(CHAVE_FEITOS, { dia: diaLocal(agora), feitos: [...f] });
}

// Junta os marcados à mão e os automáticos. auto: { id: true/false } calculado por quem chama (app.js).
// Devolve [{ ...passo, feito, auto }] e o índice do próximo passo.
export function situacaoDoDia(tipo, auto = {}, agora = new Date()) {
    const mao = feitosAMao(agora);
    const passos = passosDoTipo(tipo).map((p) => ({ ...p, feito: mao.has(p.id) || Boolean(auto[p.id]), auto: Boolean(auto[p.id]) }));
    const proximo = passos.findIndex((p) => !p.feito);
    return { passos, proximo, feitos: passos.filter((p) => p.feito).length };
}

// Projeção da semana para o "Meu plano": só o calendário dá para prever (o resto depende dos números do dia)
export function tipoProjetado(data) {
    const dow = data.getDay();
    return dow === 0 ? 'leve' : dow === 6 ? 'simulado' : 'novo';
}
