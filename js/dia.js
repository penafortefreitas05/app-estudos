import { icone } from './icones.js';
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
export const LIMITES = { caderno: 15, errosCerteza3d: 5, retestes: 1, horasLeve: 0.5 }; // v258: anotações saíram (lote de 3 por dia em anotacoes.js)

export const TIPOS = {
    novo: { nome: 'Assunto novo', dia: 'dia de assunto novo', ic: '📗', svg: 'livro', resumo: 'aprender um assunto e treinar com questões novas' },
    erros: { nome: 'Erros', dia: 'dia de erros', ic: '🩹', svg: 'caderno', resumo: 'corrigir o que você errou, dizendo a causa' },
    reteste: { nome: 'Reteste', dia: 'dia de reteste', ic: '🔁', svg: 'repetir', resumo: 'puxar da memória o que já estudou' },
    simulado: { nome: 'Simulado', dia: 'dia de simulado', ic: '⏱️', svg: 'relogio', resumo: 'prova com tempo e análise dos erros' },
    leve: { nome: 'Dia leve', dia: 'dia leve', ic: '🌿', svg: 'folha', resumo: 'só o essencial: revisão e 1 cartão' }
};
// v260 (acabamento premium): ícone de traço com a cor do tipo, no lugar do emoji (ic fica para textos simples)
export function icTipo(tipo) { const t = TIPOS[tipo] || TIPOS.novo; return `<span class="ic-tipo ic-tipo-${TIPOS[tipo] ? tipo : 'novo'}" aria-hidden="true">${icone(t.svg)}</span>`; }
export const ORDEM_TIPOS = ['novo', 'erros', 'reteste', 'simulado', 'leve'];

// v255 (02/12, escolha do Nathan: "modelo fixo + números"): a semana tem um modelo que dá para ver com
// antecedência. Os números só trocam um dia de ASSUNTO NOVO quando algo passa do limite, e um dia de erros
// ou de reteste vira assunto novo quando não há nada para fazer nele. getDay(): 0 = domingo.
export const MODELO_SEMANA = { 1: 'novo', 2: 'erros', 3: 'novo', 4: 'reteste', 5: 'novo', 6: 'simulado', 0: 'leve' };
export const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const CURTO_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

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
        { id: 'anotacoes', titulo: 'Revisar as anotações do dia', ajuda: 'O lote de hoje (até 3). Responda de cabeça antes de abrir cada resumo.' },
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
// Questões travadas (v255): errou 3 vezes, saem da revisão e o assunto entra no "Reestudar".
// Nos dias de assunto novo e de erros, reestudar vira o passo 2.
export function passosDoTipo(tipo, reestudar = null, anotacoes = null) {
    const miolo = [...(MIOLO[tipo] || MIOLO.novo)];
    // v258: o lote de anotações do dia (até 3) é um passo curto de todo dia, logo depois do Revisar hoje.
    // No dia de reteste ele já está no miolo; no dia leve fica de fora.
    if (anotacoes && anotacoes.lote > 0 && tipo !== 'reteste' && tipo !== 'leve') {
        miolo.unshift({ id: 'anotacoes', titulo: `Revisar ${anotacoes.lote === 1 ? 'a anotação' : `as ${anotacoes.lote} anotações`} do dia`, ajuda: 'Responda de cabeça antes de abrir cada resumo.' });
    }
    if (reestudar && reestudar.n > 0 && (tipo === 'novo' || tipo === 'erros')) {
        miolo.splice(miolo[0] && miolo[0].id === 'anotacoes' ? 1 : 0, 0, { id: 'reestudar', titulo: 'Reestudar o assunto travado', ajuda: `${reestudar.assunto}: ${reestudar.nAssunto} ${reestudar.nAssunto === 1 ? 'questão errada' : 'questões erradas'} 3 vezes. Leia os cartões e toque em "Estudei".` });
    }
    return [ESPINHA_INICIO, ...miolo, ESPINHA_FIM];
}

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
    let cadernoAberto = 0, errosCerteza3d = 0, travadas = 0;
    const limite3d = agora - 3 * 86400000;
    Object.values(historico || {}).forEach((h) => {
        if (!h || h.excluidaRevisao) return;
        const errou = h.ultimaResposta === 'errado';
        if (h.travada) travadas++;
        else if (errou && (h.erros || 0) > 0) cadernoAberto++; // travadas vão para o Reestudar, não pesam no Caderno
        if (errou && h.ultimaConfianca === 'certeza' && Number(h.ultimaData) >= limite3d) errosCerteza3d++;
    });
    return { cadernoAberto, errosCerteza3d, travadas, retestesVencidos: Number(retestesVencidos) || 0, anotacoesVencidas: Number(anotacoesVencidas) || 0, horas: Number(horas) || 0 };
}

// ---------- a regra (v255: modelo da semana + números) ----------
// Devolve { tipo, motivo }. Domingo e perfil ≤ 30 min: leve. Sábado: simulado. Nos outros dias vale o
// modelo da semana; os números só trocam o dia de assunto novo (reteste antes de erros) quando passam do
// limite; dia de erros ou de reteste sem nada para fazer vira assunto novo.
// Trava: o mesmo tipo (fora "novo") não é sugerido 3 dias seguidos.
export function sugerirTipo(n, { agora = new Date(), anteriores = [] } = {}) {
    const dow = (agora instanceof Date ? agora : new Date(agora)).getDay();
    const repetido = (t) => anteriores.length >= 2 && anteriores.slice(0, 2).every((x) => x === t);
    const nome = NOMES_DIA[dow];
    if (dow === 0) return { tipo: 'leve', motivo: 'Domingo: dia leve, para descansar sem parar.' };
    if (n.horas && n.horas <= LIMITES.horasLeve) return { tipo: 'leve', motivo: `Seu perfil diz ${Math.round(n.horas * 60)} min por dia: dia leve.` };
    if (dow === 6) return { tipo: 'simulado', motivo: 'Sábado: dia de simulado, pela sua semana.' };
    // v258: só reteste do app vencido troca um dia de assunto novo por reteste. As anotações entram como
    // passo curto de todo dia (lote de 3) e não tomam mais o dia inteiro.
    const temReteste = n.retestesVencidos >= LIMITES.retestes;
    const temAlgumReteste = n.retestesVencidos > 0 || n.anotacoesVencidas > 0;
    const temErros = n.cadernoAberto >= LIMITES.caderno || n.errosCerteza3d >= LIMITES.errosCerteza3d;
    const partesReteste = () => [n.anotacoesVencidas && `${n.anotacoesVencidas} ${n.anotacoesVencidas === 1 ? 'anotação vencida' : 'anotações vencidas'}`, n.retestesVencidos && `${n.retestesVencidos} ${n.retestesVencidos === 1 ? 'reteste vencido' : 'retestes vencidos'}`].filter(Boolean).join(' e ');
    const base = MODELO_SEMANA[dow];
    if (base === 'reteste') {
        if (temAlgumReteste) return { tipo: 'reteste', motivo: `${nome}: dia de reteste, pela sua semana (${partesReteste()}).` };
        return { tipo: 'novo', motivo: `${nome} seria reteste, mas não há anotação nem reteste vencido: dia de avançar.` };
    }
    if (base === 'erros') {
        if (n.cadernoAberto > 0 || n.errosCerteza3d > 0 || (n.travadas || 0) > 0) return { tipo: 'erros', motivo: `${nome}: dia de erros, pela sua semana (Caderno com ${n.cadernoAberto} em aberto).` };
        return { tipo: 'novo', motivo: `${nome} seria dia de erros, mas o Caderno está zerado: dia de avançar.` };
    }
    // base 'novo'
    if (temReteste && !repetido('reteste')) return { tipo: 'reteste', motivo: `${nome} seria assunto novo, mas você tem ${partesReteste()}.` };
    if (temErros && !repetido('erros')) {
        return { tipo: 'erros', motivo: n.cadernoAberto >= LIMITES.caderno
            ? `${nome} seria assunto novo, mas o Caderno tem ${n.cadernoAberto} erros em aberto (o limite é ${LIMITES.caderno}).`
            : `${nome} seria assunto novo, mas foram ${n.errosCerteza3d} erros com certeza em 3 dias (o limite é ${LIMITES.errosCerteza3d}).` };
    }
    return { tipo: 'novo', motivo: `${nome}: dia de assunto novo, pela sua semana.` };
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
// v255: o dia de ontem ficou pela metade (ou o app nem abriu)? Devolve { tipo, dia, motivo } ou null.
// Só pergunta uma vez por dia; a resposta fica em CHAVE_DIA.pendencia ('manter' | 'seguir').
export function pendenciaDeOntem(agora = new Date()) {
    const hoje = diaLocal(agora);
    const salvo = ler(CHAVE_DIA, null);
    if (salvo && salvo.dia === hoje && salvo.pendencia) return null;
    const log = ler(CHAVE_LOG, []);
    const ontem = diaAnterior(hoje, 1);
    if (!log.some((x) => x.dia <= ontem)) return null; // começou a usar hoje: nada pendente
    const r = log.find((x) => x.dia === ontem);
    const dOntem = new Date(`${ontem}T12:00:00`);
    const tipo = r ? (r.escolhido || r.sugerido) : MODELO_SEMANA[dOntem.getDay()];
    if (!TIPOS[tipo] || tipo === 'leve') return null;
    if (r && r.progresso && r.progresso.miolo) return null;
    const motivo = r ? 'ficou pela metade' : 'ficou sem estudo';
    return { tipo, dia: ontem, nomeDia: NOMES_DIA[dOntem.getDay()], motivo };
}
export function decidirPendencia(decisao, tipoOntem, agora = new Date()) {
    const hoje = diaLocal(agora);
    const salvo = ler(CHAVE_DIA, null) || { dia: hoje, sugerido: tipoOntem, motivo: '' };
    salvo.dia = hoje; salvo.pendencia = decisao;
    gravar(CHAVE_DIA, salvo);
    registrar(hoje, { pendencia: decisao });
    if (decisao === 'manter') trocarTipo(tipoOntem, agora);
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

// Junta os marcados à mão e os automáticos. auto: { id: true/false } calculado por quem chama (app.js);
// auto.__reestudar = { n, assunto, nAssunto } quando há questões travadas (v255).
// Devolve [{ ...passo, feito, auto }] e o índice do próximo passo. Grava o progresso de hoje no registro
// dos dias (v255), para o app saber amanhã se o dia ficou pela metade.
export function situacaoDoDia(tipo, auto = {}, agora = new Date()) {
    const mao = feitosAMao(agora);
    const passos = passosDoTipo(tipo, auto && auto.__reestudar, auto && auto.__anotacoes).map((p) => ({ ...p, feito: mao.has(p.id) || Boolean(auto[p.id]), auto: Boolean(auto[p.id]) }));
    const proximo = passos.findIndex((p) => !p.feito);
    const feitos = passos.filter((p) => p.feito).length;
    const miolo = passos.filter((p) => p.id !== 'revisar' && p.id !== 'fechamento').every((p) => p.feito);
    const hoje = diaLocal(agora);
    const log = ler(CHAVE_LOG, []);
    const r = log.find((x) => x.dia === hoje);
    const novo = { tipo, feitos, total: passos.length, miolo };
    if (r && JSON.stringify(r.progresso) !== JSON.stringify(novo)) registrar(hoje, { progresso: novo });
    return { passos, proximo, feitos };
}

// Projeção (v255): os dias da semana atual (segunda a domingo) e das próximas semanas.
// Passado: o que o registro diz (tipo e se o miolo foi feito). Hoje: o tipo de hoje. Futuro: o modelo.
// Devolve [{ dia, dow, tipo, quando: 'passado'|'hoje'|'futuro', estado: 'feito'|'metade'|'sem'|null }]
export function diasDoPlano(tipoHojeAtual, semanas = 1, agora = new Date()) {
    const hoje = diaLocal(agora);
    const d0 = new Date(`${hoje}T12:00:00`);
    const recuo = (d0.getDay() + 6) % 7; // segunda = 0
    d0.setDate(d0.getDate() - recuo);
    const log = ler(CHAVE_LOG, []);
    const dias = [];
    for (let i = 0; i < 7 * semanas; i++) {
        const d = new Date(d0); d.setDate(d0.getDate() + i);
        const dia = diaLocal(d), dow = d.getDay();
        if (dia < hoje) {
            const r = log.find((x) => x.dia === dia);
            const tipo = r ? (r.escolhido || r.sugerido) : MODELO_SEMANA[dow];
            const estado = !r ? 'sem' : r.progresso && r.progresso.miolo ? 'feito' : r.progresso && r.progresso.feitos > 0 ? 'metade' : 'sem';
            dias.push({ dia, dow, tipo: TIPOS[tipo] ? tipo : MODELO_SEMANA[dow], quando: 'passado', estado, registrado: Boolean(r) });
        } else if (dia === hoje) {
            dias.push({ dia, dow, tipo: tipoHojeAtual, quando: 'hoje', estado: null });
        } else {
            dias.push({ dia, dow, tipo: MODELO_SEMANA[dow], quando: 'futuro', estado: null });
        }
    }
    return dias;
}
