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
import { TIPOS, ORDEM_TIPOS, situacaoDoDia, alternarFeito } from './dia.js';

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ctx: {
//   assuntos: () => [{ materia, assunto, nQuestoes, nCartoes }],
//   bloco: () => {materia, assunto} | null,  questoes: () => [], historico: () => ({}),
//   retestes: () => [], filaDeHoje: () => número de questões vencidas,
//   aoEscolher(materia, assunto), aoVerTudo(), aoSalvarReteste(r), aoFeitoReteste(r), aoApagarReteste(r),
//   aoAbrirRevisao(), aoCaderno(bloco), aoRever(bloco), aoPraticar(bloco)
// }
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
        function desenhar() {
            const termo = semAcento(busca).trim();
            const casam = lista.filter((a) => !termo || semAcento(a.assunto).includes(termo) || semAcento(a.materia).includes(termo));
            const grupos = new Map();
            casam.forEach((a) => { if (!grupos.has(a.materia)) grupos.set(a.materia, []); grupos.get(a.materia).push(a); });
            caixa.innerHTML = [...grupos.entries()].map(([mat, itens]) =>
                `<p class="sa-grupo">${esc(mat)}</p>` + itens.map((a) =>
                    `<button type="button" class="sa-item" data-materia="${esc(a.materia)}" data-assunto="${esc(a.assunto)}">${esc(a.assunto)}<span class="bd-n"> · ${a.nQuestoes} ${a.nQuestoes === 1 ? 'questão' : 'questões'}${a.nCartoes ? `, ${a.nCartoes} ${a.nCartoes === 1 ? 'cartão' : 'cartões'}` : ''}</span></button>`).join('')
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
        return `
            <section class="bd-sec bd-tipo" aria-labelledby="bd-h-tipo">
                <p class="bd-tipo-rot">Hoje é dia de</p>
                <h3 id="bd-h-tipo" class="bd-tipo-nome"><span aria-hidden="true">${info.ic}</span> ${esc(info.nome)}</h3>
                <p class="bd-linha">${esc(info.resumo[0].toUpperCase() + info.resumo.slice(1))}.</p>
                <p class="bd-tipo-motivo">${t.trocado ? `Você trocou. O app tinha sugerido <b>${esc(TIPOS[t.sugerido].nome)}</b>: ${esc(t.motivo)}` : `Por quê: ${esc(t.motivo)}`}</p>
                <details class="bd-trocar"><summary>Trocar o tipo de hoje</summary>
                    <div class="bd-trocar-op">${ORDEM_TIPOS.map((k) => `<button type="button" class="ce-chip${k === t.tipo ? ' ativo' : ''}" data-bd="tipo" data-tipo="${k}" aria-pressed="${k === t.tipo}">${TIPOS[k].ic} ${esc(TIPOS[k].nome)}</button>`).join('')}</div>
                </details>
            </section>`;
    }

    const PRECISA_BLOCO = new Set(['erros-bloco', 'rever', 'questoes']);
    const ACAO_PASSO = {
        revisar: ['fila', 'Abrir a fila'], 'erros-bloco': ['caderno', 'Erros do assunto'], rever: ['rever', 'Abrir no Aprender'],
        questoes: ['praticar', 'Praticar o assunto'], caderno: ['caderno-geral', 'Abrir o Caderno'], refazer: ['caderno-geral', 'Abrir o Caderno'],
        anotacoes: ['anotacoes', 'Abrir as anotações'], simulado: ['simulado', 'Abrir o Simulado'], analise: ['caderno-geral', 'Abrir o Caderno'],
        cartao: ['aprender', 'Abrir o Aprender']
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
                ${sit.feitos === n ? '<p class="bd-ok">✓ Dia completo. Bom trabalho.</p>' : ''}
            </section>`;
    }

    function desenhar() {
        const t = ctx.tipo();
        const b = ctx.bloco();
        // Assunto do bloco: obrigatório no dia de assunto novo; nos outros, só aparece se já existe
        corpo.innerHTML = htmlTipo() + htmlSequencia() + (t.tipo === 'novo' || b ? htmlBloco() : '') + htmlRetestes();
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
    return { fechar, redesenhar: desenhar };
}
