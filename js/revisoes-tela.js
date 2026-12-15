// ============================================================
// js/revisoes-tela.js - Tela "Revisões" do menu (FocoPro)
// ============================================================
// Pedido do Nathan em 30/11/2026: um espaço inteiro para a revisão, onde ele vê as questões que
// estão para revisar, quantas vezes errou, se foi com dúvida ou com certeza, justifica o erro e
// pode tirar do banco de revisão as questões que não fazem sentido (teste, avançadas demais).
// A tela só lê o histórico; mudar a agenda é com js/revisao.js (excluir/devolver).

import { esc } from './ui.js';
import { icone } from './icones.js';
import { venceHoje, formatarDiaCurto, excluirDaRevisao, devolverARevisao, TETO_DIARIO, compararPrioridade, planejarDistribuicao, aplicarDistribuicao, totalAdiadas, desfazerDistribuicao, somarDias } from './revisao.js';
import { diaLocal } from './storage.js';
import { TIPOS_ERRO, lerDiagnosticos, gravarDiagnostico } from './bloco.js';
import { plural } from './util.js';

const PAGINA = 10;
export const ABAS = [['hoje', 'Para revisar'], ['agendadas', 'Em espera'], ['fora', 'Fora da revisão']];

/** Em qual aba a questão aparece (ou null se não está no banco de revisão). */
export function abaDe(h, hoje = diaLocal()) {
    if (!h || !(h.tentativas > 0)) return null;
    if (h.excluidaRevisao) return 'fora';
    if (!h.revisaoEm) return null;
    return venceHoje(h, hoje) ? 'hoje' : 'agendadas';
}

/** Itens da tela: { q, h, aba }. Mais atrasadas primeiro; erro com certeza antes. */
export function listarRevisoes(questoes, historico, hoje = diaLocal()) {
    return (questoes || [])
        .map((q) => ({ q, h: historico && historico[String(q.id)] }))
        .map((i) => ({ ...i, aba: abaDe(i.h, hoje) }))
        .filter((i) => i.aba)
        .sort((a, b) => compararPrioridade(a.h, b.h, a.q.id, b.q.id));
}

/** Como foi a última resposta, em palavras: "Errou com certeza", "Acertou na dúvida"... */
export function descricaoUltima(h) {
    if (!h || !h.ultimaResposta) return '';
    const verbo = h.ultimaResposta === 'errado' ? 'Errou' : 'Acertou';
    const como = h.ultimaConfianca === 'duvida' ? 'na dúvida' : 'com certeza';
    return `${verbo} ${como}`;
}

// Tipos para filtrar (pedido de 30/11): como foi a última resposta
export const TIPOS_FILTRO = [
    ['errou-certeza', 'Errei com certeza'],
    ['errou-duvida', 'Errei na dúvida'],
    ['acertou-duvida', 'Acertei na dúvida'],
    ['acertou-certeza', 'Acertei com certeza']
];
export function tipoDe(h) {
    if (!h) return '';
    if (h.ultimaResposta === 'errado') return h.ultimaConfianca === 'duvida' ? 'errou-duvida' : 'errou-certeza';
    return h.ultimaConfianca === 'duvida' ? 'acertou-duvida' : 'acertou-certeza';
}

/** Pergunta de justificativa, conforme o caso. */
export function perguntaJustificar(h) {
    if (!h) return 'Anote o motivo';
    if (h.ultimaResposta === 'errado') return h.ultimaConfianca === 'duvida' ? 'Errei na dúvida: o que faltou?' : 'Errei com certeza: por que eu estava tão seguro?';
    return h.ultimaConfianca === 'duvida' ? 'Acertei na dúvida: o que me deixou inseguro?' : 'Anote o motivo';
}

const nomeTipo = (id) => (TIPOS_ERRO.find((t) => t.id === id) || {}).nome || '';

/**
 * opcoes.questoes, opcoes.historico: dados atuais (o histórico é o mesmo objeto do app)
 * opcoes.aoRefazer(lista): refaz as questões no modo Foco
 * opcoes.aoMudar(): chamada depois de tirar/devolver (o app salva o histórico e atualiza os números)
 * opcoes.naFila(id): a questão está na fila de hoje?
 */
export function abrirRevisoes({ questoes, historico, aoRefazer, aoMudar = () => {}, naFila = () => false, bloco = null, aoBloco = () => {}, limpeza = null }) {
    if (document.querySelector('.rv-tela')) return;
    const focoAntes = document.activeElement;
    let aba = 'hoje', materia = '', tipo = '', busca = '', mostrando = PAGINA;
    const marcadas = new Set(); // questões escolhidas para refazer
    const composicao = {};      // quantas de cada categoria no lote por composição
    let listaAtual = [];        // itens que passam pelos filtros agora
    let distribuindo = null;    // plano em prévia, esperando confirmação
    let editando = null;      // id da questão com o painel de justificativa aberto
    let rascunho = { tipo: '', texto: '' };
    let confirmando = null;   // id da questão pedindo confirmação para sair da revisão
    let aviso = '';           // mensagem curta depois de uma ação

    const el = document.createElement('div');
    el.className = 'ce-tela rv-tela';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'rv-titulo');
    el.innerHTML = `
        <header class="ce-topo">
            <div>
                <h2 id="rv-titulo" class="ce-titulo">${icone('refazer', 'ic-azul')}Revisões</h2>
                <p class="ce-sub" aria-live="polite"></p>
            </div>
            <button type="button" class="ce-sair" data-rv="fechar" aria-label="Fechar as revisões">${icone('fechar')}</button>
        </header>
        <div class="ce-corpo">
            ${limpeza ? `<section class="rv-limpeza${limpeza.feita ? ' rv-limpeza-feita' : ''}" aria-label="Limpar a revisão">
                <p class="rv-limpeza-txt">${limpeza.feita
                    ? `${limpeza.guardadas ? `<b>${plural(limpeza.guardadas, 'questão guardada', 'questões guardadas')}</b> até você estudar o assunto.` : '<b>Revisão limpa:</b> só assuntos que você estudou.'} Elas voltam quando você abre os cartões do assunto ou marca "Aprendi".`
                    : '<b>Tem questão de assunto que você nunca estudou na revisão?</b> Marque o que você já estudou e o resto fica guardado até você estudar.'}</p>
                <button type="button" class="rv-limpeza-btn" data-rv="limpar">${limpeza.feita ? 'Rever a limpeza' : 'Limpar a revisão'}</button>
            </section>` : ''}
            <section class="rv-hero" hidden></section>
            ${bloco ? `<section class="rv-bloco" aria-label="Bloco do dia">
                <p class="rv-bloco-rotulo">Bloco do dia</p>
                <p class="rv-bloco-titulo">${esc(bloco.titulo || 'Nenhum bloco escolhido')}</p>
                ${bloco.titulo ? `<p class="rv-linha">${esc(bloco.sub)}</p>` : ''}
                <div class="ce-acoes"><button type="button" class="ce-btn" data-rv="bloco">${bloco.tem ? 'Continuar bloco' : 'Escolher bloco'}</button>${bloco.retestes ? `<button type="button" class="ce-btn" data-rv="bloco">Ver retestes (${bloco.retestes})</button>` : ''}</div>
            </section>` : ''}
            <div class="ce-estados rv-abas"></div>
            <div class="rv-distribuir" hidden></div>
            <details class="rv-mais rv-por-materia" hidden><summary>Por matéria</summary>
                <div class="ce-materias"></div>
                <div class="rv-resumo" hidden><p class="rv-mais-rot">Quantas de cada tipo em cada matéria (toque num número para filtrar)</p><div class="rv-resumo-corpo"></div></div>
            </details>
            <details class="rv-mais rv-personalizar" hidden><summary>Personalizar lote</summary>
                <p class="rv-mais-rot">Filtrar pelo tipo da última resposta</p>
                <div class="ce-materias rv-tipos"></div>
                <div class="rv-lote" hidden><p class="rv-mais-rot">Montar lote por composição</p><div class="rv-lote-corpo"></div></div>
                <input type="search" class="ce-busca" placeholder="Buscar por assunto ou texto" aria-label="Buscar nas revisões" autocomplete="off">
            </details>
            <p class="rv-aviso" role="status" aria-live="polite" hidden></p>
            <p class="ce-uso rv-explica"></p>
            <div class="ce-lista"></div>
        </div>
        <div class="rv-barra" hidden>
            <button type="button" class="ce-btn principal" data-rv="refazer-marcadas"></button>
            <button type="button" class="ce-btn" data-rv="limpar-marcadas">Limpar</button>
        </div>`;
    document.body.appendChild(el);
    document.body.classList.add('modo-caderno');

    const fechar = () => {
        document.removeEventListener('keydown', aoTeclar, true);
        el.remove();
        document.body.classList.remove('modo-caderno');
        if (focoAntes && focoAntes.focus) focoAntes.focus();
    };
    const aoTeclar = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); } };
    document.addEventListener('keydown', aoTeclar, true);

    const sub = el.querySelector('.ce-sub');
    const elAbas = el.querySelector('.rv-abas');
    const elMaterias = el.querySelector('.ce-materias:not(.rv-tipos)');
    const elLista = el.querySelector('.ce-lista');
    const elAviso = el.querySelector('.rv-aviso');
    const elExplica = el.querySelector('.rv-explica');
    const elTipos = el.querySelector('.rv-tipos');
    const elResumo = el.querySelector('.rv-resumo');
    const elLote = el.querySelector('.rv-lote');
    const elDistribuir = el.querySelector('.rv-distribuir');
    const elBarra = el.querySelector('.rv-barra');
    const elHero = el.querySelector('.rv-hero');
    const elPorMateria = el.querySelector('.rv-por-materia');
    const elPersonalizar = el.querySelector('.rv-personalizar');
    let loteRecomendado = [];

    const EXPLICA = {
        hoje: 'Já chegaram na data. Para escolher outras além do lote, marque as caixinhas.',
        agendadas: 'Estas esperam a data marcada para voltar. Não são atraso.',
        fora: 'Você tirou estas da revisão. Elas continuam no banco de questões, só não entram mais na fila. Dá para devolver.'
    };

    function painelJustificar(q, h) {
        const id = String(q.id);
        return `
            <div class="ce-diag rv-just">
                <label class="ce-diag-rotulo" for="rv-t-${esc(id)}">${esc(perguntaJustificar(h))}</label>
                <textarea id="rv-t-${esc(id)}" class="ce-diag-texto" rows="3" maxlength="300" placeholder="Escreva com suas palavras (opcional)">${esc(rascunho.texto)}</textarea>
                <p class="ce-diag-rotulo">Qual foi o tipo?</p>
                <div class="ce-diag-tipos">${TIPOS_ERRO.map((t) => `<button type="button" class="ce-chip${rascunho.tipo === t.id ? ' ativo' : ''}" data-rv="tipo" data-v="${t.id}" aria-pressed="${rascunho.tipo === t.id}" title="${esc(t.ajuda)}">${esc(t.nome)}</button>`).join('')}</div>
                <p class="ce-diag-ajuda">${rascunho.tipo ? esc((TIPOS_ERRO.find((t) => t.id === rascunho.tipo) || {}).ajuda || '') : 'Toque num tipo para salvar.'}</p>
                <div class="ce-acoes">
                    <button type="button" class="ce-btn principal" data-rv="salvar-just"${rascunho.tipo ? '' : ' disabled'}>Salvar</button>
                    <button type="button" class="ce-btn" data-rv="cancelar-just">Cancelar</button>
                </div>
            </div>`;
    }

    function cartao({ q, h, aba: a }) {
        const id = String(q.id);
        const diag = lerDiagnosticos()[id];
        const erros = h.erros || 0, acertos = h.acertos || 0;
        const ultima = descricaoUltima(h);
        let volta = '';
        if (a === 'hoje') volta = naFila(q.id) ? 'Na fila de hoje' : 'Vence hoje';
        else if (a === 'agendadas') volta = `Volta em ${formatarDiaCurto(h.revisaoEm)}`;
        else volta = 'Fora da revisão';
        const jaCerteza = h.jaErrouComCerteza && !(h.ultimaResposta === 'errado' && h.ultimaConfianca !== 'duvida');
        const emEdicao = editando === id;
        return `
            <article class="ce-item rv-item" data-id="${esc(id)}">
                <div class="rv-topo">
                    ${a !== 'fora' ? `<label class="rv-marcar" title="Escolher para refazer"><input type="checkbox" data-rv="marcar"${marcadas.has(id) ? ' checked' : ''}> <span class="sr-only">Escolher para refazer</span></label>` : ''}
                    <p class="ce-meta">${esc(q.materia || 'Geral')} · ${esc(q.assunto || 'Geral')}</p>
                </div>
                <p class="ce-pergunta">${esc(q.pergunta || '')}</p>
                <p class="rv-linha"><span class="rv-selo">${esc(ultima || 'Sem resposta')}</span> ${plural(erros, 'erro', 'erros')} · ${plural(acertos, 'acerto', 'acertos')} · ${esc(volta)}${jaCerteza ? ' · já errou com certeza antes' : ''}</p>
                ${diag ? `<p class="ce-diag-feito rv-motivo"><b>${esc(nomeTipo(diag.tipo))}</b>${diag.texto ? ' · ' + esc(diag.texto) : ''} <button type="button" class="bd-link" data-rv="editar">Editar</button></p>` : ''}
                ${emEdicao ? painelJustificar(q, h) : ''}
                ${confirmando === id ? `<div class="rv-confirma" role="alertdialog" aria-label="Confirmar">
                    <p>Tirar esta questão da revisão? Ela continua no banco de questões, só não volta mais na fila. Você pode devolver depois.</p>
                    <div class="ce-acoes"><button type="button" class="ce-btn principal" data-rv="confirmar-tirar">Tirar da revisão</button><button type="button" class="ce-btn" data-rv="cancelar-tirar">Cancelar</button></div>
                </div>` : ''}
                <div class="ce-acoes rv-acoes">
                    ${a === 'fora'
                        ? `<button type="button" class="bd-mini principal" data-rv="devolver">${icone('refazer')}Voltar para a revisão</button>`
                        : `<button type="button" class="bd-mini principal" data-rv="refazer">${icone('refazer')}<span>Refazer</span></button>`}
                    ${!diag && !emEdicao ? `<button type="button" class="bd-mini" data-rv="justificar">${icone('lapis')}Justificar</button>` : ''}
                    ${a !== 'fora' && confirmando !== id ? `<button type="button" class="bd-mini rv-tirar" data-rv="tirar">${icone('fechar')}Tirar</button>` : ''}
                </div>
            </article>`;
    }

    function desenhar() {
        const hoje = diaLocal();
        const todos = listarRevisoes(questoes, historico, hoje);
        const por = { hoje: 0, agendadas: 0, fora: 0 };
        todos.forEach((i) => { por[i.aba]++; });
        sub.textContent = todos.length ? `${por.hoje} para revisar · ${por.agendadas} em espera${por.fora ? ` · ${por.fora} fora` : ''}` : '';
        elAbas.innerHTML = ABAS.map(([id, nome]) =>
            `<button type="button" class="ce-chip ${aba === id ? 'ativo' : ''}" data-rv="aba" data-v="${id}" aria-pressed="${aba === id}">${nome} <span>${por[id]}</span></button>`).join('');
        elExplica.textContent = EXPLICA[aba];

        // v246 (Sala Design, 30/11): no topo, uma ação só. O lote é a fila do dia (a mesma do "Começar a revisão");
        // se a fila acabou, o próximo lote são as primeiras pela prioridade real (compararPrioridade).
        const vencidas = todos.filter((i) => i.aba === 'hoje');
        if (aba === 'hoje' && vencidas.length) {
            const daFila = vencidas.filter((i) => naFila(String(i.q.id)));
            loteRecomendado = daFila.length ? daFila : vencidas.slice(0, TETO_DIARIO);
            const comp = {}; loteRecomendado.forEach((i) => { const t = tipoDe(i.h); comp[t] = (comp[t] || 0) + 1; });
            const compTxt = TIPOS_FILTRO.filter(([t]) => comp[t]).map(([t, nome]) => `${comp[t]} ${nome.toLowerCase().replace('errei', 'errei')}`).join(' · ');
            const resto = vencidas.length - loteRecomendado.length;
            elHero.hidden = false;
            elHero.innerHTML = `<p class="rv-hero-n"><b>${vencidas.length}</b> para revisar</p>
                <p class="rv-linha">${daFila.length ? 'Lote de hoje' : 'Próximo lote'}: <b>${loteRecomendado.length}</b>${compTxt ? ` · ${esc(compTxt)}` : ''}</p>
                <button type="button" class="ce-btn principal rv-hero-btn" data-rv="refazer-lote">▶ Revisar ${daFila.length ? 'o lote de hoje' : 'o próximo lote'} (${loteRecomendado.length})</button>
                <p class="rv-hero-nota">${resto > 0 ? `As outras ${resto} continuam aqui, não somem.` : ''}${por.agendadas ? ` ${por.agendadas} em espera têm data futura: não são atraso.` : ''}</p>
                <details class="rv-ordem"><summary>Em que ordem o lote vem?</summary><p>Errei com certeza, errei na dúvida, acertei na dúvida e acertei com certeza; entre iguais, a que venceu antes.</p></details>
                ${resto > 0 && !distribuindo ? `<button type="button" class="ce-btn rv-hero-sec" data-rv="distribuir">Espalhar as ${vencidas.length} em lotes de ${TETO_DIARIO} por dia</button>` : ''}`;
        } else { elHero.hidden = true; elHero.innerHTML = ''; loteRecomendado = []; }
        elAviso.hidden = !aviso;
        elAviso.textContent = aviso;

        const daAba = todos.filter((i) => i.aba === aba);
        const mats = {};
        daAba.forEach((i) => { const k = i.q.materia || 'Geral'; mats[k] = (mats[k] || 0) + 1; });
        const listaMats = Object.entries(mats).sort((a, b) => b[1] - a[1]);
        elMaterias.innerHTML = listaMats.length > 1
            ? `<button type="button" class="ce-mat todas ${materia === '' ? 'ativo' : ''}" data-rv="materia" data-v=""><span class="ce-mat-nome">Todas as matérias</span><span class="ce-mat-n">${daAba.length}</span></button>` +
              listaMats.map(([m, n]) => `<button type="button" class="ce-mat ${materia === m ? 'ativo' : ''}" data-rv="materia" data-v="${esc(m)}"><span class="ce-mat-nome">${esc(m)}</span><span class="ce-mat-n">${n}</span></button>`).join('')
            : '';

        elPorMateria.hidden = listaMats.length < 2;
        elPorMateria.querySelector('summary').textContent = materia ? `Por matéria · ${materia}` : 'Por matéria';
        elPersonalizar.hidden = !daAba.length;
        const nomeTipo = (TIPOS_FILTRO.find(([t]) => t === tipo) || [])[1];
        elPersonalizar.querySelector('summary').textContent = nomeTipo || busca.trim() ? `Personalizar lote · ${[nomeTipo, busca.trim() && `“${busca.trim()}”`].filter(Boolean).join(' · ')}` : 'Personalizar lote';

        // Tipo da última resposta (conta dentro da matéria escolhida)
        const daMateria = daAba.filter((i) => !materia || (i.q.materia || 'Geral') === materia);
        const porTipo = {};
        daMateria.forEach((i) => { const t = tipoDe(i.h); porTipo[t] = (porTipo[t] || 0) + 1; });
        elTipos.innerHTML = daAba.length
            ? `<button type="button" class="ce-chip ${tipo === '' ? 'ativo' : ''}" data-rv="tipo-filtro" data-v="">Todas <span>${daMateria.length}</span></button>` +
              TIPOS_FILTRO.map(([id, nome]) => `<button type="button" class="ce-chip ${tipo === id ? 'ativo' : ''}" data-rv="tipo-filtro" data-v="${id}">${nome} <span>${porTipo[id] || 0}</span></button>`).join('')
            : '';

        // Resumo matéria x categoria (só contagens). Tocar num número filtra a lista.
        if (daAba.length && listaMats.length) {
            const cel = (m, t) => daAba.filter((i) => (i.q.materia || 'Geral') === m && tipoDe(i.h) === t).length;
            const aberto = elResumo.open;
            elResumo.hidden = false;
            elResumo.querySelector('.rv-resumo-corpo').innerHTML = `<table class="rv-tabela"><thead><tr><th></th>${TIPOS_FILTRO.map(([, nome]) => `<th>${esc(nome.replace('Errei', 'Errei').replace(' com certeza', ' certeza').replace(' na dúvida', ' dúvida'))}</th>`).join('')}</tr></thead><tbody>${
                listaMats.map(([m]) => `<tr><th scope="row">${esc(m)}</th>${TIPOS_FILTRO.map(([t]) => { const n = cel(m, t); return `<td>${n ? `<button type="button" class="rv-num" data-rv="resumo" data-m="${esc(m)}" data-t="${t}">${n}</button>` : '<span class="rv-zero">0</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
            elResumo.open = aberto;
        } else elResumo.hidden = true;

        // Distribuir: só quando vence mais do que cabe num dia
        const naoCabem = por.hoje > TETO_DIARIO;
        const adiadas = totalAdiadas(historico);
        if (distribuindo) {
            const linhas = distribuindo.lotes.map((l) => `<li><span>${l.dia === hoje ? 'Hoje' : l.dia === somarDias(hoje, 1) ? 'Amanhã' : esc(formatarDiaCurto(l.dia))}</span><b>${l.ids.length}</b></li>`).join('');
            elDistribuir.hidden = false;
            elDistribuir.innerHTML = `<p><b>Distribuir ${distribuindo.total} questões?</b> No máximo ${TETO_DIARIO} por dia: errou com certeza primeiro, acertou com certeza por último.</p><ul class="rv-lotes">${linhas}</ul>
                <div class="ce-acoes"><button type="button" class="ce-btn principal" data-rv="confirmar-distribuir">Distribuir</button><button type="button" class="ce-btn" data-rv="cancelar-distribuir">Cancelar</button></div>`;
        } else if (aba === 'hoje' && adiadas) {
            // v246: o botão de distribuir mora no topo (rv-hero); aqui fica só o "Desfazer"
            elDistribuir.hidden = false;
            elDistribuir.innerHTML = `${adiadas ? `<p class="rv-desfazer">${adiadas} ${adiadas === 1 ? 'questão está' : 'questões estão'} com a data adiada. <button type="button" class="bd-link" data-rv="desfazer-distribuir">Desfazer</button></p>` : ''}`;
        } else { elDistribuir.hidden = true; elDistribuir.innerHTML = ''; }

        // Lote por composição: quantas de cada categoria (na matéria escolhida)
        if (aba === 'hoje' && daMateria.length) {
            const aberto = elLote.open;
            elLote.hidden = false;
            elLote.querySelector('.rv-lote-corpo').innerHTML = `<p class="rv-linha">${materia ? esc(materia) : 'Todas as matérias'}. Escolha quantas de cada tipo; o app marca as de maior prioridade.</p>
                ${TIPOS_FILTRO.map(([t, nome]) => `<label class="rv-qtd"><span>${nome} <i>(${porTipo[t] || 0})</i></span><input type="number" inputmode="numeric" min="0" max="${porTipo[t] || 0}" value="${composicao[t] || 0}" data-rv-q="${t}"></label>`).join('')}
                <div class="ce-acoes"><button type="button" class="ce-btn principal" data-rv="montar-lote">Marcar este lote</button></div>`;
            elLote.open = aberto;
        } else elLote.hidden = true;

        const b = busca.trim().toLowerCase();
        const lista = daMateria.filter((i) =>
            (!tipo || tipoDe(i.h) === tipo) &&
            (!b || `${i.q.assunto || ''} ${i.q.pergunta || ''}`.toLowerCase().includes(b)));
        listaAtual = lista;

        if (!daAba.length) {
            elLista.innerHTML = `<p class="ce-vazio">${aba === 'hoje' ? 'Nada vence hoje. Quando uma questão errada ou na dúvida chegar na data, ela aparece aqui.' : aba === 'agendadas' ? 'Nenhuma revisão agendada.' : 'Você ainda não tirou nenhuma questão da revisão.'}</p>`;
        } else if (!lista.length) {
            elLista.innerHTML = '<p class="ce-vazio">Nada por aqui com esse filtro.</p>';
        } else {
            const n = Math.min(TETO_DIARIO, lista.length);
            elLista.innerHTML =
                (aba !== 'fora' && (materia || tipo || b) ? `<button type="button" class="ce-btn ce-todas" data-rv="refazer-todas">▶ Refazer ${lista.length > TETO_DIARIO ? `as primeiras ${n} filtradas (de ${lista.length})` : `as ${n} filtradas`}</button>` : '') +
                lista.slice(0, mostrando).map(cartao).join('') +
                (lista.length > mostrando ? `<button type="button" class="ce-mais" data-rv="mais">Mostrar mais (${lista.length - mostrando})</button>` : '');
        }
        elBarra.hidden = !marcadas.size;
        const bt = elBarra.querySelector('[data-rv=refazer-marcadas]');
        if (bt) bt.textContent = `▶ Refazer ${marcadas.size} ${marcadas.size === 1 ? 'escolhida' : 'escolhidas'}`;
    }

    const itemDe = (alvo) => alvo.closest('.rv-item');
    const achar = (id) => (questoes || []).find((q) => String(q.id) === String(id));

    el.addEventListener('change', (e) => {
        if (e.target.dataset && e.target.dataset.rv === 'marcar') {
            const id = e.target.closest('.rv-item').dataset.id;
            if (e.target.checked) marcadas.add(id); else marcadas.delete(id);
            const total = marcadas.size;
            elBarra.hidden = !total;
            const bt = elBarra.querySelector('[data-rv=refazer-marcadas]');
            if (bt) bt.textContent = `▶ Refazer ${total} ${total === 1 ? 'escolhida' : 'escolhidas'}`;
        }
    });

    el.addEventListener('input', (e) => {
        if (e.target.dataset && e.target.dataset.rvQ) { composicao[e.target.dataset.rvQ] = Math.max(0, parseInt(e.target.value, 10) || 0); return; }
        if (e.target.classList.contains('ce-diag-texto')) rascunho.texto = e.target.value;
        else if (e.target.classList.contains('ce-busca')) { busca = e.target.value; mostrando = PAGINA; desenhar(); }
    });

    el.addEventListener('click', (e) => {
        const alvo = e.target.closest('[data-rv]');
        if (!alvo) return;
        const acao = alvo.dataset.rv;
        if (acao === 'fechar') return fechar();
        if (acao === 'limpar' && limpeza) { fechar(); return limpeza.aoLimpar(); }   // v287
        if (acao === 'aba') { aba = alvo.dataset.v; materia = ''; tipo = ''; mostrando = PAGINA; editando = confirmando = null; aviso = ''; return desenhar(); }
        if (acao === 'materia') { materia = alvo.dataset.v; mostrando = PAGINA; return desenhar(); }
        if (acao === 'mais') { mostrando += PAGINA; return desenhar(); }

        if (acao === 'resumo') { materia = alvo.dataset.m; tipo = alvo.dataset.t; mostrando = PAGINA; desenhar(); el.querySelector('.ce-lista').scrollIntoView({ block: 'start' }); return; }
        if (acao === 'bloco') { fechar(); aoBloco(); return; }
        if (acao === 'montar-lote') {
            marcadas.clear();
            const base = listarRevisoes(questoes, historico).filter((i) => i.aba === 'hoje' && (!materia || (i.q.materia || 'Geral') === materia));
            TIPOS_FILTRO.forEach(([t]) => {
                base.filter((i) => tipoDe(i.h) === t).slice(0, Number(composicao[t]) || 0).forEach((i) => marcadas.add(String(i.q.id)));
            });
            aviso = marcadas.size ? `${marcadas.size} marcadas. Toque em “Refazer” na barra de baixo.` : 'Nenhuma marcada: ponha as quantidades.';
            return desenhar();
        }
        if (acao === 'tipo-filtro') { tipo = alvo.dataset.v; mostrando = PAGINA; return desenhar(); }
        if (acao === 'refazer-lote') {
            const lista = loteRecomendado.map((i) => i.q);
            fechar(); if (aoRefazer && lista.length) aoRefazer(lista); return;
        }
        if (acao === 'refazer-todas') {
            // Com a lista grande, refaz só as primeiras do dia (meta diária); o resto fica para outro dia
            const lista = listaAtual.slice(0, TETO_DIARIO).map((i) => i.q);
            fechar(); if (aoRefazer && lista.length) aoRefazer(lista); return;
        }
        if (acao === 'refazer-marcadas') {
            const lista = (questoes || []).filter((q) => marcadas.has(String(q.id)));
            fechar(); if (aoRefazer && lista.length) aoRefazer(lista); return;
        }
        if (acao === 'limpar-marcadas') { marcadas.clear(); return desenhar(); }
        if (acao === 'distribuir') { distribuindo = planejarDistribuicao(questoes, historico); desenhar(); if (elDistribuir.scrollIntoView) elDistribuir.scrollIntoView({ block: 'nearest' }); return; }
        if (acao === 'cancelar-distribuir') { distribuindo = null; return desenhar(); }
        if (acao === 'confirmar-distribuir') {
            const n = aplicarDistribuicao(historico, distribuindo);
            const quantas = distribuindo.ficamHoje.length;
            distribuindo = null;
            aviso = `Pronto: ${quantas} ficam para hoje e ${n} foram para os próximos dias.`;
            aoMudar();
            return desenhar();
        }
        if (acao === 'desfazer-distribuir') {
            const n = desfazerDistribuicao(historico);
            aviso = `${n} ${n === 1 ? 'questão voltou' : 'questões voltaram'} para a data que tinham.`;
            aoMudar();
            return desenhar();
        }

        const art = itemDe(alvo);
        const id = art ? art.dataset.id : null;
        const q = id ? achar(id) : null;
        if (!id || !q) return;
        const h = historico[id];

        if (acao === 'refazer') { fechar(); if (aoRefazer) aoRefazer([q]); return; }
        if (acao === 'justificar' || acao === 'editar') {
            const d = lerDiagnosticos()[id];
            rascunho = d ? { tipo: d.tipo, texto: d.texto || '' } : { tipo: '', texto: '' };
            editando = id; confirmando = null; return desenhar();
        }
        if (acao === 'tipo') {
            rascunho.tipo = alvo.dataset.v;
            const caixa = art.querySelector('.ce-diag-texto'); if (caixa) rascunho.texto = caixa.value;
            art.querySelectorAll('[data-rv=tipo]').forEach((b) => { const on = b === alvo; b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); });
            const aj = art.querySelector('.ce-diag-ajuda'); if (aj) aj.textContent = (TIPOS_ERRO.find((t) => t.id === rascunho.tipo) || {}).ajuda || '';
            const bt = art.querySelector('[data-rv=salvar-just]'); if (bt) bt.disabled = false;
            return;
        }
        if (acao === 'salvar-just') {
            if (!rascunho.tipo) return;
            gravarDiagnostico(id, rascunho.tipo, rascunho.texto);
            editando = null; rascunho = { tipo: '', texto: '' }; aviso = 'Justificativa salva.';
            return desenhar();
        }
        if (acao === 'cancelar-just') { editando = null; return desenhar(); }

        if (acao === 'tirar') { confirmando = id; editando = null; return desenhar(); }
        if (acao === 'cancelar-tirar') { confirmando = null; return desenhar(); }
        if (acao === 'confirmar-tirar') {
            if (excluirDaRevisao(historico, id)) {
                confirmando = null; aviso = 'Questão tirada da revisão. Está na aba “Fora da revisão”, caso queira devolver.';
                aoMudar();
            }
            return desenhar();
        }
        if (acao === 'devolver') {
            if (devolverARevisao(historico, id)) {
                aviso = h && h.ultimaResposta === 'errado' ? 'Questão devolvida: volta na fila de hoje.' : `Questão devolvida: volta em ${formatarDiaCurto(historico[id].revisaoEm)}.`;
                aoMudar();
            }
            return desenhar();
        }
    });

    desenhar();
    el.querySelector('.ce-sair').focus();
}

