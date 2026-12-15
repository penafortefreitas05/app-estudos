// ============================================================
// js/bloco-tela.js - Tela "Bloco do dia" (FocoPro)
// ============================================================
// Desenho de 21/11/2026 (claude/01-metodo/trilha-bloco-do-dia-desenho-21-11.md). Uma tela só com:
//   1. Revisar hoje: retestes (assunto + data) e a fila de questões.
//   2. Bloco ativo: o assunto do dia (1 novo por dia) e como sair dele ("Ver tudo").
//   3. Sequência do dia: escolher o bloco, caderno de erros, rever, questões novas, fechamento.
// A tela não decide nada sozinha: quem muda filtros, abre o Caderno ou o Aprender é o app.js (callbacks).

import { esc } from './ui.js';
import { icone } from './icones.js';
import {
    TETO_ERROS_BLOCO, diaDeHoje, somarDiasData, formatarDiaBR, dataValida,
    resumoDoBloco, retestesDoDia, criarReteste
} from './bloco.js';
import { TIPOS, ORDEM_TIPOS, icTipo, situacaoDoDia, alternarFeito, marcarFeito, pendenciaDeOntem, decidirPendencia, diasDoPlano, CURTO_DIA, NOMES_DIA, MODELO_SEMANA } from './dia.js';
import { semAcento, diaLocal, somarDias } from './util.js';
import { lerCache, montarDias, precisaRefazer, resumir, medidasParaIA, marcaDe } from './relatorios.js';
import { regra3, estadosPorChave, ESTADOS } from './progressao.js';
import { lerCausas } from './causas-erro.js';
import { assuntosComCartoes, abrirLeitura } from './leitura.js';
import { cartoesDeHoje, lerMemoria, LIMITE_HOJE } from './memoria-cartoes.js';
import { misturadasDeHoje, progressoMisturadas } from './misturadas.js';
import { montarAgora, pacoteAgoraIA, aplicarOrdem, lerAgoraIA, guardarAgoraIA, guardarUltimoAgora } from './agora.js';
import { pedirLeituraIA } from './supabase.js';
import { itensQueVoltam, MATERIA_DA_AREA } from './lab/itens-prova.js';
import { provaDoPeriodo } from './medidas.js';
import { lerRetratos } from './retrato.js';
import { calcularEquilibrio, atrasadas as listarAtrasadas, razaoTexto } from './equilibrio.js';
import { MODELOS } from './modelo-prova.js';
import { quedasValendo, treinoDaQueda, nomeCurto } from './regra-simulado.js';
import { ehEstudado } from './assuntos-estudados.js';


// ctx: {
//   assuntos: () => [{ materia, assunto, nQuestoes, nCartoes }],
//   bloco: () => {materia, assunto} | null,  questoes: () => [], historico: () => ({}),
//   retestes: () => [], filaDeHoje: () => número de questões vencidas,
//   aoEscolher(materia, assunto), aoVerTudo(), aoSalvarReteste(r), aoFeitoReteste(r), aoApagarReteste(r),
//   aoAbrirRevisao(), aoCaderno(bloco), aoRever(bloco), aoPraticar(bloco)
// }
// Protocolo FocoPro, Regra 2 (12/12): matérias atrasadas pelo peso da prova, para puxar o assunto do dia
function atrasadasPelaProva() {
    try {
        const dias = montarDias(lerCache(null), lerRetratos());
        return listarAtrasadas(calcularEquilibrio({ dias, pesos: MODELOS.ti.pesos, hoje: diaDeHoje() }));
    } catch (e) { return []; }
}

// Protocolo FocoPro, Regra 3 (v279): avançar ou repetir, por assunto
function dadosRegra3(ctx) {
    try {
        const cache = lerCache(null);
        const dias = montarDias(cache, lerRetratos());
        return { r: regra3({ dias, questoes: ctx.questoes(), historico: ctx.historico(), causas: lerCausas() }), velho: precisaRefazer(cache) };
    } catch (e) { return { r: { lista: [], contagem: {} }, velho: true }; }
}

export function abrirBlocoDoDia(ctx) {
    if (document.querySelector('.bd-tela')) return;
    const focoAntes = document.activeElement;
    const el = document.createElement('div');
    el.className = 'ce-tela bd-tela';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'bd-titulo');
    el.innerHTML = `
        <header class="ce-topo">
            <div>
                <h2 id="bd-titulo" class="ce-titulo">${icone('alvo', 'ic-azul')}Bloco do dia</h2>
                <p class="ce-sub" aria-live="polite">O plano de hoje: o tipo do dia e os passos, na ordem.</p>
            </div>
            <button type="button" class="ce-sair" data-bd="fechar" aria-label="Fechar o bloco do dia">${icone('fechar')}</button>
        </header>
        <div class="ce-corpo bd-corpo"></div>`;
    document.body.appendChild(el);
    const corpo = el.querySelector('.bd-corpo');
    let novoReteste = { materia: '', assunto: '', data: somarDiasData(diaDeHoje(), 3) };
    let formAberto = false;

    function fechar() {
        document.removeEventListener('keydown', aoTeclar, true);
        el.remove();
        if (focoAntes && focoAntes.focus && document.contains(focoAntes)) focoAntes.focus({ preventScroll: true });
    }
    function aoTeclar(e) {
        if (e.key === 'Escape' && !document.querySelector('.sa-overlay')) { e.preventDefault(); e.stopPropagation(); fechar(); }
    }
    document.addEventListener('keydown', aoTeclar, true);

    // ----- Seletor de assunto (folha com busca; reaproveita o visual do seletor do app) -----
    function escolherAssunto(aoEscolher) {
        if (document.querySelector('.sa-overlay')) return;
        const lista = ctx.assuntos();
        let busca = '';
        const ov = document.createElement('div');
        ov.className = 'sa-overlay';
        ov.innerHTML = `
            <div class="sa-folha" role="dialog" aria-modal="true" aria-label="Escolher assunto">
                <div class="sa-topo">
                    <input type="search" class="sa-busca" placeholder="Buscar assunto..." aria-label="Buscar assunto" autocomplete="off" enterkeyhint="search">
                    <button type="button" class="sa-fechar" data-sa="fechar" aria-label="Fechar">${icone('fechar')}</button>
                </div>
                <div class="sa-lista"></div>
            </div>`;
        const caixa = ov.querySelector('.sa-lista');
        const atr = atrasadasPelaProva();
        const posAtr = new Map(atr.map((m, i) => [m.materia, i]));
        const est3 = estadosPorChave(dadosRegra3(ctx).r);
        const tag3 = (a) => { const e = est3[`${a.materia}|${a.assunto}`]; return e ? `<span class="sa-r3 sa-r3-${e}">${esc(ESTADOS[e].curto)}</span>` : ''; };
        function desenhar() {
            const termo = semAcento(busca).trim();
            const casam = lista.filter((a) => !termo || semAcento(a.assunto).includes(termo) || semAcento(a.materia).includes(termo));
            const grupos = new Map();
            casam.forEach((a) => { if (!grupos.has(a.materia)) grupos.set(a.materia, []); grupos.get(a.materia).push(a); });
            // atrasadas pelo peso da prova vêm primeiro, na ordem de prioridade; o resto fica como estava
            const ordem = [...grupos.entries()].sort(([a], [b]) => (posAtr.has(a) ? posAtr.get(a) : 99) - (posAtr.has(b) ? posAtr.get(b) : 99));
            caixa.innerHTML = ordem.map(([mat, itens]) =>
                `<p class="sa-grupo${posAtr.has(mat) ? ' sa-grupo-atrasada' : ''}">${esc(mat)}${posAtr.has(mat) ? `<span class="sa-atrasada"> · atrasada na prova (${razaoTexto(atr[posAtr.get(mat)].razao)})</span>` : ''}</p>` + itens.map((a) =>
                    `<button type="button" class="sa-item" data-materia="${esc(a.materia)}" data-assunto="${esc(a.assunto)}">${esc(a.assunto)}${tag3(a)}<span class="bd-n"> · ${a.nQuestoes} ${a.nQuestoes === 1 ? 'questão' : 'questões'}${a.nCartoes ? `, ${a.nCartoes} ${a.nCartoes === 1 ? 'cartão' : 'cartões'}` : ''}</span></button>`).join('')
            ).join('') || '<p class="sa-vazio">Nenhum assunto com esse texto.</p>';
        }
        function sair() { ov.remove(); }
        ov.addEventListener('click', (e) => {
            if (e.target === ov) return sair();
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.sa === 'fechar') return sair();
            if (b.dataset.assunto !== undefined) { sair(); aoEscolher(b.dataset.materia, b.dataset.assunto); }
        });
        ov.querySelector('.sa-busca').addEventListener('input', (e) => { busca = e.target.value; desenhar(); });
        ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); sair(); } }, true);
        document.body.appendChild(ov);
        desenhar();
        ov.querySelector('.sa-busca').focus({ preventScroll: true });
    }

    // ----- Partes da tela -----
    function htmlRetestes() {
        const hoje = diaDeHoje();
        const d = retestesDoDia(ctx.retestes(), hoje);
        const linha = (r, tipo) => `
            <div class="bd-reteste ${tipo}">
                <div class="bd-reteste-txt"><b>${esc(r.assunto)}</b><span>${esc(r.materia)} · ${tipo === 'atrasado' ? 'atrasado, era ' : (tipo === 'hoje' ? 'hoje, ' : 'em ')}${formatarDiaBR(r.data)}${r.pendente ? ' · aguardando sinal' : ''}</span></div>
                <div class="bd-reteste-acoes">
                    <button type="button" class="ce-btn principal" data-bd="abrir-reteste" data-id="${esc(r.id)}">Abrir bloco</button>
                    <button type="button" class="ce-btn" data-bd="feito-reteste" data-id="${esc(r.id)}">Feito</button>
                    <button type="button" class="ce-btn" data-bd="apagar-reteste" data-id="${esc(r.id)}" aria-label="Apagar o reteste de ${esc(r.assunto)}" title="Apagar">${icone('fechar')}</button>
                </div>
            </div>`;
        const vencidos = d.atrasados.length + d.hoje.length;
        const fila = Number(ctx.filaDeHoje()) || 0;
        const partes = [
            ...d.atrasados.map((r) => linha(r, 'atrasado')),
            ...d.hoje.map((r) => linha(r, 'hoje'))
        ];
        const proximos = d.proximos.length
            ? `<p class="bd-sub">Próximos 7 dias</p>${d.proximos.map((r) => linha(r, 'proximo')).join('')}` : '';
        const vazio = !partes.length ? '<p class="bd-vazio">Nenhum reteste para hoje.</p>' : '';
        const form = formAberto ? `
            <div class="bd-form">
                <button type="button" class="ce-btn" data-bd="escolher-reteste">${novoReteste.assunto ? esc(novoReteste.assunto) : 'Escolher o assunto'}</button>
                <div class="bd-datas">
                    <button type="button" class="ce-chip${novoReteste.data === somarDiasData(hoje, 1) ? ' ativo' : ''}" data-bd="data" data-dias="1">Amanhã</button>
                    <button type="button" class="ce-chip${novoReteste.data === somarDiasData(hoje, 3) ? ' ativo' : ''}" data-bd="data" data-dias="3">Em 3 dias</button>
                    <button type="button" class="ce-chip${novoReteste.data === somarDiasData(hoje, 7) ? ' ativo' : ''}" data-bd="data" data-dias="7">Em 7 dias</button>
                    <input type="date" class="bd-data-input" value="${esc(novoReteste.data)}" min="${hoje}" aria-label="Data do reteste">
                </div>
                <div class="bd-form-acoes">
                    <button type="button" class="ce-btn principal" data-bd="salvar-reteste">Salvar reteste</button>
                    <button type="button" class="ce-btn" data-bd="cancelar-reteste">Cancelar</button>
                </div>
            </div>` : `<button type="button" class="ce-btn" data-bd="novo-reteste">+ Marcar reteste</button>`;
        return `
            <section class="bd-sec" aria-labelledby="bd-h-revisar">
                <h3 id="bd-h-revisar" class="bd-h">Revisar hoje e retestes</h3>
                <p class="bd-linha">${fila ? `<b>${fila}</b> ${fila === 1 ? 'questão vence' : 'questões vencem'} na fila de hoje` : 'Nenhuma questão vencida na fila de hoje'}${fila ? ` <button type="button" class="bd-link" data-bd="fila">Abrir a fila</button>` : ''}</p>
                <p class="bd-linha">${vencidos ? `<b>${vencidos}</b> ${vencidos === 1 ? 'reteste' : 'retestes'} para hoje ou atrasados` : 'Sem retestes vencidos'}</p>
                ${partes.join('')}${vazio}${proximos}
                ${form}
            </section>`;
    }

    function htmlBloco() {
        const b = ctx.bloco();
        if (!b) {
            return `
            <section class="bd-sec" aria-labelledby="bd-h-bloco">
                <h3 id="bd-h-bloco" class="bd-h">Bloco de hoje</h3>
                <p class="bd-linha">Você ainda não escolheu o assunto de hoje. O app mostra só ele no Caderno, no Aprender e nas questões.</p>
                ${(() => { const a = atrasadasPelaProva(); return a.length ? `<p class="bd-linha bd-prioridade">${icone('alvo')}<span>Pelo peso da prova, a prioridade é <b>${esc(a[0].materia)}</b> (${razaoTexto(a[0].razao)} do que a prova pede). As atrasadas aparecem primeiro na lista.</span></p>` : ''; })()}
                <button type="button" class="ce-btn principal" data-bd="escolher-bloco">Escolher o bloco</button>
            </section>`;
        }
        const r = resumoDoBloco(ctx.questoes(), ctx.historico(), b);
        // v253 (R2 da auditoria): bloco escolhido em outro dia não vale em silêncio
        const deOutroDia = b.dia && b.dia < diaDeHoje();
        return `
            <section class="bd-sec" aria-labelledby="bd-h-bloco">
                <h3 id="bd-h-bloco" class="bd-h">Assunto do bloco${b.suspenso ? ' (suspenso)' : ''}</h3>
                ${deOutroDia ? `<div class="bd-ontem"><p>Este assunto foi escolhido em <b>${formatarDiaBR(b.dia)}</b>. Continua nele hoje ou troca?</p><div class="bd-acoes"><button type="button" class="ce-btn principal" data-bd="continuar-bloco">Continuar hoje</button><button type="button" class="ce-btn" data-bd="escolher-bloco">Trocar</button></div></div>` : ''}
                <p class="bd-bloco-nome">${esc(b.assunto)}</p>
                <p class="bd-linha">${esc(b.materia)}</p>
                <p class="bd-linha"><b>${r.erros}</b> ${r.erros === 1 ? 'erro em aberto' : 'erros em aberto'}${r.erros > TETO_ERROS_BLOCO ? ` (começa pelos ${TETO_ERROS_BLOCO} primeiros)` : ''} · <b>${r.novas}</b> ${r.novas === 1 ? 'questão nova' : 'questões novas'} · ${r.total} no assunto</p>
                <div class="bd-acoes">
                    ${b.suspenso
        ? '<button type="button" class="ce-btn principal" data-bd="voltar">Voltar ao bloco</button>'
        : '<button type="button" class="ce-btn" data-bd="ver-tudo">Ver tudo</button>'}
                    <button type="button" class="ce-btn" data-bd="escolher-bloco">Trocar de bloco</button>
                    <button type="button" class="ce-btn" data-bd="encerrar">Encerrar bloco</button>
                </div>
            </section>`;
    }

    // v253: o tipo do dia (motor em js/dia.js) e os passos dele. Marcação: à mão ou automática (o app sabe).
    function htmlTipo() {
        const t = ctx.tipo();
        const info = TIPOS[t.tipo];
        const pend = pendenciaDeOntem();
        const htmlPend = pend && pend.tipo !== t.tipo ? `
                <div class="bd-ontem bd-pend"><p><b>${esc(pend.nomeDia)}</b> (${esc(TIPOS[pend.tipo].dia)}) ${esc(pend.motivo)}. Hoje você mantém a sequência ou segue a semana?</p>
                    <div class="bd-acoes"><button type="button" class="ce-btn principal" data-bd="pend" data-v="manter" data-tipo="${pend.tipo}">Manter: hoje ${esc(TIPOS[pend.tipo].nome.toLowerCase())}</button><button type="button" class="ce-btn" data-bd="pend" data-v="seguir" data-tipo="${pend.tipo}">Seguir: hoje ${esc(info.nome.toLowerCase())}</button></div></div>` : '';
        return `
            <section class="bd-sec bd-tipo" aria-labelledby="bd-h-tipo">${htmlPend}
                <p class="bd-tipo-rot">Hoje é dia de</p>
                <h3 id="bd-h-tipo" class="bd-tipo-nome">${icTipo(t.tipo)} ${esc(info.nome)}</h3>
                <p class="bd-linha">${esc(info.resumo[0].toUpperCase() + info.resumo.slice(1))}.</p>
                <p class="bd-tipo-motivo">${t.trocado ? `Você trocou. O app tinha sugerido <b>${esc(TIPOS[t.sugerido].nome)}</b>: ${esc(t.motivo)}` : `Por quê: ${esc(t.motivo)}`}</p>
                <details class="bd-trocar"><summary>Trocar o tipo de hoje</summary>
                    <div class="bd-trocar-op">${ORDEM_TIPOS.map((k) => `<button type="button" class="ce-chip${k === t.tipo ? ' ativo' : ''}" data-bd="tipo" data-tipo="${k}" aria-pressed="${k === t.tipo}">${icTipo(k)} ${esc(TIPOS[k].nome)}</button>`).join('')}</div>
                </details>
            </section>`;
    }

    const PRECISA_BLOCO = new Set(['erros-bloco', 'rever', 'questoes']);

    // v255: questões travadas (3 erros) -> reestudar o assunto
    function htmlReestudar() {
        const lista = ctx.reestudar ? ctx.reestudar() : [];
        if (!lista.length) return '';
        const total = lista.reduce((a, x) => a + x.n, 0);
        return `
            <section class="bd-sec bd-reest" aria-labelledby="bd-h-reest">
                <h3 id="bd-h-reest" class="bd-h"><span class="bd-h-ic">${icone('cadeado')}</span>Reestudar · ${total} ${total === 1 ? 'questão travada' : 'questões travadas'}</h3>
                <p class="bd-linha">Erradas 3 vezes, saíram da revisão. Estude o assunto (cartões ou Aprendi) e elas voltam sozinhas para a revisão. Estudou fora do app? Toque em "Estudei".</p>
                <ul class="bd-reest-lista">${lista.slice(0, 6).map((x, i) => `
                    <li><div><b>${esc(x.assunto)}</b><span>${esc(x.materia)} · ${x.n} ${x.n === 1 ? 'questão' : 'questões'}</span></div>
                        <div class="bd-acoes bd-acoes-mini"><button type="button" class="bd-mini" data-bd="reestudar-ir" data-i="${i}" aria-label="Ler ${esc(x.assunto)} no Aprender">${icone('livro')}Ler</button><button type="button" class="bd-mini principal" data-bd="reestudar-ok" data-i="${i}">${icone('certo')}Estudei</button></div></li>`).join('')}
                </ul>
                ${lista.length > 6 ? `<p class="bd-linha">E mais ${lista.length - 6} ${lista.length - 6 === 1 ? 'assunto' : 'assuntos'}.</p>` : ''}
            </section>`;
    }

    // v255: a semana (modelo fixo + números) e as próximas 3 semanas
    const CURTO_TIPO = { novo: 'Novo', erros: 'Erros', reteste: 'Reteste', simulado: 'Simul.', leve: 'Leve' };
    const MARCA = { feito: ['✓', 'feito'], metade: ['½', 'pela metade'], sem: ['–', 'sem estudo'] };
    function celula(d) {
        const info = TIPOS[d.tipo];
        const m = d.quando === 'passado' ? MARCA[d.estado] || MARCA.sem : null;
        const rot = `${NOMES_DIA[d.dow]}: ${info.dia}${m ? `, ${m[1]}` : d.quando === 'hoje' ? ', hoje' : ''}`;
        return `<li class="bd-sem-dia ${d.quando}${d.estado ? ' ' + d.estado : ''}" aria-label="${esc(rot)}"><span class="bd-sem-nome">${d.quando === 'hoje' ? 'hoje' : CURTO_DIA[d.dow]}</span><span class="bd-sem-ic">${icTipo(d.tipo)}</span><span class="bd-sem-tipo">${esc(CURTO_TIPO[d.tipo] || info.nome)}</span><span class="bd-sem-marca" aria-hidden="true">${m ? m[0] : d.quando === 'hoje' ? '●' : ''}</span></li>`;
    }
    function htmlSemana() {
        const dias = diasDoPlano(ctx.tipo().tipo, 4);
        const semana = dias.slice(0, 7);
        const futuras = [1, 2, 3].map((k) => dias.slice(7 * k, 7 * k + 7));
        const fmt = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
        const modelo = [1, 2, 3, 4, 5, 6, 0].map((d) => `${CURTO_DIA[d]} ${TIPOS[MODELO_SEMANA[d]].nome.toLowerCase()}`).join(' · ');
        return `
            <section class="bd-sec bd-semana" aria-labelledby="bd-h-sem">
                <h3 id="bd-h-sem" class="bd-h">Minha semana</h3>
                <ol class="bd-sem-grade">${semana.map(celula).join('')}</ol>
                <p class="bd-sem-leg">✓ feito · ½ pela metade · – sem estudo</p>
                <details class="bd-sem-mais"><summary>Ver as próximas 3 semanas</summary>
                    ${futuras.map((s) => `<p class="bd-sem-rot">Semana de ${fmt(s[0].dia)} a ${fmt(s[6].dia)}</p><ol class="bd-sem-grade">${s.map(celula).join('')}</ol>`).join('')}
                    <p class="bd-linha">O modelo: ${esc(modelo)}.</p>
                    <p class="bd-linha">Os próximos dias seguem o modelo. No dia, o app olha os seus números: se o Caderno ou as anotações passarem do limite, um dia de assunto novo vira dia de erros ou de reteste. Se um dia ficar pela metade, no dia seguinte ele pergunta se você mantém a sequência.</p>
                </details>
            </section>`;
    }

    // v282: "Agora", o que fazer em seguida com o botão que leva até lá (js/agora.js). O código escolhe; offline.
    let agoraLista = [];
    function estadoDoAgora() {
        const t = ctx.tipo();
        const b = ctx.bloco();
        const sit = situacaoDoDia(t.tipo, ctx.auto(t.tipo));
        const p = sit.proximo >= 0 ? sit.passos[sit.proximo] : null;
        let proximoPasso = null;
        if (p && p.id !== 'revisar') {
            const acao = PRECISA_BLOCO.has(p.id) && !b ? ['escolher-bloco', 'Escolher o assunto'] : ACAO_PASSO[p.id];
            const MIN_PASSO = { cartao: 5, anotacoes: 10, rever: 20, questoes: 25, 'erros-bloco': 15, caderno: 15, refazer: 15, analise: 15, reestudar: 15, simulado: 60, fechamento: 2 };
            proximoPasso = { id: p.id, titulo: b && PRECISA_BLOCO.has(p.id) ? `${p.titulo}: ${b.assunto}` : p.titulo, acao: acao ? acao[0] : null, botao: acao ? acao[1] : 'Ver o passo', minutos: MIN_PASSO[p.id] || 20 };
        }
        const mist = listaMisturadas();
        const r3 = dadosRegra3(ctx).r.lista;
        const posAtr = new Map(atrasadasPelaProva().map((m, i) => [m.materia, i]));
        const porAtr = (a, b2) => (posAtr.has(a.materia) ? posAtr.get(a.materia) : 99) - (posAtr.has(b2.materia) ? posAtr.get(b2.materia) : 99);
        const labVoltando = {};
        ['bd', 'tx', 'nf', 'es'].forEach((a) => { const n = itensQueVoltam(a, undefined, 99).length; if (n) { const k = a === 'es' ? 'es' : 'bd'; labVoltando[k] = (labVoltando[k] || 0) + n; } });
        const labPorMateria = {};
        Object.entries(MATERIA_DA_AREA).forEach(([a, m]) => { if (!labPorMateria[m]) labPorMateria[m] = a === 'es' ? 'es' : 'bd'; });
        let horas = 2; try { horas = Number(ctx.horas && ctx.horas()) || 2; } catch (e) { /* perfil */ }
        const hoje = new Date();
        return {
            hoje: diaLocal(), diaSemana: hoje.getDay(), horas,
            celular: typeof matchMedia === 'function' && matchMedia('(max-width: 720px)').matches,
            tipoDia: t.tipo, proximoPasso, passosFeitos: sit.feitos, passosTotal: sit.passos.length,
            fila: ctx.filaDeHoje(), cartoes: todosCartoes ? cartoesDeHoje(todosCartoes).total : 0,
            misturadas: mist.ids.length ? progressoMisturadas(mist, ctx.historico()) : { total: 0, feitas: 0 },
            teoria: r3.filter((x) => x.estado === 'teoria' || x.estado === 'debate').sort(porAtr),
            repetir: r3.filter((x) => x.estado === 'repete' && x.novas > 0).sort(porAtr),
            atrasadas: atrasadasPelaProva(), labVoltando, labPorMateria, regra3Lista: r3,
            provaDoMesFeita: provaDoPeriodo(diaLocal()).doMes,
            quedas: quedasDeHoje(),
        };
    }
    // v285: regra do simulado. Dias = nuvem + aparelho (o treino depois do simulado, de qualquer aparelho)
    function quedasDeHoje() {
        try {
            if (!ctx.simulados) return [];
            return quedasValendo(ctx.simulados() || [], montarDias(lerCache(null), lerRetratos()), diaLocal());
        } catch (e) { return []; }
    }
    const estadoHoras = () => { try { return String(Number(ctx.horas && ctx.horas()) || 2).replace('.', ','); } catch (e) { return '2'; } };
    function botaoAgora(o, i, principal) {
        const cl = `ce-btn${principal ? ' principal' : ''} bd-agora-btn`;
        if (o.acao.tipo === 'passo' && o.acao.bd) return `<button type="button" class="${cl}" data-bd="${o.acao.bd}">${esc(o.botao)}</button>`;
        if (o.acao.tipo === 'misturadas') return `<button type="button" class="${cl}" data-bd="misturadas">${esc(o.botao)}</button>`;
        if (o.acao.tipo === 'cartoes') return `<button type="button" class="${cl}" data-bd="cartoes-hoje">${esc(o.botao)}</button>`;
        return `<button type="button" class="${cl}" data-bd="agora-ir" data-i="${i}">${esc(o.botao)}</button>`;
    }
    // v283 (parte 2): a IA explica e pode reordenar, só entre as opções do app. Só quando ele pede (botão).
    const iaAgora = { carregando: false, erro: null, pacote: null, marca: null };
    function medidas7(hoje) {
        try {
            const dias = montarDias(lerCache(null), lerRetratos());
            const r = resumir(dias, somarDias(hoje, -7), somarDias(hoje, -1), hoje);
            const m = medidasParaIA(r, null, hoje);
            return m ? { inedita: m.inedita, retencao: m.retencao, certezaErro: m.certezaErro, prova: m.prova } : null;
        } catch (e) { return null; }
    }
    async function pedirAgoraIA() {
        if (!iaAgora.pacote || iaAgora.carregando) return;
        iaAgora.carregando = true; iaAgora.erro = null; desenhar();
        const r = await pedirLeituraIA(iaAgora.pacote);
        iaAgora.carregando = false;
        if (r && r.ok && r.texto) guardarAgoraIA(iaAgora.marca, iaAgora.pacote.de, r);
        else iaAgora.erro = (r && r.message) || 'A IA não respondeu agora. A lista do app continua valendo.';
        if (el.isConnected) desenhar();
    }
    function htmlIAAgora(ia) {
        if (ia) return `<p class="bd-agora-ia"><span class="bd-agora-ia-rot">${icone('ia')}Por que nesta ordem</span>${esc(ia.texto)}</p>`;
        if (iaAgora.carregando) return `<p class="bd-agora-ia carregando" role="status">${icone('ia')}A IA está lendo os seus números…</p>`;
        const erro = iaAgora.erro ? `<p class="bd-agora-ia-erro" role="alert">${esc(iaAgora.erro)}</p>` : '';
        if (navigator.onLine === false) return `${erro}<p class="bd-linha bd-agora-ia-off">Com internet, a IA explica esta ordem.</p>`;
        return `${erro}<button type="button" class="ce-btn bd-agora-ia-btn" data-bd="agora-ia">${icone('ia')}Por que nesta ordem? Perguntar à IA</button>`;
    }
    function htmlAgora() {
        let a, e;
        try { e = estadoDoAgora(); a = montarAgora(e); } catch (err) { return ''; }
        let ia = null;
        if (!a.tudoFeito) {
            try {
                iaAgora.pacote = pacoteAgoraIA(a, e, medidas7(e.hoje));
                iaAgora.marca = marcaDe(iaAgora.pacote);
                ia = lerAgoraIA(iaAgora.marca, e.hoje);
                if (ia) a = aplicarOrdem(a, ia.ordem);
            } catch (err) { /* sem IA: fica a ordem do app */ }
        }
        guardarUltimoAgora(e.hoje, a, ia ? ia.texto : '');
        agoraLista = [a.principal, ...a.extras].filter(Boolean);
        const cab = '<h3 id="bd-h-agora" class="bd-h">Agora</h3>';
        if (a.tudoFeito) {
            return `<section class="bd-sec bd-agora" aria-labelledby="bd-h-agora">${cab}<p class="bd-ok">${icone('certo')}Tudo o que o app tinha para hoje está feito. Descanse ou faça um extra leve.</p></section>`;
        }
        const p = a.principal;
        const extras = a.extras.map((o, i) => `<li class="bd-agora-extra"><div><b>${esc(o.titulo)}</b><span>${esc(o.porque)}${o.onde ? ` (${o.onde})` : ''}</span></div>${botaoAgora(o, i + 1, false)}</li>`).join('');
        return `
            <section class="bd-sec bd-agora" aria-labelledby="bd-h-agora">${cab}
                <div class="bd-agora-principal">
                    <p class="bd-agora-rot">Faça agora · cerca de ${p.minutos} min</p>
                    <p class="bd-agora-tit">${esc(p.titulo)}</p>
                    <p class="bd-agora-pq">${esc(p.porque)}</p>
                    ${botaoAgora(p, 0, true)}
                </div>
                ${htmlIAAgora(ia)}
                ${extras ? `<p class="bd-sem-rot">Depois, se der tempo</p><ul class="bd-agora-lista">${extras}</ul>` : ''}
                <p class="bd-linha bd-agora-rodape">${ia ? 'Opções escolhidas pelo app com os seus dados; a ordem foi ajustada pela IA, só entre elas.' : 'Escolhido pelos seus dados, na ordem do Protocolo: revisão de hoje, assunto do dia, misturadas, cartões.'} Somando, cerca de ${a.minutos} min (seu perfil: ${estadoHoras()} h por dia).</p>
            </section>`;
    }

    // v281 (Protocolo, passo 6): 10 questões de assuntos já estudados, misturadas, sem avisar o assunto
    function listaMisturadas() {
        try {
            return misturadasDeHoje({ questoes: ctx.questoes(), historico: ctx.historico(), bloco: ctx.bloco(), atrasadas: atrasadasPelaProva().map((m) => m.materia), estudado: (m, a) => ehEstudado(m, a) });
        } catch (e) { return { ids: [] }; }
    }
    function htmlMisturadas() {
        if (!ctx.aoMisturadas || !(ctx.questoes() || []).length) return '';
        const l = listaMisturadas();
        const cab = '<h3 id="bd-h-mist" class="bd-h">Misturadas do dia</h3>';
        if (!l.ids.length) {
            return `<section class="bd-sec bd-mist" aria-labelledby="bd-h-mist">${cab}
                <p class="bd-linha">Ainda não há questões novas nos assuntos que você já estudou. Elas aparecem conforme você estuda assuntos novos.</p></section>`;
        }
        const p = progressoMisturadas(l, ctx.historico());
        const origem = [l.ineditas ? `${l.ineditas} ${l.ineditas === 1 ? 'nova' : 'novas'}` : '', l.retencao ? `${l.retencao} que ${l.retencao === 1 ? 'voltou' : 'voltaram'} depois de 7 dias` : ''].filter(Boolean).join(' e ');
        return `
            <section class="bd-sec bd-mist${p.completo ? ' feita' : ''}" aria-labelledby="bd-h-mist">
                <div class="bd-seq-topo">${cab}<span class="bd-seq-conta">${p.feitas} de ${p.total}</span></div>
                <div class="bd-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.feitas}" aria-label="Misturadas feitas"><i style="width:${Math.round((p.feitas * 100) / p.total)}%"></i></div>
                <p class="bd-linha">${p.total} questões de ${l.assuntos} ${l.assuntos === 1 ? 'assunto' : 'assuntos'} que você já estudou (${origem}), embaralhadas e com as matérias atrasadas na prova primeiro. É o treino mais parecido com a prova: o assunto não é avisado.</p>
                ${p.completo
                    ? `<p class="bd-ok">${icone('certo')}Misturadas de hoje feitas.</p>`
                    : `<div class="bd-acoes"><button type="button" class="ce-btn principal" data-bd="misturadas">${icone('repetir')}${p.feitas ? `Continuar (faltam ${p.total - p.feitas})` : `Fazer as ${p.total} misturadas`}</button></div>`}
            </section>`;
    }

    // v280 (Aprender 3.0): cartões já lidos que venceram hoje, como pergunta (carregados depois de abrir)
    let todosCartoes = null;
    function htmlCartoesHoje() {
        if (!todosCartoes) return '';
        const memoria = lerMemoria();
        if (!Object.keys(memoria).length) return '';
        const { total } = cartoesDeHoje(todosCartoes, undefined, memoria);
        return `
            <section class="bd-sec bd-cartoes" aria-labelledby="bd-h-cartoes">
                <h3 id="bd-h-cartoes" class="bd-h">Cartões de hoje</h3>
                ${total
                    ? `<p class="bd-linha"><b>${total}</b> ${total === 1 ? 'cartão voltou' : 'cartões voltaram'} para você puxar da memória${total > LIMITE_HOJE ? ` (${LIMITE_HOJE} por vez, cerca de 5 minutos)` : ' (poucos minutos)'}. Tente lembrar antes de virar.</p>
                       <div class="bd-acoes"><button type="button" class="ce-btn principal" data-bd="cartoes-hoje">${icone('repetir')}Revisar ${Math.min(total, LIMITE_HOJE)} ${Math.min(total, LIMITE_HOJE) === 1 ? 'cartão' : 'cartões'}</button></div>`
                    : '<p class="bd-linha">Nenhum cartão para hoje. Os que você lê no Aprender voltam aqui como pergunta no dia certo.</p>'}
            </section>`;
    }

    // v279: Regra 3 do Protocolo (substitui o "Onde focar" da v255): os dados decidem avançar ou repetir
    let lista3 = [];
    function htmlRegra3() {
        const { r, velho } = dadosRegra3(ctx);
        const cab = '<h3 id="bd-h-focar" class="bd-h">Avançar ou repetir</h3>';
        if (velho && !r.lista.length) {
            return `<section class="bd-sec bd-focar" aria-labelledby="bd-h-focar">${cab}
                <p class="bd-linha">Para decidir por assunto, o app precisa ler o seu histórico na nuvem uma vez. Com internet, isso acontece sozinho ao abrir esta tela ou os Relatórios.</p></section>`;
        }
        if (!r.lista.length) {
            return `<section class="bd-sec bd-focar" aria-labelledby="bd-h-focar">${cab}
                <p class="bd-linha">Ainda nenhum assunto com sessão: uma sessão é um dia com 3 ou mais questões novas (ou que voltaram depois de 7 dias) no mesmo assunto.</p></section>`;
        }
        const posAtr = new Map(atrasadasPelaProva().map((m, i) => [m.materia, i]));
        const pa = (x) => (posAtr.has(x.materia) ? posAtr.get(x.materia) : 99);
        const acao = r.lista.filter((x) => ['teoria', 'debate', 'repete'].includes(x.estado))
            .sort((a, b) => ESTADOS[a.estado].ordem - ESTADOS[b.estado].ordem || pa(a) - pa(b));
        const confirma = r.lista.filter((x) => x.estado === 'confirma');
        const avanca = r.lista.filter((x) => x.estado === 'avanca');
        lista3 = [...acao.slice(0, 6), ...confirma.slice(0, 4)];
        const botao = (x, i) => {
            if (x.estado === 'teoria' || x.estado === 'debate') return `<button type="button" class="bd-mini" data-bd="r3-ir" data-i="${i}">${icone('livro')}Teoria</button>`;
            return x.novas ? `<button type="button" class="bd-mini principal" data-bd="r3-praticar" data-i="${i}">${icone('repetir')}Praticar</button>` : '';
        };
        const extra = (x) => {
            if (x.estado === 'debate') return ' Leve este assunto para a Sala de Aula: explique sem olhar e deixe a Sala cobrar.';
            if ((x.estado === 'repete' || x.estado === 'confirma') && !x.novas) return ' Sem questões novas no banco: a próxima sessão vem das que voltarem depois de 7 dias.';
            if (x.estado === 'teoria') return ' Releia a teoria antes de fazer mais questões.';
            return '';
        };
        const linha = (x, i) => `<li class="bd-focar-li bd-r3-${x.estado}"><div><b>${esc(x.assunto)}</b><em class="bd-r3-tag">${esc(ESTADOS[x.estado].rotulo)}</em>
            <span>${esc(x.materia)}${posAtr.has(x.materia) ? ' · matéria atrasada na prova' : ''} · ${esc(x.motivo)}.${esc(extra(x))}${x.novas ? ` ${x.novas} ${x.novas === 1 ? 'questão nova' : 'questões novas'} no banco.` : ''}</span></div>${botao(x, i)}</li>`;
        const c = r.contagem;
        const resumo = [['teoria', 'voltar à teoria'], ['debate', 'para a Sala de Aula'], ['repete', 'repetir'], ['confirma', 'confirmar'], ['avanca', 'avançar']]
            .filter(([k]) => c[k]).map(([k, t]) => `<span class="bd-r3-n bd-r3-${k}"><b>${c[k]}</b> ${t}</span>`).join('');
        return `
            <section class="bd-sec bd-focar" aria-labelledby="bd-h-focar">${cab}
                <p class="bd-r3-resumo">${resumo}</p>
                ${acao.length ? `<p class="bd-sem-rot">Antes de assunto novo</p><ul class="bd-reest-lista">${acao.slice(0, 6).map((x, i) => linha(x, i)).join('')}</ul>${acao.length > 6 ? `<p class="bd-linha">E mais ${acao.length - 6}.</p>` : ''}` : '<p class="bd-linha">Nenhum assunto precisa voltar: pode seguir com assunto novo.</p>'}
                ${confirma.length ? `<p class="bd-sem-rot">Falta 1 sessão para avançar</p><ul class="bd-reest-lista">${confirma.slice(0, 4).map((x, i) => linha(x, acao.slice(0, 6).length + i)).join('')}</ul>` : ''}
                ${avanca.length ? `<details class="bd-r3-ok"><summary>${avanca.length} ${avanca.length === 1 ? 'assunto pode' : 'assuntos podem'} avançar</summary><ul class="bd-reest-lista">${avanca.map((x) => `<li class="bd-focar-li"><div><b>${esc(x.assunto)}</b><span>${esc(x.materia)} · ${esc(x.motivo)}.</span></div></li>`).join('')}</ul></details>` : ''}
                <p class="bd-linha">Regra 3: nas duas últimas sessões do assunto, 75% ou mais e nenhum erro com certeza → avança; 60 a 74% ou erro com certeza → repete com questões novas; abaixo de 60% → volta à teoria. Sessão = dia com 3 ou mais questões novas ou que voltaram depois de 7 dias.</p>
            </section>`;
    }
    const ACAO_PASSO = {
        revisar: ['fila', 'Abrir a fila'], 'erros-bloco': ['caderno', 'Erros do assunto'], rever: ['rever', 'Abrir no Aprender'],
        questoes: ['praticar', 'Praticar o assunto'], caderno: ['caderno-geral', 'Abrir o Caderno'], refazer: ['caderno-geral', 'Abrir o Caderno'],
        anotacoes: ['anotacoes', 'Abrir as anotações'], simulado: ['simulado', 'Abrir o Simulado'], analise: ['caderno-geral', 'Abrir o Caderno'],
        cartao: ['aprender', 'Abrir o Aprender'], reestudar: ['reestudar-ir', 'Ler no Aprender']
    };
    function htmlSequencia() {
        const t = ctx.tipo();
        const b = ctx.bloco();
        const auto = ctx.auto(t.tipo);
        const sit = situacaoDoDia(t.tipo, auto);
        const r = b ? resumoDoBloco(ctx.questoes(), ctx.historico(), b) : null;
        const itens = sit.passos.map((p, i) => {
            let ajuda = p.ajuda;
            if (p.id === 'erros-bloco' && r && !r.erros) ajuda = 'Nenhum erro em aberto neste assunto: pode pular.';
            if (p.id === 'questoes' && r && !r.novas) ajuda = 'Sem questões novas neste assunto (já respondeu todas).';
            if (p.auto && p.feito) ajuda += ' (o app marcou sozinho)';
            const semBloco = PRECISA_BLOCO.has(p.id) && !b;
            const acao = semBloco ? ['escolher-bloco', 'Escolher o assunto'] : ACAO_PASSO[p.id];
            const atual = i === sit.proximo;
            return `
            <li class="bd-passo${p.feito ? ' feito' : ''}${atual ? ' atual' : ''}">
                <button type="button" class="bd-check" data-bd="passo" data-id="${p.id}" aria-pressed="${p.feito}" aria-label="${p.feito ? 'Desmarcar' : 'Marcar como feito'}: ${esc(p.titulo)}" ${p.auto ? 'disabled' : ''}><span class="bd-check-bola">${p.feito ? '✓' : i + 1}</span></button>
                <div class="bd-passo-txt">${atual ? '<em class="bd-passo-tag">Próximo passo</em>' : ''}<b>${esc(p.titulo)}</b><span>${esc(ajuda)}</span>
                    ${acao && !p.feito ? `<button type="button" class="ce-btn bd-passo-btn${atual ? ' principal' : ''}" data-bd="${acao[0]}">${acao[1]}</button>` : ''}
                </div>
            </li>`;
        });
        const n = sit.passos.length;
        const pct = Math.round((sit.feitos / n) * 100);
        return `
            <section class="bd-sec" aria-labelledby="bd-h-seq">
                <div class="bd-seq-topo">
                    <h3 id="bd-h-seq" class="bd-h">Passos de hoje</h3>
                    <span class="bd-seq-conta">${sit.feitos} de ${n}</span>
                </div>
                <div class="bd-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${sit.feitos}" aria-label="Passos feitos"><i style="width:${pct}%"></i></div>
                <ol class="bd-passos">${itens.join('')}</ol>
                ${sit.feitos === n ? `<p class="bd-ok">${icone('certo')}Dia concluído. Bom trabalho.</p>` : ''}
            </section>`;
    }

    function desenhar() {
        const t = ctx.tipo();
        const b = ctx.bloco();
        // Assunto do bloco: obrigatório no dia de assunto novo; nos outros, só aparece se já existe
        corpo.innerHTML = htmlAgora() + htmlTipo() + htmlSequencia() + htmlMisturadas() + htmlCartoesHoje() + htmlReestudar() + htmlSemana() + htmlRegra3() + (t.tipo === 'novo' || b ? htmlBloco() : '') + htmlRetestes();
    }

    // ----- Eventos -----
    el.addEventListener('input', (e) => {
        if (e.target.classList.contains('bd-data-input') && dataValida(e.target.value)) { novoReteste.data = e.target.value; desenhar(); }
    });
    el.addEventListener('click', async (e) => {
        const alvo = e.target.closest('[data-bd]');
        if (!alvo) return;
        const acao = alvo.dataset.bd;
        const b = ctx.bloco();
        if (acao === 'fechar') return fechar();
        if (acao === 'escolher-bloco') return escolherAssunto((materia, assunto) => { ctx.aoEscolher(materia, assunto); desenhar(); });
        if (acao === 'ver-tudo') { ctx.aoVerTudo(); return desenhar(); }
        if (acao === 'voltar') { ctx.aoVoltar(); return desenhar(); }
        if (acao === 'encerrar') {
            const ok = await ctx.confirmar({ titulo: 'Encerrar o bloco?', mensagem: 'Isso fecha a sessão de estudo deste assunto. Não significa que você dominou o assunto.', textoConfirmar: 'Encerrar', textoCancelar: 'Voltar' });
            if (!ok) return;
            ctx.aoEncerrar(); return desenhar();
        }
        if (acao === 'fila') { fechar(); return ctx.aoAbrirRevisao(); }
        if (acao === 'passo') { if (alvo.dataset.id) { alternarFeito(alvo.dataset.id); if (alvo.dataset.id === 'fechamento') ctx.aoFechamento(); desenhar(); } return; }
        if (acao === 'tipo') { ctx.aoTrocarTipo(alvo.dataset.tipo); return desenhar(); }
        if (acao === 'pend') { decidirPendencia(alvo.dataset.v, alvo.dataset.tipo); if (ctx.aoMudarTipo) ctx.aoMudarTipo(); return desenhar(); }
        if (acao === 'reestudar-ir' || acao === 'reestudar-ok') {
            const x = (ctx.reestudar() || [])[Number(alvo.dataset.i) || 0];
            if (!x) return desenhar();
            if (acao === 'reestudar-ir') { fechar(); return ctx.aoRever({ materia: x.materia, assunto: x.assunto }); }
            ctx.aoLiberar(x.ids); marcarFeito('reestudar'); return desenhar();
        }
        if (acao === 'agora-ia') { pedirAgoraIA(); return; }
        if (acao === 'agora-ir') {
            const o = agoraLista[Number(alvo.dataset.i) || 0]; if (!o) return;
            const a = o.acao;
            if (a.tipo === 'fila') { fechar(); return ctx.aoAbrirRevisao(); }
            if (a.tipo === 'teoria') { fechar(); return ctx.aoRever({ materia: a.materia, assunto: a.assunto }); }
            if (a.tipo === 'praticar') { fechar(); return ctx.aoPraticar({ materia: a.materia, assunto: a.assunto }); }
            if (a.tipo === 'queda' && ctx.aoTreino) {
                const q = quedasDeHoje().find((x) => x.materia === a.materia); if (!q) return desenhar();
                const ids = treinoDaQueda(q, ctx.questoes(), ctx.historico(), q.falta);
                if (!ids.length) return desenhar();
                fechar(); return ctx.aoTreino(ids, `Recuperar ${nomeCurto(q.materia)}`);
            }
            if (a.tipo === 'lab' && ctx.aoLab) { fechar(); return ctx.aoLab(a.area); }
            if (a.tipo === 'jogo' && ctx.aoJogo) { fechar(); return ctx.aoJogo(); }
            if (a.tipo === 'prova') { fechar(); return document.querySelector('.menu-item[data-acao="relatorios"]')?.click(); }
            if (a.tipo === 'passo') { el.querySelector('.bd-passo.atual')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
            return;
        }
        if (acao === 'misturadas') {
            const l = listaMisturadas();
            if (!l.ids.length) return desenhar();
            fechar();
            return ctx.aoMisturadas(l.ids);
        }
        if (acao === 'cartoes-hoje') {
            const { lista } = cartoesDeHoje(todosCartoes || []);
            if (!lista.length) return desenhar();
            fechar();
            return abrirLeitura(lista, { titulo: 'Cartões de hoje', revisao: true, aoFechar: () => abrirBlocoDoDia(ctx) });
        }
        if (acao === 'r3-ir' || acao === 'r3-praticar') {
            const x = lista3[Number(alvo.dataset.i) || 0]; if (!x) return;
            fechar();
            return acao === 'r3-ir' ? ctx.aoRever({ materia: x.materia, assunto: x.assunto }) : ctx.aoPraticar({ materia: x.materia, assunto: x.assunto });
        }
        if (acao === 'continuar-bloco') { ctx.aoEscolher(b.materia, b.assunto); return desenhar(); }
        if (acao === 'caderno-geral') { fechar(); return ctx.aoCaderno(null); }
        if (acao === 'anotacoes') { fechar(); return ctx.aoAnotacoes(); }
        if (acao === 'simulado') { fechar(); return ctx.aoSimulado(); }
        if (acao === 'aprender') { fechar(); return ctx.aoAprender(); }
        if (acao === 'caderno') { fechar(); return ctx.aoCaderno(b); }
        if (acao === 'rever') { fechar(); return ctx.aoRever(b); }
        if (acao === 'praticar') { fechar(); return ctx.aoPraticar(b); }
        if (acao === 'novo-reteste') { formAberto = true; novoReteste = { materia: b ? b.materia : '', assunto: b ? b.assunto : '', data: somarDiasData(diaDeHoje(), 3) }; return desenhar(); }
        if (acao === 'cancelar-reteste') { formAberto = false; return desenhar(); }
        if (acao === 'escolher-reteste') return escolherAssunto((materia, assunto) => { novoReteste.materia = materia; novoReteste.assunto = assunto; desenhar(); });
        if (acao === 'data') { novoReteste.data = somarDiasData(diaDeHoje(), Number(alvo.dataset.dias)); return desenhar(); }
        if (acao === 'salvar-reteste') {
            if (!novoReteste.assunto) { alvo.textContent = 'Escolha o assunto primeiro'; return; }
            if (!dataValida(novoReteste.data)) return;
            const r = criarReteste(novoReteste.materia, novoReteste.assunto, novoReteste.data);
            formAberto = false;
            await ctx.aoSalvarReteste(r);
            return desenhar();
        }
        const reteste = ctx.retestes().find((x) => x.id === alvo.dataset.id);
        if (!reteste) return;
        if (acao === 'abrir-reteste') { ctx.aoEscolher(reteste.materia, reteste.assunto); return desenhar(); }
        if (acao === 'feito-reteste') { await ctx.aoFeitoReteste(reteste); return desenhar(); }
        if (acao === 'apagar-reteste') { await ctx.aoApagarReteste(reteste); return desenhar(); }
    });

    desenhar();
    el.querySelector('.ce-sair').focus({ preventScroll: true });
    assuntosComCartoes().then((l) => { todosCartoes = l.flatMap((a) => a.cartoes); if (el.isConnected && !document.querySelector('.sa-overlay')) desenhar(); }).catch(() => {});
    // v279: com internet, atualiza o resumo da nuvem (todos os aparelhos) se for de versão antiga ou de mais de 3 h,
    // e redesenha a Regra 3 e o equilíbrio. Sem internet, fica o que está guardado.
    const cache = lerCache(null);
    if (navigator.onLine !== false && (precisaRefazer(cache) || Date.now() - ((cache && cache.atualizadoEm) || 0) > 3 * 3600 * 1000)) {
        import('./relatorios-tela.js').then((m) => m.atualizarDiasDaNuvem()).then((c) => { if (c && el.isConnected && !document.querySelector('.sa-overlay')) desenhar(); }).catch(() => {});
    }
    return { fechar, redesenhar: desenhar };
}
