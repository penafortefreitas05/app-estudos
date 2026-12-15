// ============================================================
// js/aprender-tela.js - Tela do Aprender: matérias → assuntos (FocoPro)
// ============================================================
// v291 (15/12/2026, proposta da Sala Design aprovada pelo Nathan): níveis. Início (resumo compacto, Continuar,
// grade de matérias, vídeos) → página da matéria (descrição, números reais, continuar, assuntos com busca e
// filtros) → abertura do assunto (v286) → cartões. A rotina (plano, questões do bloco, dia de erros) mora no Bloco do dia.
// Histórico — decidido em 05/11/2026: o Aprender deixa de ser uma janela com lista única e passa a ser uma tela:
//   - "Continuar" no topo (último assunto aberto, ou o próximo ainda não feito);
//   - matérias com barra de progresso (assuntos aprendidos);
//   - assuntos da matéria escolhida, na ordem em que ensinam, com filtro (Todos, Não lidos,
//     Aprendidos) e busca.
// Celular: duas vistas (matérias → assuntos, com botão voltar). Computador (>= 900px): duas colunas.
// O "Aprendi" (uma marca por assunto) é guardado no aparelho por js/leitura.js; esta tela só lê esse estado.

import { esc } from './ui.js';
import { icone } from './icones.js';
import { lerBloco, diaDeHoje, formatarDiaBR } from './bloco.js';
import { ordenarAssuntos } from './ordem-assuntos.js';
import { carregarVideos, videosDoAssunto, abrirVideo, videoVisto } from './video-aprenda.js';
import { montarTrilha, resumoTrilha, indiceParaRetomar, abrirFeed } from './feed-videos.js';
import { assuntosComCartoes, abrirLeitura, lerAprendidos, assuntoAprendido, migrarEntendidos } from './leitura.js';
import { abrirAbertura, carregarConteudoAssuntos, fraseCentral } from './abertura-assunto.js';
import { decisao, lerEstudados, estudoAberto } from './assuntos-estudados.js';
import { semanaDe } from './semana-metas.js';
import { infoDaMateria } from './aprender-materias.js';
import { semAcento } from './util.js';
import { cartoesDeHoje, resumoDoAssunto, lerMemoria } from './memoria-cartoes.js';

const CHAVE_ULTIMO = 'appEstudos_AprenderUltimo';

export const FILTROS = [
    ['todos', 'Todos'],
    ['novos', 'Não estudados'],
    ['feitos', 'Estudados']
];

// ---------- Regras puras (testáveis sem tela) ----------

// Estado de um assunto: feitos (marcou "Aprendi") ou novos
// v291: estudado = "Aprendi" OU confirmado ("Sim, estudei", "Já sei", limpeza da revisão: js/assuntos-estudados.js)
export function estadoDe(assunto, aprendidos = {}, estudados = null) {
    if (assuntoAprendido(assunto.materia, assunto.assunto, aprendidos)) return 'feitos';
    return estudados && decisao(assunto.materia, assunto.assunto, estudados) === true ? 'feitos' : 'novos';
}

// Agrupa [{materia, assunto, cartoes}] por matéria. Matérias na ordem dada (as demais, em ordem alfabética);
// assuntos na ordem de pré-requisitos da sala de aula (js/ordem-assuntos.js); o que não está lá, na ordem do arquivo de cartões.
export function agruparPorMateria(lista, ordemMaterias = []) {
    const mapa = new Map();
    lista.forEach(a => {
        if (!mapa.has(a.materia)) mapa.set(a.materia, []);
        mapa.get(a.materia).push(a);
    });
    const extras = [...mapa.keys()].filter(m => !ordemMaterias.includes(m)).sort((x, y) => x.localeCompare(y, 'pt-BR'));
    return [...ordemMaterias.filter(m => mapa.has(m)), ...extras].map(materia => ({ materia, assuntos: ordenarAssuntos(materia, mapa.get(materia)) }));
}

// Progresso de uma matéria em assuntos
export function progressoDaMateria(assuntos, aprendidos = {}, estudados = null) {
    const feitos = assuntos.filter(a => estadoDe(a, aprendidos, estudados) === 'feitos').length;
    return { assuntos: assuntos.length, assuntosFeitos: feitos, cartoes: assuntos.reduce((n, a) => n + a.cartoes.length, 0) };
}

// O que o botão "Continuar" oferece: { materia, assunto, tipo } ou null quando tudo foi aprendido
//   continuar: o último assunto aberto ainda não foi marcado "Aprendi"
//   proximo:   o último foi aprendido; vai para o próximo da matéria (ou o primeiro pendente de qualquer matéria)
//   comecar:   nunca abriu nada
export function escolherContinuar(grupos, ultimo, aprendidos = {}, estudados = null) {
    const pendente = a => estadoDe(a, aprendidos, estudados) !== 'feitos';
    const g0 = ultimo ? grupos.find(x => x.materia === ultimo.materia) : null;
    const i0 = g0 ? g0.assuntos.findIndex(a => a.assunto === ultimo.assunto) : -1;
    if (i0 >= 0) {
        if (pendente(g0.assuntos[i0])) return { materia: ultimo.materia, assunto: ultimo.assunto, tipo: 'continuar' };
        const depois = g0.assuntos.slice(i0 + 1).find(pendente);
        if (depois) return { materia: depois.materia, assunto: depois.assunto, tipo: 'proximo' };
    }
    for (const g of grupos) {
        const a = g.assuntos.find(pendente);
        if (a) return { materia: g.materia, assunto: a.assunto, tipo: i0 >= 0 ? 'proximo' : 'comecar' };
    }
    return null;
}


// Filtra os assuntos de uma matéria por situação e por texto
export function filtrarAssuntos(assuntos, filtro, busca, aprendidos = {}, estudados = null) {
    const termo = semAcento(busca).trim();
    return assuntos.filter(a => {
        if (filtro !== 'todos' && estadoDe(a, aprendidos, estudados) !== filtro) return false;
        return !termo || semAcento(a.assunto).includes(termo);
    });
}

function lerUltimo() {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_ULTIMO) || 'null');
        return v && v.materia && v.assunto ? v : null;
    } catch (e) { return null; }
}

function guardarUltimo(materia, assunto) {
    try { localStorage.setItem(CHAVE_ULTIMO, JSON.stringify({ materia, assunto })); } catch (e) { /* segue sem guardar */ }
}

// ---------- Tela ----------

// opcoes.ordemMaterias: ordem das matérias na lista
// opcoes.temQuestoes(materia, assunto): se true, a leitura mostra "Praticar" no fim
// opcoes.nivelPraticar(materia, assunto): nome do nível que o Praticar vai abrir ("Iniciante"...)
// opcoes.avisoSemQuestoes(materia, assunto): texto para a tela final quando não há o que praticar ("" = nenhum)
// opcoes.aoPraticar(materia, assunto): chamado depois de fechar leitura e tela
// opcoes.assuntoVisivel(materia, assunto): false esconde o assunto (concurso escolhido no perfil)
// opcoes.perfil: perfil do usuário (dias e horas montam o plano); opcoes.aoConfigurarPlano(): abre o perfil
// opcoes.aoAbrirRevisao/aoAbrirCaderno/aoAbrirSimulado(): atalhos dos dias de recuperação e comprovação; opcoes.prioridades(): assuntos a focar na recuperação
// opcoes.materia: matéria já escolhida ao abrir (ex.: primeira sessão guiada)
// Devolve false quando não há cartões carregados (ex.: sem internet na primeira vez).
export async function abrirAprender({ ordemMaterias = [], temQuestoes = () => false, nivelPraticar = () => '', avisoSemQuestoes = () => '', aoPraticar, materia: materiaInicial, assuntoVisivel = null, perfil = null, aoConfigurarPlano, aoAbrirRevisao, aoAbrirCaderno, aoAbrirSimulado, prioridades, aoBloco = null, retestesVencidos = () => 0, assunto: assuntoInicial = null, tipoDoDiaHoje = null, numeros = null } = {}) {
    if (document.querySelector('.aprender-tela')) return true;
    const todos = await assuntosComCartoes();
    if (!todos.length) return false;
    const videos = await carregarVideos(); // vazio se a lista não carregar: a tela segue sem a faixa de vídeo
    // Segue o concurso do perfil: só os assuntos com questões dele. Se o filtro esvaziar tudo, mostra todos.
    const doConcurso = assuntoVisivel ? todos.filter(a => assuntoVisivel(a.materia, a.assunto)) : todos;
    const lista = doConcurso.length ? doConcurso : todos;
    migrarEntendidos(lista); // converte o "Entendi" por cartão da versão antiga (uma vez por aparelho)
    const grupos = agruparPorMateria(lista, ordemMaterias);

    const ultimo = lerUltimo();
    let materia = null;
    let vista = 'inicio';   // v291: 'inicio' (matérias) ou 'materia' (página da matéria com os assuntos)
    const inicial = materiaInicial || (ultimo && ultimo.materia);
    if (grupos.some(g => g.materia === materiaInicial)) { materia = materiaInicial; vista = 'materia'; }
    else materia = grupos.some(g => g.materia === inicial) ? inicial : grupos[0].materia;
    let filtro = 'todos';
    let busca = '';

    const focoAntes = document.activeElement;
    const el = document.createElement('div');
    el.className = 'aprender-tela';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'at-titulo');
    el.innerHTML = `
        <header class="at-topo">
            <div class="at-topo-texto">
                <h2 id="at-titulo" class="at-titulo">${icone("livro", "ic-indigo")}Aprender</h2>
                <p class="at-sub">Escolha uma matéria para continuar sua preparação.</p>
            </div>
            <div class="at-topo-acoes">
                <button type="button" class="at-icone-btn" data-acao="ajuda" aria-expanded="false" aria-controls="at-ajuda" aria-label="Como funciona o Aprender">${icone("duvida")}</button>
                <button type="button" class="at-sair" data-acao="fechar" aria-label="Fechar o Aprender">${icone("fechar")}</button>
            </div>
        </header>
        <div class="at-corpo">
            <div id="at-ajuda" class="at-ajuda" hidden>
                <p><b>Estudado</b> = você confirmou: “Aprendi” no fim da leitura, “Sim, estudei” no Bloco do dia ou “Já sei” na abertura do assunto. Abrir os cartões não conta.</p>
                <p><b>Cartões de hoje</b>: cartão já lido volta como pergunta no dia certo. <b>Firme</b> = lembrou 3 vezes seguidas, a última depois de 7 dias.</p>
                <p>Quem mostra se você domina um assunto são as questões: estudado não é o mesmo que dominado.</p>
            </div>
            <section class="at-inicio" aria-label="Matérias">
                <div class="at-resumo"></div>
                <div class="at-continuar-area"></div>
                <h3 class="at-sec-h">Matérias</h3>
                <nav class="at-materias" aria-label="Matérias"></nav>
                <div class="at-videos-area"></div>
            </section>
            <section class="at-pagina" aria-labelledby="at-materia-nome">
                <nav class="at-trilha" aria-label="Você está em"><button type="button" class="at-voltar" data-acao="inicio">Aprender</button><span aria-hidden="true">›</span><span class="at-trilha-atual"></span></nav>
                <header class="at-mat-cab">
                    <span class="at-mat-icone" aria-hidden="true"></span>
                    <div class="at-mat-texto"><h3 id="at-materia-nome" class="at-materia-nome"></h3><p class="at-mat-desc"></p></div>
                </header>
                <div class="at-mat-nums"></div>
                <div class="at-mat-continuar"></div>
                <div class="at-assuntos">
                    <h4 class="at-sec-h">Assuntos desta matéria</h4>
                    <div class="at-ferramentas">
                        <input type="search" class="at-busca" placeholder="Buscar assunto..." aria-label="Buscar assunto" autocomplete="off" enterkeyhint="search">
                        <div class="at-chips" role="group" aria-label="Filtrar assuntos"></div>
                    </div>
                    <ul class="at-lista"></ul>
                </div>
            </section>
        </div>`;
    const q = sel => el.querySelector(sel);

    function barra(feitos, total) {
        const pct = total ? Math.round(feitos * 100 / total) : 0;
        return `<span class="at-barra" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
    }
    const dataCurta = iso => { const [a, m, d] = String(iso || '').split('-'); return d && m ? `${d}/${m}` : ''; };
    const cartoesTxt = n => `${n} ${n === 1 ? 'cartão' : 'cartões'}`;
    const numerosDe = (mat, nome) => { try { return typeof numeros === 'function' ? numeros(mat, nome) : null; } catch (e) { return null; } };

    // Frase curta de cada assunto (em 1 minuto ou resumo): carrega uma vez e redesenha
    let conteudo = null;
    carregarConteudoAssuntos().then(c => { conteudo = c; if (!fechada && vista === 'materia') desenharLista(lerAprendidos(), lerEstudados()); }).catch(() => {});
    const fraseDo = a => {
        const c = conteudo && conteudo.get(`${a.materia}|${a.assunto}`);
        const t = fraseCentral((c && (c.minuto || c.resumo)) || '');
        const um = t.split(/(?<=[.!?])\s/)[0] || '';
        return um.length > 150 ? `${um.slice(0, 147).replace(/\s+\S*$/, '')}…` : um;
    };

    // ---------- Nível 1: início ----------
    function htmlResumo(aprendidos, estudados) {
        const feitos = lista.filter(a => estadoDe(a, aprendidos, estudados) === 'feitos').length;
        const memoria = lerMemoria();
        const todosCartoes = lista.flatMap(a => a.cartoes);
        const mem = resumoDoAssunto(todosCartoes, undefined, memoria);
        const { total: hoje } = cartoesDeHoje(todos.flatMap(a => a.cartoes), undefined, memoria);
        const r = trilha.length ? resumoTrilha(trilha) : null;
        return `
            <div class="at-resumo-item">${icone('certo', 'ic-ok')}<span><b>${feitos}</b> de ${lista.length} assuntos estudados</span></div>
            <div class="at-resumo-item">${icone('pilha', 'ic-indigo')}<span><b>${todosCartoes.length}</b> cartões${mem.firmes ? ` · ${mem.firmes} firmes` : ''}</span></div>
            ${hoje ? `<button type="button" class="at-resumo-item at-hoje" data-acao="cartoes-hoje">${icone('repetir')}<span><b>${hoje}</b> ${hoje === 1 ? 'cartão' : 'cartões'} para hoje</span></button>`
                : `<div class="at-resumo-item at-hoje-ok">${icone('repetir')}<span>Nenhum cartão para hoje</span></div>`}
            ${r ? `<div class="at-resumo-item">${icone('play', 'ic-indigo')}<span><b>${r.assistidos}</b> de ${r.total} vídeos vistos</span></div>` : ''}`;
    }

    // O que "Continuar" oferece (v291): o assunto aberto e ainda não confirmado → o do Bloco do dia →
    // o próximo assunto novo da semana confirmada → o último aberto / o próximo da ordem.
    function destaque(aprendidos, estudados) {
        const existe = (m, a) => lista.find(x => x.materia === m && x.assunto === a);
        const ab = estudoAberto();
        if (ab && existe(ab.materia, ab.assunto)) return { materia: ab.materia, assunto: ab.assunto, rotulo: estadoDe(existe(ab.materia, ab.assunto), aprendidos, estudados) === 'feitos' ? 'Retomar a leitura' : 'Você abriu e ainda não confirmou' };
        const bl = lerBloco();
        if (bl && !bl.suspenso && existe(bl.materia, bl.assunto)) return { materia: bl.materia, assunto: bl.assunto, rotulo: 'Assunto do Bloco do dia', bloco: true };
        const sem = semanaDe(diaDeHoje());
        const daSemana = sem && sem.confirmada ? sem.novos.find(x => existe(x.materia, x.assunto) && estadoDe(existe(x.materia, x.assunto), aprendidos, estudados) !== 'feitos') : null;
        if (daSemana) return { materia: daSemana.materia, assunto: daSemana.assunto, rotulo: `Da sua semana · ${formatarDiaBR ? formatarDiaBR(daSemana.dia) : daSemana.dia}` };
        const c = escolherContinuar(grupos, lerUltimo(), aprendidos, estudados);
        if (!c) return null;
        return { ...c, rotulo: c.tipo === 'continuar' ? 'Retomar de onde parou' : c.tipo === 'proximo' ? 'Próximo assunto' : 'Começar por aqui' };
    }
    function desenharContinuar(aprendidos, estudados) {
        const area = q('.at-continuar-area');
        const c = destaque(aprendidos, estudados);
        if (!c) { area.innerHTML = '<p class="at-tudo">Você estudou todos os assuntos. Abra qualquer um para ler de novo.</p>'; return; }
        const a = lista.find(x => x.materia === c.materia && x.assunto === c.assunto);
        area.innerHTML = `
            <div class="at-continuar-caixa">
                <button type="button" class="at-continuar" data-acao="continuar" data-materia="${esc(c.materia)}" data-assunto="${esc(c.assunto)}">
                    <span class="at-continuar-play" aria-hidden="true">${icone("play")}</span>
                    <span class="at-continuar-texto">
                        <span class="at-continuar-rotulo">Continuar aprendendo · ${esc(c.rotulo)}</span>
                        <span class="at-continuar-nome">${esc(c.assunto)}</span>
                        <span class="at-continuar-det">${esc(c.materia)} · ${cartoesTxt(a.cartoes.length)}</span>
                    </span>
                    <span class="at-continuar-ir" aria-hidden="true">Continuar</span>
                </button>
                ${c.bloco && typeof aoBloco === 'function' ? '<button type="button" class="at-link" data-acao="bloco">Ver os passos de hoje no Bloco do dia</button>' : ''}
            </div>`;
    }
    function desenharMaterias(aprendidos, estudados) {
        q('.at-materias').innerHTML = grupos.map(g => {
            const p = progressoDaMateria(g.assuntos, aprendidos, estudados);
            const info = infoDaMateria(g.materia);
            return `<button type="button" class="at-materia" data-acao="materia" data-materia="${esc(g.materia)}">
                <span class="at-materia-icone" aria-hidden="true">${icone(info.icone)}</span>
                <span class="at-materia-texto">${esc(g.materia)}</span>
                ${info.descricao ? `<span class="at-materia-desc">${esc(info.descricao)}</span>` : ''}
                <span class="at-materia-pe">${barra(p.assuntosFeitos, p.assuntos)}<span class="at-materia-det">${p.assuntosFeitos} de ${p.assuntos} assuntos estudados · ${cartoesTxt(p.cartoes)}</span></span>
            </button>`;
        }).join('');
    }
    // Vídeos em sequência (feed v1, 15/11): seção secundária, abaixo das matérias
    const trilha = montarTrilha(videos, grupos);
    function desenharVideos() {
        const area = q('.at-videos-area');
        if (!trilha.length) { area.innerHTML = ''; return; }
        const r = resumoTrilha(trilha);
        area.innerHTML = `
            <button type="button" class="at-videos" data-acao="feed" aria-label="Assistir vídeos de aprendizagem (${r.total} vídeos${r.assistidos ? `, ${r.assistidos} ${r.assistidos === 1 ? 'assistido' : 'assistidos'}` : ''})">${icone('play', 'ic-indigo')}<span class="at-videos-nome">Vídeos de aprendizagem</span><span class="at-videos-det">${r.assistidos} de ${r.total} vistos</span></button>`;
    }
    function abrirVideosEmSequencia() {
        abrirFeed(trilha, {
            inicio: indiceParaRetomar(trilha),
            comecarPelaLista: true,
            podePraticar: (mat, nome) => temQuestoes(mat, nome) && typeof aoPraticar === 'function',
            aoPraticar: (mat, nome) => { guardarUltimo(mat, nome); fechar(); aoPraticar(mat, nome); },
            aoFechar: () => { if (!fechada) desenhar(); }
        });
    }

    // ---------- Nível 2: página da matéria ----------
    function desenharPagina(aprendidos, estudados) {
        const grupo = grupos.find(g => g.materia === materia) || grupos[0];
        const info = infoDaMateria(grupo.materia);
        const p = progressoDaMateria(grupo.assuntos, aprendidos, estudados);
        q('.at-trilha-atual').textContent = grupo.materia;
        q('.at-materia-nome').textContent = grupo.materia;
        q('.at-mat-desc').textContent = info.descricao;
        q('.at-mat-icone').innerHTML = icone(info.icone);
        // números reais, cada um com o seu sentido: estudado ≠ cartão firme ≠ acerto nas questões
        const memoria = lerMemoria();
        const mem = resumoDoAssunto(grupo.assuntos.flatMap(a => a.cartoes), undefined, memoria);
        const qs = grupo.assuntos.reduce((t, a) => { const n = numerosDe(a.materia, a.assunto); if (n) { t.total += n.total; t.feitas += n.feitas; t.respostas += n.respostas; t.certas += n.certas; } return t; }, { total: 0, feitas: 0, respostas: 0, certas: 0 });
        q('.at-mat-nums').innerHTML = `
            <div class="at-num"><b>${p.assuntosFeitos} de ${p.assuntos}</b><span>assuntos estudados</span></div>
            <div class="at-num"><b>${p.cartoes}</b><span>cartões${mem.n - mem.novos ? ` · ${mem.firmes} firmes` : ''}</span></div>
            ${qs.total ? `<div class="at-num"><b>${qs.feitas} de ${qs.total}</b><span>questões feitas</span></div>
            <div class="at-num"><b>${qs.respostas ? `${Math.round(qs.certas * 100 / qs.respostas)}%` : '—'}</b><span>de acerto nas questões</span></div>` : ''}`;
        // continuar nesta matéria: o aberto não confirmado, o último aberto ainda pendente ou o próximo da ordem
        const pend = a => estadoDe(a, aprendidos, estudados) !== 'feitos';
        const ab = estudoAberto(), ult = lerUltimo();
        const alvo = (ab && ab.materia === grupo.materia && grupo.assuntos.find(a => a.assunto === ab.assunto))
            || (ult && ult.materia === grupo.materia && grupo.assuntos.find(a => a.assunto === ult.assunto && pend(a)))
            || grupo.assuntos.find(pend);
        q('.at-mat-continuar').innerHTML = alvo ? `
            <button type="button" class="at-mat-seguir" data-acao="assunto" data-materia="${esc(alvo.materia)}" data-assunto="${esc(alvo.assunto)}">
                <span class="at-mat-seguir-rot">Continuar nesta matéria</span><span class="at-mat-seguir-nome">${esc(alvo.assunto)}</span>${icone('play')}
            </button>` : '';
        desenharLista(aprendidos, estudados);
    }
    function desenharLista(aprendidos, estudados = lerEstudados()) {
        const grupo = grupos.find(g => g.materia === materia) || grupos[0];
        const contagem = { todos: grupo.assuntos.length, novos: 0, feitos: 0 };
        grupo.assuntos.forEach(a => { contagem[estadoDe(a, aprendidos, estudados)] += 1; });
        q('.at-chips').innerHTML = FILTROS.map(([id, nome]) =>
            `<button type="button" class="at-chip${id === filtro ? ' ativo' : ''}" data-acao="filtro" data-filtro="${id}" aria-pressed="${id === filtro}">${nome} <span>${contagem[id]}</span></button>`).join('');
        const visiveis = filtrarAssuntos(grupo.assuntos, filtro, busca, aprendidos, estudados);
        const memoria = lerMemoria();
        q('.at-lista').innerHTML = visiveis.length ? visiveis.map(a => {
            const estado = estadoDe(a, aprendidos, estudados);
            const marca = aprendidos[`${a.materia}|${a.assunto}`];
            const quando = estado === 'feitos' && marca && marca.data ? ` em ${dataCurta(marca.data)}` : '';
            const mem = resumoDoAssunto(a.cartoes, undefined, memoria);
            const n = numerosDe(a.materia, a.assunto);
            const frase = fraseDo(a);
            const comVideo = videosDoAssunto(videos, a.materia, a.assunto).length;
            const meta = [
                `${cartoesTxt(a.cartoes.length)}${mem.n - mem.novos ? ` · ${mem.firmes} firmes` : ''}${mem.vencidos ? ` · ${mem.vencidos} para hoje` : ''}`,
                n && n.total ? `questões: ${n.feitas} de ${n.total}${n.respostas ? ` · ${Math.round(n.certas * 100 / n.respostas)}% de acerto` : ''}` : '',
            ].filter(Boolean);
            return `<li><button type="button" class="at-assunto ${estado}" data-acao="assunto" data-materia="${esc(a.materia)}" data-assunto="${esc(a.assunto)}">
                <span class="at-assunto-topo"><span class="at-assunto-nome">${esc(a.assunto)}</span>
                    <span class="at-estado ${estado}">${estado === 'feitos' ? `${icone('certo')}Estudado${quando}` : 'Não estudado'}</span></span>
                ${frase ? `<span class="at-assunto-frase">${esc(frase)}</span>` : ''}
                <span class="at-assunto-det">${meta.map(esc).join('<span aria-hidden="true"> · </span>')}${comVideo ? ` <span class="at-selo-video">${icone('play')}Vídeo</span>` : ''}</span>
            </button></li>`;
        }).join('') : `<li class="at-vazio">${busca.trim() ? 'Nenhum assunto com esse texto.' : 'Nenhum assunto neste filtro.'}</li>`;
    }

    function desenhar() {
        const aprendidos = lerAprendidos();
        const estudados = lerEstudados();
        el.dataset.vista = vista;
        if (vista === 'materia') return desenharPagina(aprendidos, estudados);
        q('.at-resumo').innerHTML = htmlResumo(aprendidos, estudados);
        desenharContinuar(aprendidos, estudados);
        desenharMaterias(aprendidos, estudados);
        desenharVideos();
    }
    function irPara(nova, mat) {
        vista = nova;
        if (mat) materia = mat;
        if (nova === 'materia') { filtro = 'todos'; busca = ''; q('.at-busca').value = ''; }
        desenhar();
        q('.at-corpo').scrollTop = 0;
        const foco = nova === 'materia' ? q('.at-voltar') : q(`.at-materia[data-materia="${CSS.escape(materia || '')}"]`) || q('.at-continuar');
        if (foco) foco.focus({ preventScroll: true });
    }

    function abrirAssunto(mat, nome) {
        const a = lista.find(x => x.materia === mat && x.assunto === nome);
        if (!a) return;
        guardarUltimo(mat, nome);
        materia = mat;
        const podePraticar = temQuestoes(mat, nome) && typeof aoPraticar === 'function';
        const abrirCartoes = (painel = null) => abrirLeitura(a.cartoes, {
            painel,   // v292 (D2): mapa do assunto + "Na prova" ao lado dos cartões
            titulo: a.assunto,
            aoFechar: () => { if (!fechada) desenhar(); },
            aoPraticar: podePraticar ? () => { fechar(); aoPraticar(mat, nome); } : undefined,
            nivelPraticar: podePraticar ? nivelPraticar(mat, nome) : '',
            // Sem o que praticar: o botão é só "Aprendi ✓" (fica no Aprender) e a tela diz por quê
            avisoSemQuestoes: podePraticar ? '' : avisoSemQuestoes(mat, nome),
            videos: videosDoAssunto(videos, mat, nome)
        });
        // Sequência vídeo → cartões → questões: se o assunto tem vídeo que ainda não foi visto neste aparelho, ele abre primeiro.
        // Depois de visto (ou depois de tocar em "Ver os cartões"), o assunto abre direto nos cartões; o vídeo segue no topo da leitura.
        const novoVideo = videosDoAssunto(videos, mat, nome).find(v => !videoVisto(v));
        const comecar = (painel = null) => {
            if (novoVideo) abrirVideo(novoVideo, { aoContinuar: () => abrirCartoes(painel), aoFechar: () => { if (!fechada) desenhar(); } });
            else abrirCartoes(painel);
        };
        // v286 (Aprender 4.0): antes dos cartões, a abertura do assunto (em 1 minuto, esquema, confusões, números)
        let nums = null;
        try { nums = typeof numeros === 'function' ? numeros(mat, nome) : null; } catch (e) { nums = null; }
        abrirAbertura(a, {
            numeros: nums, podePraticar, video: novoVideo || null,
            aoCartoes: comecar,
            aoQuestoes: podePraticar ? () => { fechar(); aoPraticar(mat, nome); } : undefined,
            aoFechar: () => { if (!fechada) desenhar(); },
            aoTrilha: (nivel) => { if (!fechada) irPara(nivel === 'materia' ? 'materia' : 'inicio', mat); }
        });
    }

    function agir(botao) {
        const d = botao.dataset;
        switch (d.acao) {
            case 'fechar': return fechar();
            case 'ajuda': {
                const caixa = q('.at-ajuda');
                caixa.hidden = !caixa.hidden;
                botao.setAttribute('aria-expanded', String(!caixa.hidden));
                return;
            }
            case 'cartoes-hoje': {
                const { lista: hoje } = cartoesDeHoje(todos.flatMap(a => a.cartoes));
                if (hoje.length) abrirLeitura(hoje, { titulo: 'Cartões de hoje', revisao: true, aoFechar: () => { if (!fechada) desenhar(); } });
                return;
            }
            case 'inicio': return irPara('inicio');
            case 'materia': return irPara('materia', d.materia);
            case 'filtro': filtro = d.filtro; return desenharLista(lerAprendidos(), lerEstudados());
            case 'feed': return abrirVideosEmSequencia();
            case 'bloco': fechar(); if (typeof aoBloco === 'function') aoBloco(); return;
            case 'continuar':
            case 'assunto': return abrirAssunto(d.materia, d.assunto);
        }
    }

    function aoTeclar(e) {
        if (e.key !== 'Escape' || document.querySelector('.leitura') || document.querySelector('.ab-tela') || document.querySelector('.video-tela') || document.querySelector('.feed-tela')) return;
        e.preventDefault();
        if (vista === 'materia') irPara('inicio');   // v291: Esc volta da matéria para o início do Aprender
        else fechar();
    }

    let fechada = false;
    function fechar() {
        if (fechada) return;
        fechada = true;
        document.removeEventListener('keydown', aoTeclar);
        el.classList.remove('visivel');
        document.body.classList.remove('modo-aprender');
        setTimeout(() => el.remove(), 180);
        if (focoAntes && typeof focoAntes.focus === 'function' && document.contains(focoAntes)) focoAntes.focus({ preventScroll: true });
    }

    el.addEventListener('click', (e) => {
        const botao = e.target.closest('[data-acao]');
        if (botao) agir(botao);
    });
    q('.at-busca').addEventListener('input', (e) => { busca = e.target.value; desenharLista(lerAprendidos(), lerEstudados()); });
    document.addEventListener('keydown', aoTeclar);

    document.body.classList.add('modo-aprender');
    document.body.appendChild(el);
    desenhar();
    requestAnimationFrame(() => el.classList.add('visivel'));
    const primeiro = q('.at-continuar') || q('.at-materia');
    if (primeiro) primeiro.focus({ preventScroll: true });
    // v253 (D1): pedido para abrir direto um assunto (ex.: "Abrir no Aprender" do Bloco do dia)
    if (assuntoInicial && materiaInicial && grupos.some(g => g.materia === materiaInicial && g.assuntos.some(a => a.assunto === assuntoInicial))) abrirAssunto(materiaInicial, assuntoInicial);
    return true;
}
