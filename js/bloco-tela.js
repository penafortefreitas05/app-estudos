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
import { ehEstudado, decisao, abrirEstudo, estudoAberto, confirmarEstudo, fecharEstudo } from './assuntos-estudados.js';
import { proporSemana, semanaDe, guardarSemana, semanasAnteriores, andamento, oQueVaiSaber, trocarNovo, tirarReforco, segundaDa, aplicarContexto, ajusteDoDia, ONDE, FOCO, AREAS_LAB, focoDaMateria } from './semana-metas.js';
import { missoesNoPeriodo } from './lab-feitas.js';
import { respostasNoPeriodo } from './memoria-cartoes.js';
import { ORDEM_ASSUNTOS } from './ordem-assuntos.js';
import { listarErros } from './caderno-erros.js';
import { carregarConteudoAssuntos } from './abertura-assunto.js';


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
        <header class="ce-topo bd-topo">
            <div class="bd-topo-txt">
                <h2 id="bd-titulo" class="ce-titulo">${icone('alvo', 'ic-azul')}Bloco do dia</h2>
                <p class="ce-sub bd-topo-sub" aria-live="polite">O plano de hoje: o tipo do dia e os passos, na ordem.</p>
            </div>
            <div class="bd-topo-metas"></div>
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
            // v288: os assuntos novos da semana confirmada vêm primeiro
            const sem = semanaDe(diaDeHoje());
            const daSemana = !termo && sem && sem.confirmada ? sem.novos.filter((x) => lista.some((a) => a.materia === x.materia && a.assunto === x.assunto)) : [];
            const topo = daSemana.length ? `<p class="sa-grupo sa-grupo-semana">Da sua semana</p>` + daSemana.map((x) => `<button type="button" class="sa-item" data-materia="${esc(x.materia)}" data-assunto="${esc(x.assunto)}">${esc(x.assunto)}<span class="bd-n"> · ${esc(x.materia)} · ${esc(CURTO_DIA[new Date(`${x.dia}T12:00:00`).getDay()])}</span></button>`).join('') : '';
            caixa.innerHTML = topo + ordem.map(([mat, itens]) =>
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
    function partesRetestes() {
        const d = retestesDoDia(ctx.retestes(), diaDeHoje());
        const linha = (r, tipo) => `
            <div class="bd-reteste ${tipo}">
                <div class="bd-reteste-txt"><b>${esc(r.assunto)}</b><span>${esc(r.materia)} · ${tipo === 'atrasado' ? 'atrasado, era ' : (tipo === 'hoje' ? 'hoje, ' : 'em ')}${formatarDiaBR(r.data)}${r.pendente ? ' · aguardando sinal' : ''}</span></div>
                <div class="bd-reteste-acoes">
                    <button type="button" class="ce-btn${tipo === 'proximo' ? '' : ' principal'}" data-bd="abrir-reteste" data-id="${esc(r.id)}">Abrir bloco</button>
                    <button type="button" class="ce-btn" data-bd="feito-reteste" data-id="${esc(r.id)}">Feito</button>
                    <button type="button" class="ce-btn" data-bd="apagar-reteste" data-id="${esc(r.id)}" aria-label="Apagar o reteste de ${esc(r.assunto)}" title="Apagar">${icone('fechar')}</button>
                </div>
            </div>`;
        return { d, linha };
    }
    // v293: retestes vencidos (atrasados e de hoje) são uma decisão: ficam no alto da coluna principal, só quando existem
    function htmlRetestesHoje() {
        const { d, linha } = partesRetestes();
        const partes = [...d.atrasados.map((r) => linha(r, 'atrasado')), ...d.hoje.map((r) => linha(r, 'hoje'))];
        if (!partes.length) return '';
        return `
            <section class="bd-sec bd-decisao bd-ret-hoje" aria-labelledby="bd-h-revisar">
                <h3 id="bd-h-revisar" class="bd-h">${partes.length === 1 ? 'Reteste para hoje' : `${partes.length} retestes para hoje`}</h3>
                ${partes.join('')}
            </section>`;
    }
    // v293: os próximos retestes e o "Marcar reteste" ficam no rodapé da coluna de contexto
    function htmlRetestes() {
        const hoje = diaDeHoje();
        const { d, linha } = partesRetestes();
        const proximos = d.proximos.map((r) => linha(r, 'proximo')).join('');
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
            </div>` : `<button type="button" class="bd-link" data-bd="novo-reteste">+ Marcar reteste</button>`;
        if (!proximos && !formAberto) return `<p class="bd-rodape">${form}</p>`;
        return `
            <section class="bd-sec bd-retestes" aria-labelledby="bd-h-ret">
                <h3 id="bd-h-ret" class="bd-h">${formAberto ? 'Marcar reteste' : 'Próximos retestes'}</h3>
                ${proximos}
                ${form}
            </section>`;
    }

    function htmlBloco() {
        const b = ctx.bloco();
        if (!b) {
            return `
            <section class="bd-sec bd-assunto" aria-labelledby="bd-h-bloco">
                <h3 id="bd-h-bloco" class="bd-rot">Assunto do bloco</h3>
                <p class="bd-linha">Nenhum assunto escolhido. Escolhido, o app mostra só ele no Caderno, no Aprender e nas questões.</p>
                ${(() => { const a = atrasadasPelaProva(); return a.length ? `<p class="bd-linha bd-prioridade">${icone('alvo')}<span>Pela prova, a prioridade é <b>${esc(nomeCurto(a[0].materia))}</b> (${razaoTexto(a[0].razao)} do que a prova pede).</span></p>` : ''; })()}
                <div class="bd-links"><button type="button" class="ce-btn" data-bd="escolher-bloco">Escolher o assunto</button></div>
            </section>`;
        }
        const r = resumoDoBloco(ctx.questoes(), ctx.historico(), b);
        const n = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
        return `
            <section class="bd-sec bd-assunto" aria-labelledby="bd-h-bloco">
                <h3 id="bd-h-bloco" class="bd-rot">Assunto do bloco${b.suspenso ? ' · suspenso' : ''}</h3>
                <p class="bd-bloco-nome">${esc(b.assunto)}</p>
                <p class="bd-linha bd-assunto-num">${esc(nomeCurto(b.materia))} · ${n(r.erros, 'erro aberto', 'erros abertos')}${r.erros > TETO_ERROS_BLOCO ? ` (começa pelos ${TETO_ERROS_BLOCO})` : ''} · ${n(r.novas, 'nova', 'novas')} · ${r.total} no assunto</p>
                <div class="bd-links">
                    ${b.suspenso
        ? '<button type="button" class="ce-btn" data-bd="voltar">Voltar ao bloco</button>'
        : '<button type="button" class="bd-link" data-bd="ver-tudo">Ver tudo</button>'}
                    <button type="button" class="bd-link" data-bd="escolher-bloco">Trocar de bloco</button>
                    <button type="button" class="bd-link" data-bd="encerrar">Encerrar bloco</button>
                </div>
            </section>`;
    }
    // v253 (R2 da auditoria): bloco escolhido em outro dia não vale em silêncio. v293: é decisão, vai para o alto.
    function htmlBlocoOntem() {
        const b = ctx.bloco();
        if (!b || !b.dia || b.dia >= diaDeHoje()) return '';
        return `
            <section class="bd-sec bd-decisao bd-ontem" aria-label="Assunto escolhido em outro dia">
                <p><b>${esc(b.assunto)}</b> foi escolhido em <b>${formatarDiaBR(b.dia)}</b>. Continua nele hoje ou troca?</p>
                <div class="bd-acoes"><button type="button" class="ce-btn principal" data-bd="continuar-bloco">Continuar hoje</button><button type="button" class="ce-btn" data-bd="escolher-bloco">Trocar</button></div>
            </section>`;
    }

    // v253: o tipo do dia (motor em js/dia.js) e os passos dele. Marcação: à mão ou automática (o app sabe).
    // v293: a pendência de ontem é decisão (alto da coluna principal); os passos ficam atrás de "Ver passos".
    function htmlPendencia() {
        const t = ctx.tipo();
        const pend = pendenciaDeOntem();
        if (!pend || pend.tipo === t.tipo) return '';
        return `
            <section class="bd-sec bd-decisao bd-pend" aria-label="O dia de ontem">
                <p><b>${esc(pend.nomeDia)}</b> (${esc(TIPOS[pend.tipo].dia)}) ${esc(pend.motivo)}. Hoje você mantém a sequência ou segue a semana?</p>
                <div class="bd-acoes"><button type="button" class="ce-btn principal" data-bd="pend" data-v="manter" data-tipo="${pend.tipo}">Manter: hoje ${esc(TIPOS[pend.tipo].nome.toLowerCase())}</button><button type="button" class="ce-btn" data-bd="pend" data-v="seguir" data-tipo="${pend.tipo}">Seguir: hoje ${esc(TIPOS[t.tipo].nome.toLowerCase())}</button></div>
            </section>`;
    }
    let passosAbertos = false, trocarAberto = false;
    function htmlTipo() {
        const t = ctx.tipo();
        const info = TIPOS[t.tipo];
        const sit = situacaoDoDia(t.tipo, ctx.auto(t.tipo));
        const n = sit.passos.length;
        const estado = sit.feitos === n
            ? `<p class="bd-ok bd-tipo-estado">${icone('certo')}Concluído · ${n} de ${n}</p>`
            : `<p class="bd-tipo-estado"><b>${sit.feitos} de ${n}</b> passos feitos</p>`;
        return `
            <section class="bd-sec bd-tipo" aria-labelledby="bd-h-tipo">
                <p class="bd-tipo-rot">Hoje é dia de</p>
                <h3 id="bd-h-tipo" class="bd-tipo-nome">${icTipo(t.tipo)} ${esc(info.nome)}</h3>
                <p class="bd-linha">${esc(info.resumo[0].toUpperCase() + info.resumo.slice(1))}.</p>
                ${estado}
                ${t.trocado ? `<p class="bd-tipo-motivo">Trocado por você (o app sugeria ${esc(TIPOS[t.sugerido].nome.toLowerCase())}).</p>` : ''}
                <details class="bd-det bd-passos-det"${passosAbertos ? ' open' : ''}><summary>Ver passos</summary>
                    ${htmlSequencia(sit)}
                </details>
                <details class="bd-det bd-trocar"${trocarAberto ? ' open' : ''}><summary>Trocar o tipo de hoje</summary>
                    <p class="bd-tipo-motivo">${t.trocado ? `O app tinha sugerido <b>${esc(TIPOS[t.sugerido].nome)}</b>: ${esc(t.motivo)}` : `Por que ${esc(info.nome.toLowerCase())}: ${esc(t.motivo)}`}</p>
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
                <p class="bd-linha">Erradas 3 vezes, saíram da revisão. Leia os cartões do assunto e, no fim, confirme com "Estudei" (ou "Aprendi" no fim da leitura): aí elas voltam para a revisão.</p>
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

    // ----- v288: Metas da semana (js/semana-metas.js) -----
    let conteudoAss = null, cartoesAss = null;   // carregados uma vez, para o "no fim da semana você consegue"
    Promise.all([carregarConteudoAssuntos(), assuntosComCartoes()]).then(([c, l]) => {
        conteudoAss = c; cartoesAss = new Map(l.map((x) => [`${x.materia}|${x.assunto}`, x.cartoes]));
        if (el.isConnected && !document.querySelector('.sa-overlay')) desenhar();
    }).catch(() => {});
    const fmtD = (dia) => `${CURTO_DIA[new Date(`${dia}T12:00:00`).getDay()]} ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
    function errosAbertos() {
        const por = new Map();
        const lista = new Map();
        listarErros(ctx.questoes(), ctx.historico()).forEach(({ q, estado }) => {
            if (estado !== 'abertas') return;
            [`${q.materia}|${q.assunto}`, `${q.materia}|`].forEach((k) => por.set(k, (por.get(k) || 0) + 1));
            const k = `${q.materia}|${q.assunto}`;
            if (!lista.has(k)) lista.set(k, { materia: q.materia, assunto: q.assunto, n: 0 });
            lista.get(k).n++;
        });
        const f = (m, a) => por.get(`${m}|${a || ''}`) || 0;
        f.lista = [...lista.values()];
        return f;
    }
    function dadosDaSemana() {
        const hoje = diaDeHoje();
        let dias = {}; try { dias = montarDias(lerCache(null), lerRetratos()); } catch (e) { /* sem dados */ }
        const r3 = dadosRegra3(ctx).r.lista;
        const r3k = new Map(r3.map((x) => [`${x.materia}|${x.assunto}`, x.estado]));
        let quedas = []; try { quedas = quedasValendo(ctx.simulados ? ctx.simulados() || [] : [], dias, hoje); } catch (e) { /* sem simulados */ }
        const sims = (ctx.simulados ? ctx.simulados() || [] : []).filter((x) => x && x.em && x.total).sort((a, b) => String(a.em).localeCompare(String(b.em)));
        const quando = (m, a) => (ctx.quandoEstudou ? ctx.quandoEstudou(m, a) : {}) || {};
        return { hoje, dias, r3, r3k, quedas, sims, quando, erros: errosAbertos() };
    }
    function propor(dd) {
        const resp = []; for (let i = 14; i >= 1; i--) { const d = somarDias(dd.hoje, -i); resp.push(dd.dias[d] ? dd.dias[d].n || 0 : 0); }
        const ult = dd.sims.length ? dd.sims[dd.sims.length - 1] : null;
        return proporSemana({
            hoje: dd.hoje, plano: diasDoPlano(ctx.tipo().tipo, 1), assuntos: ctx.assuntos(), ordem: ORDEM_ASSUNTOS, pesos: MODELOS.ti.pesos,
            atrasadas: atrasadasPelaProva(), regra3: dd.r3, quedas: dd.quedas, errosAbertos: dd.erros, errosPorAssunto: dd.erros.lista, respostasPorDia: resp,
            ultimoSimulado: ult ? (ult.acertos * 100) / ult.total : null,
            horasPerfil: (() => { try { return Number(ctx.horas && ctx.horas()) || 2; } catch (e) { return 2; } })(),
            labVoltando: (() => { const v = {}; ['bd', 'tx', 'nf', 'es', 'pt', 'rlm'].forEach((a) => { const n = itensQueVoltam(a, undefined, 99).length; if (n) { const k = ['es', 'pt', 'rlm'].includes(a) ? a : 'bd'; v[k] = (v[k] || 0) + n; } }); return v; })(),
            estudado: (m, a) => { const q = dd.quando(m, a); return Boolean(q.ms || q.dia) || (ctx.jaViu && ctx.jaViu(m, a)) || dd.r3k.has(`${m}|${a}`) || decisao(m, a) === true; },
        });
    }
    // a semana que está na tela: a guardada (rascunho ou confirmada) ou uma proposta nova
    function semanaAtual(dd) {
        const g = semanaDe(dd.hoje);
        if (!g) return propor(dd);
        return g.base ? g : { ...g, base: propor(dd).base };   // semana da v288 (sem base): completa para o contexto
    }
    function saberHTML(x) {
        if (!conteudoAss) return '';
        const k = `${x.materia}|${x.assunto}`;
        return `<ul class="ms-saber">${oQueVaiSaber(conteudoAss.get(k), (cartoesAss && cartoesAss.get(k)) || []).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
    }
    function htmlMetas() {
        const dd = dadosDaSemana();
        const sem = semanaAtual(dd);
        const periodo = `${sem.inicio.slice(8, 10)}/${sem.inicio.slice(5, 7)} a ${sem.fim.slice(8, 10)}/${sem.fim.slice(5, 7)}`;
        const errosTxt = (n) => (n ? `${n} ${n === 1 ? 'erro aberto' : 'erros abertos'} no Caderno` : 'nenhum erro aberto no Caderno');
        const passada = semanasAnteriores(dd.hoje)[0];
        let linhaPassada = '';
        if (passada && passada.semana === segundaDa(somarDias(dd.hoje, -7)) && !sem.confirmada) {
            const ap = andamento(passada, { hoje: dd.hoje, quandoEstudou: dd.quando, errosAbertos: dd.erros, estadoR3: (m, a) => dd.r3k.get(`${m}|${a}`), dias: dd.dias, simulados: dd.sims, missoes: missoesNoPeriodo, cartoes: (de, ate) => respostasNoPeriodo(de, ate).n });
            linhaPassada = `<p class="ms-passada">Semana passada: ${ap.cumpridas} de ${ap.total} metas cumpridas.</p>`;
        }
        if (!sem.confirmada) {
            resumoMetas = { confirmada: false, periodo };
            return `
            <section class="bd-sec bd-metas ms-proposta" aria-labelledby="bd-h-metas">
                <h3 id="bd-h-metas" class="bd-h">${icone('alvo')}Metas da semana · ${periodo}</h3>
                ${linhaPassada}
                <p class="ms-intro">Proposta do app pelos seus números. Troque o que quiser e confirme: depois a semana fica fixa até domingo e o app só marca o andamento.</p>
                ${htmlContexto(sem)}
                <h4 class="ms-h">Assuntos novos</h4>
                ${sem.novos.length ? `<ol class="ms-lista">${sem.novos.map((x, i) => `
                    <li class="ms-item"><div class="ms-linha"><span class="ms-dia">${fmtD(x.dia)}</span><span class="ms-nome"><b>${esc(x.assunto)}</b><span class="ms-mat">${esc(x.materia)}</span></span>
                        <button type="button" class="bd-mini" data-bd="mt-trocar" data-i="${i}" aria-label="Trocar o assunto de ${fmtD(x.dia)}">${icone('repetir')}Trocar</button></div>
                        ${saberHTML(x)}</li>`).join('')}</ol>` : '<p class="ms-vazio">Não sobrou dia de assunto novo nesta semana.</p>'}
                <h4 class="ms-h">Reforçar</h4>
                ${sem.reforcar.length ? `<ul class="ms-lista">${sem.reforcar.map((x, i) => `
                    <li class="ms-item"><div class="ms-linha"><span class="ms-nome"><b>${esc(x.assunto || x.materia)}</b><span class="ms-mat">${x.assunto ? `${esc(x.materia)} · ` : ''}${x.motivo === 'caderno' ? '' : `${esc(x.texto)} · `}${errosTxt(x.erros)}</span></span>
                        <button type="button" class="bd-mini" data-bd="mt-tirar" data-i="${i}" aria-label="Tirar ${esc(x.assunto || x.materia)} do reforço">${icone('fechar')}Tirar</button></div>${focoHTML(x, false)}</li>`).join('')}</ul>` : '<p class="ms-vazio">Nada pedindo reforço agora.</p>'}
                <h4 class="ms-h">Questões e simulado</h4>
                <p class="ms-num"><b>${sem.questoes.meta}</b> questões na semana, <b>${sem.questoes.novas}</b> delas novas${sem.simulado ? ` · simulado de ${fmtD(sem.simulado.dia)}: alvo <b>${sem.simulado.alvo}%</b>` : ''}.</p>
                ${(sem.extras || []).length ? `<h4 class="ms-h">Prioridade da semana</h4><ul class="ms-lista">${sem.extras.map((x) => `<li class="ms-item"><div class="ms-linha"><span class="ms-nome"><b>${esc(textoExtra(x))}</b><span class="ms-mat">${esc(detalheExtra(x))}</span></span></div></li>`).join('')}</ul>` : ''}
                <div class="bd-acoes"><button type="button" class="ce-btn principal ms-confirmar" data-bd="mt-confirmar">${icone('certo')}Confirmar a semana</button></div>
            </section>`;
        }
        const ap = andamento(sem, { hoje: dd.hoje, quandoEstudou: dd.quando, errosAbertos: dd.erros, estadoR3: (m, a) => dd.r3k.get(`${m}|${a}`), dias: dd.dias, simulados: dd.sims,
            quedaResolvida: (m) => !dd.quedas.some((q) => q.materia === m), missoes: missoesNoPeriodo, cartoes: (de, ate) => respostasNoPeriodo(de, ate).n });
        const pct = ap.total ? Math.round((ap.cumpridas * 100) / ap.total) : 0;
        const marca = (ok) => `<span class="ms-marca${ok ? ' ok' : ''}" aria-hidden="true">${ok ? icone('certo') : ''}</span>`;
        const q = ap.questoes;
        // v293: recolhida por padrão (o cabeçalho mostra a barra); aberta, fica aberta no resto do dia
        let abertaHoje = false; try { abertaHoje = localStorage.getItem(CHAVE_METAS_ABERTA) === dd.hoje; } catch (e) { /* recolhida */ }
        resumoMetas = { confirmada: true, periodo, cumpridas: ap.cumpridas, total: ap.total, pct };
        return `
            <details class="bd-sec bd-metas ms-det"${abertaHoje ? ' open' : ''}>
                <summary class="ms-sum"><div class="ms-cab"><h3 id="bd-h-metas" class="bd-h">Metas da semana<span class="ms-periodo"> · ${periodo}</span></h3><span class="ms-conta">${ap.cumpridas} de ${ap.total}<span class="ms-seta" aria-hidden="true"></span></span></div></summary>
                ${sem.contexto ? `<p class="ms-contexto">${icone('calendario')}${esc(ONDE[sem.contexto.onde].rotulo)}${sem.contexto.onde === 'navio' ? ' · 1 h por dia' : ''} · prioridade: ${esc(FOCO[sem.contexto.foco].rotulo)}${sem.contexto.foco === 'lab' ? ` (${esc(AREAS_LAB[sem.contexto.area].nome)})` : ''}</p>` : ''}
                ${ap.extras && ap.extras.length ? `<h4 class="ms-h">Prioridade da semana</h4>
                <ul class="ms-lista">${ap.extras.map((x) => `
                    <li class="ms-item${x.feito ? ' ms-feito' : ''}"><div class="ms-linha">${marca(x.feito)}<span class="ms-nome"><b>${x.feitas} de ${esc(textoExtra(x))}</b><span class="ms-mat">${esc(detalheExtra(x))}</span></span>
                        ${!x.feito ? `<button type="button" class="bd-mini principal" data-bd="ms-extra" data-tipo="${x.tipo}" data-area="${esc(x.area || '')}">${icone(x.tipo === 'cartoes' ? 'livro' : x.tipo === 'lab' ? 'frasco' : 'celular')}${x.tipo === 'cartoes' ? 'Cartões' : 'Abrir'}</button>` : ''}</div></li>`).join('')}</ul>` : ''}
                ${ap.novos.length ? `<h4 class="ms-h">Assuntos novos · no fim da semana você consegue</h4>
                <ol class="ms-lista">${ap.novos.map((x) => `
                    <li class="ms-item${x.feito ? ' ms-feito' : ''}"><div class="ms-linha">${marca(x.feito)}<span class="ms-dia">${fmtD(x.dia)}</span><span class="ms-nome"><b>${esc(x.assunto)}</b><span class="ms-mat">${esc(x.materia)}${x.feito ? ' · estudado' : x.atrasado ? ' · ficou para trás' : x.dia === dd.hoje ? ' · hoje' : ''}</span></span>
                        ${!x.feito && x.dia <= dd.hoje ? `<button type="button" class="bd-mini principal" data-bd="mt-estudar" data-m="${esc(x.materia)}" data-a="${esc(x.assunto)}">${icone('livro')}Estudar</button>` : ''}</div>
                        ${saberHTML(x)}</li>`).join('')}</ol>` : ''}
                ${ap.reforcar.length ? `<h4 class="ms-h">Reforçar</h4>
                <ul class="ms-lista">${ap.reforcar.map((x) => `
                    <li class="ms-item${x.feito ? ' ms-feito' : ''}"><div class="ms-linha">${marca(x.feito)}<span class="ms-nome"><b>${esc(x.assunto || x.materia)}</b><span class="ms-mat">${x.assunto ? `${esc(x.materia)} · ` : ''}${
                        x.erros ? `${x.fechados} de ${x.erros} erros fechados` : x.errosAgora ? errosTxt(x.errosAgora) : 'sem erros no Caderno'}${
                        x.motivo === 'caderno' ? '' : x.motivo === 'queda' || x.motivo === 'atrasada' ? ` · ${x.respMat} de 15 questões da matéria` : ` · ${x.sessao ? `melhor sessão ${x.sessao}%` : 'falta uma sessão'} (meta 75%)`}</span></span>
                        ${!x.feito ? `<span class="bd-acoes-mini">${x.errosAgora ? `<button type="button" class="bd-mini" data-bd="mt-caderno" data-m="${esc(x.materia)}" data-a="${esc(x.assunto || '')}">${icone('caderno')}Caderno</button>` : ''}${x.assunto ? `<button type="button" class="bd-mini principal" data-bd="mt-praticar" data-m="${esc(x.materia)}" data-a="${esc(x.assunto)}">${icone('repetir')}Praticar</button>` : ''}</span>` : ''}</div>${x.feito ? '' : focoHTML(x, true)}</li>`).join('')}</ul>` : ''}
                <h4 class="ms-h">Questões e simulado</h4>
                <ul class="ms-lista">
                    <li class="ms-item${q.ok ? ' ms-feito' : ''}"><div class="ms-linha">${marca(q.ok)}<span class="ms-nome"><b>${q.feitas} de ${q.meta} questões</b><span class="ms-mat">${q.novas} de ${q.metaNovas} novas${!ap.terminou && !q.ok ? ` · no ritmo seriam ${Math.min(q.ritmo, q.meta)} até hoje` : ''}</span></span></div></li>
                    ${ap.simulado ? `<li class="ms-item${ap.simulado.ok ? ' ms-feito' : ''}"><div class="ms-linha">${marca(ap.simulado.ok)}<span class="ms-nome"><b>Simulado: alvo ${ap.simulado.alvo}%</b><span class="ms-mat">${ap.simulado.feito ? `fez ${ap.simulado.pct}%` : fmtD(ap.simulado.dia)}</span></span></div></li>` : ''}
                </ul>
                <details class="ms-ajustar"><summary>Ajustar a semana</summary>
                    <p class="ms-intro">A semana é um compromisso: mude só se algo real mudou (um assunto que não cabe mais, um reforço que já se resolveu, uma mudança de onde você vai estar).</p>
                    ${htmlContexto(sem)}
                    <div class="bd-acoes">${sem.novos.map((x, i) => `<button type="button" class="bd-mini" data-bd="mt-trocar" data-i="${i}">${icone('repetir')}Trocar ${esc(fmtD(x.dia))}</button>`).join('')}${sem.reforcar.map((x, i) => `<button type="button" class="bd-mini" data-bd="mt-tirar" data-i="${i}">${icone('fechar')}Tirar ${esc(x.assunto || x.materia)}</button>`).join('')}</div>
                </details>
            </details>`;
    }
    // v290: matéria inteira no reforço: quais assuntos dentro dela (guardado na proposta; semana antiga: calcula agora)
    function focoDoItem(x) {
        if (x.assunto) return [];
        if (Array.isArray(x.foco)) return x.foco;
        try {
            const dd = dadosDaSemana();
            const q = dd.quedas.find((y) => y.materia === x.materia);
            return focoDaMateria(x.materia, { fracos: q ? q.assuntos : [], regra3: dd.r3, errosPorAssunto: dd.erros.lista, assuntos: ctx.assuntos(), ordem: ORDEM_ASSUNTOS,
                estudado: (m, a) => { const z = dd.quando(m, a); return Boolean(z.ms || z.dia) || (ctx.jaViu && ctx.jaViu(m, a)); } });
        } catch (e) { return []; }
    }
    function focoHTML(x, comBotao) {
        const f = focoDoItem(x);
        if (!f.length) return '';
        return `<div class="ms-foco"><span class="ms-foco-rot">Dentro de ${esc(nomeCurto(x.materia))}, foque em:</span><ul>${f.map((y) => `<li><span><b>${esc(y.assunto)}</b> · ${esc(y.porque)}</span>${comBotao ? (y.estudar ? `<button type="button" class="bd-mini" data-bd="mt-estudar" data-m="${esc(x.materia)}" data-a="${esc(y.assunto)}">${icone('livro')}Estudar</button>` : `<button type="button" class="bd-mini" data-bd="mt-praticar" data-m="${esc(x.materia)}" data-a="${esc(y.assunto)}">${icone('repetir')}Praticar</button>`) : ''}</li>`).join('')}</ul></div>`;
    }
    function textoExtra(x) {
        if (x.tipo === 'lab') return `${x.meta} ${x.meta === 1 ? 'missão' : 'missões'} do Laboratório de ${AREAS_LAB[x.area] ? AREAS_LAB[x.area].nome : 'qualquer área'}`;
        if (x.tipo === 'cartoes') return `${x.meta} cartões revisados`;
        return `${x.meta} missões de bolso`;
    }
    function detalheExtra(x) {
        if (x.tipo === 'lab') return 'no computador, uma por dia de estudo';
        if (x.tipo === 'cartoes') return 'os "Cartões de hoje" todo dia e os cartões dos assuntos novos';
        return 'Banco de Dados, Redes e o Plantão de TI, no celular';
    }
    function htmlContexto(sem) {
        const c = sem.contexto || { onde: 'casa', foco: 'equilibrado', area: 'bd' };
        const grupo = (rotulo, nome, opcoes, atual, desligado = () => false) => `
            <div class="ms-pergunta" role="group" aria-label="${rotulo}"><span class="ms-p-rot">${rotulo}</span><div class="ms-chips">${Object.entries(opcoes).map(([k, o]) => {
                const off = desligado(k);
                return `<button type="button" class="ms-chip" data-bd="ms-ctx" data-campo="${nome}" data-valor="${k}" aria-pressed="${k === atual}"${off ? ' disabled' : ''}>${esc(o.rotulo)}<span>${esc(off ? 'precisa do computador' : o.detalhe)}</span></button>`;
            }).join('')}</div></div>`;
        return `<div class="ms-contexto-perg">
            ${grupo('Onde você vai estar?', 'onde', ONDE, c.onde)}
            ${grupo('Prioridade da semana', 'foco', FOCO, c.foco, (k) => k === 'lab' && c.onde === 'celular')}
            ${c.foco === 'lab' ? grupo('Qual laboratório', 'area', Object.fromEntries(Object.entries(AREAS_LAB).map(([k, a]) => [k, { rotulo: a.nome, detalhe: k === (sem.base && sem.base.area) ? 'sugerido' : '' }])), c.area) : ''}
        </div>`;
    }
    // v290: confirmação no fim. Ele abriu um assunto (Reestudar, assunto da semana, abertura no Aprender) e voltou:
    // o Bloco pergunta antes de contar como estudado.
    function htmlConfirmar() {
        const v = estudoAberto();
        if (!v) return '';
        const trav = (ctx.reestudar() || []).find((x) => x.materia === v.materia && x.assunto === v.assunto);
        const sem = semanaDe(diaDeHoje());
        const daSemana = sem && sem.confirmada && sem.novos.some((x) => x.materia === v.materia && x.assunto === v.assunto);
        const efeitos = [trav ? `${trav.n} ${trav.n === 1 ? 'questão travada volta' : 'questões travadas voltam'} para a revisão` : '', daSemana ? 'conta na meta da semana' : ''].filter(Boolean);
        return `
            <section class="bd-sec bd-confirmar" aria-labelledby="bd-h-conf">
                <h3 id="bd-h-conf" class="bd-h">${icone('livro')}Terminou de estudar ${esc(v.assunto)}?</h3>
                <p class="bd-linha">Você abriu os cartões deste assunto (${esc(v.materia)}). Só conta como estudado quando você confirmar${efeitos.length ? `: ${efeitos.join(' e ')}` : ''}.</p>
                <div class="bd-acoes">
                    <button type="button" class="ce-btn principal" data-bd="conf-sim">${icone('certo')}Sim, estudei</button>
                    <button type="button" class="ce-btn" data-bd="conf-continuar">${icone('livro')}Continuar lendo</button>
                    <button type="button" class="bd-mini" data-bd="conf-nao">Agora não</button>
                </div>
            </section>`;
    }
    const CHAVE_METAS_ABERTA = 'focopro_metas_aberta';   // v293: dia em que ele abriu a seção (volta recolhida no dia seguinte)
    let resumoMetas = null;
    el.addEventListener('toggle', (e) => {
        const c = e.target.classList;
        if (!c) return;
        if (c.contains('bd-passos-det')) passosAbertos = e.target.open;
        else if (c.contains('bd-trocar')) trocarAberto = e.target.open;
        else if (c.contains('bd-r3-todos')) r3Aberto = e.target.open;
        else if (c.contains('ms-det')) {
            try { if (e.target.open) localStorage.setItem(CHAVE_METAS_ABERTA, diaDeHoje()); else localStorage.removeItem(CHAVE_METAS_ABERTA); } catch (x) { /* só na tela */ }
        }
    }, true);
    function mudarSemana(fn) {
        const dd = dadosDaSemana();
        const s = fn(semanaAtual(dd));
        guardarSemana(s);
        if (ctx.aoMudarMetas) ctx.aoMudarMetas();
        desenhar();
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
            // v290: o Reestudar diz QUAL assunto e por quê (não é a fila de revisão)
            const tr = p.id === 'reestudar' ? (ctx.reestudar() || [])[0] : null;
            if (tr) Object.assign(proximoPasso, {
                titulo: `Reestudar: ${tr.assunto}`,
                botao: 'Ler os cartões do assunto',
                porque: `${tr.materia}. ${tr.n} ${tr.n === 1 ? 'questão sua travou' : 'questões suas travaram'} aqui (3 erros cada). Não é a fila de revisão: são essas questões que voltam para a revisão depois que você confirmar que estudou o assunto.`,
            });
        }
        const mist = listaMisturadas();
        const r3 = dadosRegra3(ctx).r.lista;
        const posAtr = new Map(atrasadasPelaProva().map((m, i) => [m.materia, i]));
        const porAtr = (a, b2) => (posAtr.has(a.materia) ? posAtr.get(a.materia) : 99) - (posAtr.has(b2.materia) ? posAtr.get(b2.materia) : 99);
        const labVoltando = {};
        ['bd', 'tx', 'nf', 'es', 'pt', 'rlm'].forEach((a) => { const n = itensQueVoltam(a, undefined, 99).length; if (n) { const k = ['es', 'pt', 'rlm'].includes(a) ? a : 'bd'; labVoltando[k] = (labVoltando[k] || 0) + n; } });
        const labPorMateria = {};
        Object.entries(MATERIA_DA_AREA).forEach(([a, m]) => { if (!labPorMateria[m]) labPorMateria[m] = ['es', 'pt', 'rlm'].includes(a) ? a : 'bd'; });
        let horas = 2; try { horas = Number(ctx.horas && ctx.horas()) || 2; } catch (e) { /* perfil */ }
        const hoje = new Date();
        // v289: a semana confirmada diz onde ele está (só celular, navio 1 h) e a prioridade
        const aj = ajusteDoDia(semanaDe(diaLocal()));
        if (aj && aj.horas) horas = aj.horas;
        const telaCelular = typeof matchMedia === 'function' && matchMedia('(max-width: 720px)').matches;
        return {
            hoje: diaLocal(), diaSemana: hoje.getDay(), horas,
            celular: telaCelular || Boolean(aj && aj.celular), semanaCelular: Boolean(aj && aj.celular),
            foco: aj ? aj.foco : 'equilibrado', labArea: aj ? aj.area : null,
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
        return iaAgora.erro ? `<p class="bd-agora-ia-erro" role="alert">${esc(iaAgora.erro)}</p>` : '';
    }
    // v293: o link "Por que nesta ordem?" fica ao lado do botão do Agora
    function linkIAAgora(ia) {
        if (ia || iaAgora.carregando) return '';
        if (navigator.onLine === false) return '<span class="bd-agora-ia-off">Com internet, a IA explica esta ordem.</span>';
        return `<button type="button" class="bd-link bd-agora-ia-btn" data-bd="agora-ia">${icone('ia')}Por que nesta ordem?</button>`;
    }
    // v293: no "Depois, se der tempo", uma linha curta por item (o porquê inteiro fica no item principal)
    function curto(o, e) {
        const a = o.acao || {};
        const mist = e.misturadas || { total: 0, feitas: 0 };
        switch (o.id) {
        case 'fila': return 'Erros e questões no dia certo de voltar';
        case 'teoria': return `${nomeCurto(a.materia)} · menos de 60% na última sessão`;
        case 'repetir': return `${nomeCurto(a.materia)} · ainda abaixo de 75% nas duas últimas sessões`;
        case 'misturadas': return mist.feitas ? `${mist.feitas} de ${mist.total} feitas · faltam ${mist.total - mist.feitas}` : `${mist.total} questões de assuntos já estudados, sem avisar o assunto`;
        case 'cartoes': return `${e.cartoes} para revisar${e.cartoes > LIMITE_HOJE ? ` · ${LIMITE_HOJE} por vez` : ' · poucos minutos'}`;
        case 'simulado-queda': return 'Regra do simulado: treinar a matéria nesta semana';
        case 'prova': return 'Prova anterior inteira, com tempo';
        case 'bolso': return 'Banco de Dados, Redes e o Plantão de TI, no celular';
        case 'jogo': return 'Leve, como pausa';
        default: return String(o.id).startsWith('passo-') ? `Passo ${Math.min(e.passosFeitos + 1, e.passosTotal)} de ${e.passosTotal} de hoje` : o.porque;
        }
    }
    let minutosAgora = null;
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
        minutosAgora = a.tudoFeito ? 0 : a.minutos;
        const cab = '<h3 id="bd-h-agora" class="sr-only">Agora</h3>';
        if (a.tudoFeito) {
            return `<section class="bd-sec bd-agora" aria-labelledby="bd-h-agora">${cab}<div class="bd-agora-principal bd-agora-fim"><p class="bd-ok">${icone('certo')}Tudo o que o app tinha para hoje está feito. Descanse ou faça um extra leve.</p></div></section>`;
        }
        const p = a.principal;
        // Misturadas e Cartões não somem: se o tempo do dia cortou, entram no fim da lista
        const ids = new Set(agoraLista.map((o) => o.id));
        const mist = e.misturadas || { total: 0, feitas: 0 };
        const tambem = [];
        if (mist.total && mist.feitas < mist.total && !ids.has('misturadas')) tambem.push({ id: 'misturadas', titulo: 'Misturadas do dia', botao: mist.feitas ? 'Continuar' : 'Começar', acao: { tipo: 'misturadas' } });
        if (e.cartoes > 0 && !ids.has('cartoes')) tambem.push({ id: 'cartoes', titulo: 'Cartões de hoje', botao: 'Revisar', acao: { tipo: 'cartoes' } });
        const linha = (o, i, cl = '') => `<li class="bd-agora-extra${cl}"><div><b>${esc(o.titulo)}</b><span>${esc(curto(o, e))}${o.onde ? ` · ${esc(o.onde)}` : ''}</span></div>${botaoAgora(o, i, false)}</li>`;
        const extras = a.extras.map((o, i) => linha(o, i + 1)).join('') + tambem.map((o) => linha(o, -1, ' bd-agora-tambem')).join('');
        return `
            <section class="bd-sec bd-agora" aria-labelledby="bd-h-agora">${cab}
                <div class="bd-agora-principal">
                    <p class="bd-agora-rot">Agora · cerca de ${p.minutos} min</p>
                    <p class="bd-agora-tit">${esc(p.titulo)}</p>
                    <p class="bd-agora-pq">${esc(p.porque)}</p>
                    <div class="bd-agora-linha">${botaoAgora(p, 0, true)}${linkIAAgora(ia)}</div>
                    ${htmlIAAgora(ia)}
                </div>
                ${extras ? `<h3 class="bd-h bd-depois-h">Depois, se der tempo</h3><ul class="bd-agora-lista">${extras}</ul>` : ''}
                <p class="bd-agora-rodape">Escolhido pelos seus dados${ia ? ', na ordem ajustada pela IA (só entre as opções do app)' : ', na ordem do Protocolo'} · seu perfil: ${estadoHoras()} h por dia</p>
            </section>`;
    }

    // v281 (Protocolo, passo 6): 10 questões de assuntos já estudados, misturadas, sem avisar o assunto
    function listaMisturadas() {
        try {
            return misturadasDeHoje({ questoes: ctx.questoes(), historico: ctx.historico(), bloco: ctx.bloco(), atrasadas: atrasadasPelaProva().map((m) => m.materia), estudado: (m, a) => ehEstudado(m, a) });
        } catch (e) { return { ids: [] }; }
    }
    // v280 (Aprender 3.0): cartões já lidos que venceram hoje (carregados depois de abrir). v293: entram só pelo Agora.
    let todosCartoes = null;

    // v279: Regra 3 do Protocolo (substitui o "Onde focar" da v255): os dados decidem avançar ou repetir
    let lista3 = [], r3Aberto = false;
    const PONTOS_R3 = [['teoria', 'voltar à teoria'], ['debate', 'para a Sala de Aula'], ['repete', 'repetir'], ['confirma', 'confirmar'], ['avanca', 'avançar']];
    function htmlRegra3() {
        const { r, velho } = dadosRegra3(ctx);
        const cab = '<h3 id="bd-h-focar" class="bd-h">Avançar ou repetir</h3>';
        const REGRA = 'Regra 3: nas duas últimas sessões do assunto, 75% ou mais e nenhum erro com certeza → avança; 60 a 74% ou erro com certeza → repete com questões novas; abaixo de 60% → volta à teoria. Sessão = dia com 3 ou mais questões novas ou que voltaram depois de 7 dias.';
        if (velho && !r.lista.length) {
            return `<section class="bd-sec bd-focar" aria-labelledby="bd-h-focar">${cab}
                <p class="bd-linha">Com internet, o app lê o seu histórico uma vez e decide por assunto.</p></section>`;
        }
        if (!r.lista.length) {
            return `<section class="bd-sec bd-focar" aria-labelledby="bd-h-focar">${cab}
                <p class="bd-linha">Ainda nenhum assunto com sessão (3 ou mais questões novas no mesmo dia e assunto).</p></section>`;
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
            return x.novas ? `<button type="button" class="bd-mini" data-bd="r3-praticar" data-i="${i}">${icone('repetir')}Praticar</button>` : '';
        };
        const extra = (x) => {
            if (x.estado === 'debate') return ' Leve este assunto para a Sala de Aula: explique sem olhar e deixe a Sala cobrar.';
            if ((x.estado === 'repete' || x.estado === 'confirma') && !x.novas) return ' Sem questões novas no banco: a próxima sessão vem das que voltarem depois de 7 dias.';
            return '';
        };
        const ponto = (k) => `<i class="bd-ponto bd-ponto-${k}" aria-hidden="true"></i>`;
        const linha = (x, i) => `<li class="bd-focar-li bd-r3-${x.estado}"><div><b>${ponto(x.estado)}${esc(x.assunto)}</b>
            <span>${esc(ESTADOS[x.estado].rotulo)} · ${esc(nomeCurto(x.materia))}${posAtr.has(x.materia) ? ' (atrasada na prova)' : ''} · ${esc(x.motivo)}.${esc(extra(x))}${x.novas ? ` ${x.novas} ${x.novas === 1 ? 'questão nova' : 'questões novas'} no banco.` : ''}</span></div>${botao(x, i)}</li>`;
        const c = r.contagem;
        const resumo = PONTOS_R3.filter(([k]) => k !== 'debate' || c[k])
            .map(([k, t]) => `<span class="bd-r3-n bd-r3-${k}">${ponto(k)}<b>${c[k] || 0}</b> ${t}</span>`).join('');
        return `
            <section class="bd-sec bd-focar" aria-labelledby="bd-h-focar">${cab}
                <p class="bd-r3-resumo">${resumo}</p>
                <details class="bd-det bd-r3-todos"${r3Aberto ? ' open' : ''}><summary>Ver todos (${r.lista.length})</summary>
                    ${acao.length ? `<p class="bd-sem-rot">Antes de assunto novo</p><ul class="bd-reest-lista">${acao.slice(0, 6).map((x, i) => linha(x, i)).join('')}</ul>${acao.length > 6 ? `<p class="bd-linha">E mais ${acao.length - 6}.</p>` : ''}` : '<p class="bd-linha">Nenhum assunto precisa voltar: pode seguir com assunto novo.</p>'}
                    ${confirma.length ? `<p class="bd-sem-rot">Falta 1 sessão para avançar</p><ul class="bd-reest-lista">${confirma.slice(0, 4).map((x, i) => linha(x, acao.slice(0, 6).length + i)).join('')}</ul>` : ''}
                    ${avanca.length ? `<p class="bd-sem-rot">Podem avançar</p><ul class="bd-reest-lista">${avanca.map((x) => `<li class="bd-focar-li"><div><b>${ponto('avanca')}${esc(x.assunto)}</b><span>${esc(nomeCurto(x.materia))} · ${esc(x.motivo)}.</span></div></li>`).join('')}</ul>` : ''}
                    <p class="bd-regra">${esc(REGRA)}</p>
                </details>
            </section>`;
    }
    const ACAO_PASSO = {
        revisar: ['fila', 'Abrir a fila'], 'erros-bloco': ['caderno', 'Erros do assunto'], rever: ['rever', 'Abrir no Aprender'],
        questoes: ['praticar', 'Praticar o assunto'], caderno: ['caderno-geral', 'Abrir o Caderno'], refazer: ['caderno-geral', 'Abrir o Caderno'],
        anotacoes: ['anotacoes', 'Abrir as anotações'], simulado: ['simulado', 'Abrir o Simulado'], analise: ['caderno-geral', 'Abrir o Caderno'],
        cartao: ['aprender', 'Abrir o Aprender'], reestudar: ['reestudar-ir', 'Ler no Aprender']
    };
    function htmlSequencia(sit) {
        const b = ctx.bloco();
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
                    ${acao && !p.feito ? `<button type="button" class="ce-btn bd-passo-btn" data-bd="${acao[0]}">${acao[1]}</button>` : ''}
                </div>
            </li>`;
        });
        return `<ol class="bd-passos" aria-label="Passos de hoje">${itens.join('')}</ol>`;
    }

    function desenhar() {
        const t = ctx.tipo();
        const b = ctx.bloco();
        // Assunto do bloco: obrigatório no dia de assunto novo; nos outros, só aparece se já existe
        // v293: duas colunas. A: decisões (só quando existem), Agora e Depois, Reestudar, Avançar ou repetir.
        // B (contexto): Hoje é dia de (com os passos), Minha semana e as metas, Assunto do bloco, retestes.
        resumoMetas = null;
        const metas = htmlMetas();
        const decisoes = htmlConfirmar() + htmlPendencia() + htmlBlocoOntem() + htmlRetestesHoje() + (resumoMetas && !resumoMetas.confirmada ? metas : '');
        const colA = decisoes + htmlAgora() + htmlReestudar() + htmlRegra3();
        const colB = htmlTipo() + htmlSemana() + (resumoMetas && resumoMetas.confirmada ? metas : '') + (t.tipo === 'novo' || b ? htmlBloco() : '') + htmlRetestes();
        corpo.innerHTML = `<div class="bd-grade"><div class="bd-col bd-col-a">${colA}</div><div class="bd-col bd-col-b">${colB}</div></div>`;
        desenharTopo(t);
    }
    function desenharTopo(t) {
        const info = TIPOS[t.tipo];
        const partes = [NOMES_DIA[new Date().getDay()], info.dia, minutosAgora ? `cerca de ${minutosAgora} min` : minutosAgora === 0 ? 'tudo feito' : ''].filter(Boolean);
        el.querySelector('.bd-topo-sub').textContent = partes.join(' · ');
        const m = resumoMetas;
        el.querySelector('.bd-topo-metas').innerHTML = !m ? '' : m.confirmada
            ? `<button type="button" class="bd-topo-btn" data-bd="ms-ir" aria-label="Metas da semana, ${m.periodo}: ${m.cumpridas} de ${m.total} cumpridas. Ver as metas">
                <span class="bd-topo-rot">Metas da semana · ${m.periodo}</span>
                <span class="bd-topo-barra"><span class="bd-barra" aria-hidden="true"><i style="width:${m.pct}%"></i></span><b>${m.cumpridas} de ${m.total}</b></span></button>`
            : `<button type="button" class="bd-topo-btn" data-bd="ms-ir"><span class="bd-topo-rot">Metas da semana · ${m.periodo}</span><span class="bd-topo-barra"><b>a confirmar</b></span></button>`;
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
            if (acao === 'reestudar-ir') { abrirEstudo(x.materia, x.assunto); fechar(); return ctx.aoRever({ materia: x.materia, assunto: x.assunto }); }
            ctx.aoLiberar(x.ids); confirmarEstudo(x.materia, x.assunto); marcarFeito('reestudar'); return desenhar();   // liberar antes: o aviso conta as que voltaram
        }
        // v290: confirmação do estudo aberto
        if (acao === 'conf-sim' || acao === 'conf-continuar' || acao === 'conf-nao') {
            const v = estudoAberto();
            if (!v) return desenhar();
            if (acao === 'conf-nao') { fecharEstudo(); return desenhar(); }
            if (acao === 'conf-continuar') { fechar(); return ctx.aoRever({ materia: v.materia, assunto: v.assunto }); }
            const trav = (ctx.reestudar() || []).find((x) => x.materia === v.materia && x.assunto === v.assunto);
            if (trav) { ctx.aoLiberar(trav.ids); marcarFeito('reestudar'); }
            confirmarEstudo(v.materia, v.assunto);
            if (b && b.materia === v.materia && b.assunto === v.assunto && ctx.tipo().tipo === 'novo') marcarFeito('rever');
            return desenhar();
        }
        // v288: metas da semana. v293: o atalho do cabeçalho abre as metas e rola até elas
        if (acao === 'ms-ir') {
            const det = el.querySelector('.ms-det');
            if (det && !det.open) det.open = true;
            el.querySelector('.bd-metas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }
        if (acao === 'ms-ctx') return mudarSemana((x) => aplicarContexto(x, { ...(x.contexto || {}), [alvo.dataset.campo]: alvo.dataset.valor }));
        if (acao === 'ms-extra') {
            const tipo = alvo.dataset.tipo;
            if (tipo === 'cartoes') {
                const bt = el.querySelector('[data-bd="cartoes-hoje"]');
                if (bt) return bt.click();
                // sem cartão vencendo hoje: os cartões do próximo assunto novo da semana
                const sem = semanaDe(diaDeHoje()), dd = dadosDaSemana();
                const prox = sem && sem.novos.find((x) => { const q = dd.quando(x.materia, x.assunto); return !(q.ms || q.dia); });
                fechar();
                return ctx.aoRever(prox || (sem && sem.novos[0]) || {});
            }
            fechar();
            if (tipo === 'lab') return ctx.aoLab(alvo.dataset.area || 'bd');
            return ctx.aoBolso ? ctx.aoBolso() : null;
        }
        if (acao === 'mt-confirmar') return mudarSemana((x) => ({ ...x, confirmada: true, confirmadaEm: Date.now() }));
        if (acao === 'mt-tirar') return mudarSemana((x) => tirarReforco(x, Number(alvo.dataset.i) || 0));
        if (acao === 'mt-trocar') { const i = Number(alvo.dataset.i) || 0; return escolherAssunto((m, a) => mudarSemana((x) => trocarNovo(x, i, m, a))); }
        if (acao === 'mt-estudar') { const x = { materia: alvo.dataset.m, assunto: alvo.dataset.a }; if (!alvo.closest('.ms-foco') && (!b || b.assunto !== x.assunto)) ctx.aoEscolher(x.materia, x.assunto); abrirEstudo(x.materia, x.assunto); fechar(); return ctx.aoRever(x); }
        if (acao === 'mt-praticar') { fechar(); return ctx.aoPraticar({ materia: alvo.dataset.m, assunto: alvo.dataset.a }); }
        if (acao === 'mt-caderno') { fechar(); return ctx.aoCaderno(alvo.dataset.a ? { materia: alvo.dataset.m, assunto: alvo.dataset.a } : null); }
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
            if (a.tipo === 'bolso' && ctx.aoBolso) { fechar(); return ctx.aoBolso(); }
            if (a.tipo === 'prova') { fechar(); return document.querySelector('.menu-item[data-acao="relatorios"]')?.click(); }
            if (a.tipo === 'passo') { passosAbertos = true; desenhar(); el.querySelector('.bd-passo.atual')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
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
        if (acao === 'rever') { if (b) abrirEstudo(b.materia, b.assunto); fechar(); return ctx.aoRever(b); }   // v290: confirma no fim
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
