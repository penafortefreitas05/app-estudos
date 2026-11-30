// ============================================================
// js/revisoes-tela.js - Tela "Revisões" do menu (FocoPro)
// ============================================================
// Pedido do Nathan em 30/11/2026: um espaço inteiro para a revisão, onde ele vê as questões que
// estão para revisar, quantas vezes errou, se foi com dúvida ou com certeza, justifica o erro e
// pode tirar do banco de revisão as questões que não fazem sentido (teste, avançadas demais).
// A tela só lê o histórico; mudar a agenda é com js/revisao.js (excluir/devolver).

import { esc } from './ui.js';
import { icone } from './icones.js';
import { venceHoje, formatarDiaCurto, excluirDaRevisao, devolverARevisao } from './revisao.js';
import { diaLocal } from './storage.js';
import { TIPOS_ERRO, lerDiagnosticos, gravarDiagnostico } from './bloco.js';

const PAGINA = 10;
export const ABAS = [['hoje', 'Para hoje'], ['agendadas', 'Agendadas'], ['fora', 'Fora da revisão']];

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
        .sort((a, b) => {
            const ca = a.h.erroComCerteza ? 0 : 1, cb = b.h.erroComCerteza ? 0 : 1;
            if (ca !== cb) return ca - cb;
            const ra = a.h.revisaoEm || '9999', rb = b.h.revisaoEm || '9999';
            if (ra !== rb) return ra < rb ? -1 : 1;
            return String(a.q.id).localeCompare(String(b.q.id));
        });
}

/** Como foi a última resposta, em palavras: "Errou com certeza", "Acertou na dúvida"... */
export function descricaoUltima(h) {
    if (!h || !h.ultimaResposta) return '';
    const verbo = h.ultimaResposta === 'errado' ? 'Errou' : 'Acertou';
    const como = h.ultimaConfianca === 'duvida' ? 'na dúvida' : 'com certeza';
    return `${verbo} ${como}`;
}

/** Pergunta de justificativa, conforme o caso. */
export function perguntaJustificar(h) {
    if (!h) return 'Anote o motivo';
    if (h.ultimaResposta === 'errado') return h.ultimaConfianca === 'duvida' ? 'Errei na dúvida: o que faltou?' : 'Errei com certeza: por que eu estava tão seguro?';
    return h.ultimaConfianca === 'duvida' ? 'Acertei na dúvida: o que me deixou inseguro?' : 'Anote o motivo';
}

const nomeTipo = (id) => (TIPOS_ERRO.find((t) => t.id === id) || {}).nome || '';
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/**
 * opcoes.questoes, opcoes.historico: dados atuais (o histórico é o mesmo objeto do app)
 * opcoes.aoRefazer(lista): refaz as questões no modo Foco
 * opcoes.aoMudar(): chamada depois de tirar/devolver (o app salva o histórico e atualiza os números)
 * opcoes.naFila(id): a questão está na fila de hoje?
 */
export function abrirRevisoes({ questoes, historico, aoRefazer, aoMudar = () => {}, naFila = () => false }) {
    if (document.querySelector('.rv-tela')) return;
    const focoAntes = document.activeElement;
    let aba = 'hoje', materia = '', busca = '', mostrando = PAGINA;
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
            <div class="ce-estados rv-abas"></div>
            <div class="ce-materias"></div>
            <input type="search" class="ce-busca" placeholder="Buscar por assunto ou texto" aria-label="Buscar nas revisões" autocomplete="off">
            <p class="rv-aviso" role="status" aria-live="polite" hidden></p>
            <p class="ce-uso rv-explica"></p>
            <div class="ce-lista"></div>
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
    const elMaterias = el.querySelector('.ce-materias');
    const elLista = el.querySelector('.ce-lista');
    const elAviso = el.querySelector('.rv-aviso');
    const elExplica = el.querySelector('.rv-explica');

    const EXPLICA = {
        hoje: 'Estas voltam na fila de hoje. Tocar em “Refazer” abre só elas, uma por vez.',
        agendadas: 'Já estão no banco de revisão, mas só voltam na data marcada.',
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
        const certeza = h.ultimaConfianca === 'duvida' ? 'duvida' : 'certeza';
        const jaCerteza = h.jaErrouComCerteza && !(h.ultimaResposta === 'errado' && certeza === 'certeza');
        const emEdicao = editando === id;
        return `
            <article class="ce-item rv-item" data-id="${esc(id)}">
                <p class="ce-meta">${esc(q.materia || 'Geral')} · ${esc(q.assunto || 'Geral')}</p>
                <p class="ce-pergunta">${esc(q.pergunta || '')}</p>
                <p class="ce-info${a === 'hoje' ? ' urgente' : ''}">
                    <span class="ce-info-n">${plural(erros, 'erro', 'erros')}</span>
                    <span class="rv-acertos">${plural(acertos, 'acerto', 'acertos')}</span>
                    <span class="ce-info-volta">${esc(volta)}</span>
                </p>
                <p class="rv-ultima"><span class="rv-selo ${h.ultimaResposta === 'errado' ? 'erro' : 'ok'} ${certeza}">${esc(ultima || 'Sem resposta')}</span>${jaCerteza ? '<span class="rv-selo erro certeza">Já errou com certeza</span>' : ''}</p>
                ${diag ? `<p class="ce-diag-feito rv-motivo"><b>${esc(nomeTipo(diag.tipo))}</b>${diag.texto ? ' · ' + esc(diag.texto) : ''} <button type="button" class="bd-link" data-rv="editar">Editar</button></p>` : ''}
                ${emEdicao ? painelJustificar(q, h) : ''}
                ${confirmando === id ? `<div class="rv-confirma" role="alertdialog" aria-label="Confirmar">
                    <p>Tirar esta questão da revisão? Ela continua no banco de questões, só não volta mais na fila. Você pode devolver depois.</p>
                    <div class="ce-acoes"><button type="button" class="ce-btn principal" data-rv="confirmar-tirar">Tirar da revisão</button><button type="button" class="ce-btn" data-rv="cancelar-tirar">Cancelar</button></div>
                </div>` : ''}
                <div class="ce-acoes rv-acoes">
                    ${a === 'fora'
                        ? '<button type="button" class="ce-btn principal" data-rv="devolver">Voltar para a revisão</button>'
                        : `<button type="button" class="ce-btn principal" data-rv="refazer">${icone('refazer')}<span>Refazer</span></button>`}
                    ${!diag && !emEdicao ? `<button type="button" class="ce-btn" data-rv="justificar">Justificar</button>` : ''}
                    ${a !== 'fora' && confirmando !== id ? '<button type="button" class="ce-btn rv-tirar" data-rv="tirar">Tirar da revisão</button>' : ''}
                </div>
            </article>`;
    }

    function desenhar() {
        const hoje = diaLocal();
        const todos = listarRevisoes(questoes, historico, hoje);
        const por = { hoje: 0, agendadas: 0, fora: 0 };
        todos.forEach((i) => { por[i.aba]++; });
        sub.textContent = todos.length ? `${por.hoje} para hoje · ${por.agendadas} agendadas${por.fora ? ` · ${por.fora} fora` : ''}` : '';
        elAbas.innerHTML = ABAS.map(([id, nome]) =>
            `<button type="button" class="ce-chip ${aba === id ? 'ativo' : ''}" data-rv="aba" data-v="${id}" aria-pressed="${aba === id}">${nome} <span>${por[id]}</span></button>`).join('');
        elExplica.textContent = EXPLICA[aba];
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

        const b = busca.trim().toLowerCase();
        const lista = daAba.filter((i) =>
            (!materia || (i.q.materia || 'Geral') === materia) &&
            (!b || `${i.q.assunto || ''} ${i.q.pergunta || ''}`.toLowerCase().includes(b)));

        if (!daAba.length) {
            elLista.innerHTML = `<p class="ce-vazio">${aba === 'hoje' ? 'Nada vence hoje. Quando uma questão errada ou na dúvida chegar na data, ela aparece aqui.' : aba === 'agendadas' ? 'Nenhuma revisão agendada.' : 'Você ainda não tirou nenhuma questão da revisão.'}</p>`;
        } else if (!lista.length) {
            elLista.innerHTML = '<p class="ce-vazio">Nada por aqui com esse filtro.</p>';
        } else {
            elLista.innerHTML =
                (aba === 'hoje' ? `<button type="button" class="ce-btn ce-todas principal" data-rv="refazer-todas">▶ Refazer ${materia ? 'esta matéria' : 'as de hoje'} (${lista.length})</button>` : '') +
                lista.slice(0, mostrando).map(cartao).join('') +
                (lista.length > mostrando ? `<button type="button" class="ce-mais" data-rv="mais">Mostrar mais (${lista.length - mostrando})</button>` : '');
        }
    }

    const itemDe = (alvo) => alvo.closest('.rv-item');
    const achar = (id) => (questoes || []).find((q) => String(q.id) === String(id));

    el.addEventListener('input', (e) => {
        if (e.target.classList.contains('ce-diag-texto')) rascunho.texto = e.target.value;
        else if (e.target.classList.contains('ce-busca')) { busca = e.target.value; mostrando = PAGINA; desenhar(); }
    });

    el.addEventListener('click', (e) => {
        const alvo = e.target.closest('[data-rv]');
        if (!alvo) return;
        const acao = alvo.dataset.rv;
        if (acao === 'fechar') return fechar();
        if (acao === 'aba') { aba = alvo.dataset.v; materia = ''; mostrando = PAGINA; editando = confirmando = null; aviso = ''; return desenhar(); }
        if (acao === 'materia') { materia = alvo.dataset.v; mostrando = PAGINA; return desenhar(); }
        if (acao === 'mais') { mostrando += PAGINA; return desenhar(); }

        if (acao === 'refazer-todas') {
            const hoje = diaLocal();
            const lista = listarRevisoes(questoes, historico, hoje)
                .filter((i) => i.aba === 'hoje' && (!materia || (i.q.materia || 'Geral') === materia)).map((i) => i.q);
            fechar(); if (aoRefazer && lista.length) aoRefazer(lista); return;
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

