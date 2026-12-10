// ============================================================
// js/anotacoes.js - Anotações das aulas (resumos da Sala de Aula viram cartões ilustrados e revisão)
// ============================================================
// Pedido do Nathan (01/12/2026): cada aula gera um resumo em texto (ele guardava nas Notas do celular).
// Aqui ele cola o texto; o app monta um cartão organizado (seções com ícones e cores) e agenda revisões
// (1, 7, 30 e 60 dias). Funciona sem internet. Guardado em focopro_notas_aulas (entra no "Salvar meu progresso").
// Lê o formato antigo ("=== SEÇÃO ===", subtítulos em MAIÚSCULAS, linhas quebradas a cada ~35 letras) e o
// formato novo combinado com a Sala de Aula (AULA:/MATÉRIA:/DATA:, "## SEÇÃO", P:/R:).

import { esc } from './ui.js';
import { icone } from './icones.js';

const CHAVE = 'focopro_notas_aulas';
const INTERVALOS = [1, 7, 30, 60];
const MATERIAS = [
    ['Redes & Segurança da Informação', 'Redes', '#2563eb', '🌐'],
    ['Banco de Dados & Dados', 'Banco de Dados', '#0d9488', '🗄️'],
    ['Engenharia de Software & Agilidade', 'Eng. de Software', '#7c3aed', '🧩'],
    ['Sistemas Operacionais & Hardware', 'Sist. Operacionais', '#0891b2', '🖥️'],
    ['Desenvolvimento, POO & Linguagens', 'Desenvolvimento', '#4f46e5', '💻'],
    ['Arquitetura de TI & Nuvem', 'Arquitetura e Nuvem', '#0284c7', '☁️'],
    ['Governança, Gestão & Projetos de TI', 'Governança', '#9333ea', '📋'],
    ['Micro e Macroeconomia', 'Economia', '#ca8a04', '📈'],
    ['Direito Administrativo', 'Dir. Administrativo', '#b45309', '⚖️'],
    ['Português', 'Português', '#db2777', '✍️'],
    ['Raciocínio Lógico & Matemática', 'Lógica e Matemática', '#16a34a', '🧮'],
    ['ADS (faculdade)', 'ADS', '#64748b', '🎓'],
    ['Outra', 'Outra', '#475569', '📒']
];
// v263: ícone de traço por matéria (navegação sem emoji; os emojis ficam dentro do cartão desenhado)
const SVG_MATERIA = { 'Redes': 'rede', 'Banco de Dados': 'banco', 'Eng. de Software': 'pilha', 'Sist. Operacionais': 'calculo', 'Desenvolvimento': 'codigo', 'Arquitetura e Nuvem': 'nuvem', 'Governança': 'maleta', 'Economia': 'grafico', 'Dir. Administrativo': 'balanca', 'Português': 'lapis', 'Lógica e Matemática': 'calculo', 'ADS': 'livro', 'Outra': 'anotacao' };
const icMateria = (m) => icone(SVG_MATERIA[infoMateria(m)[1]] || 'anotacao');
const infoMateria = (m) => MATERIAS.find(x => x[0] === m) || MATERIAS[MATERIAS.length - 1];

// Palpite da matéria pelo texto (o Nathan pode trocar)
const PALPITES = [
    [/roteador|switch|gateway|\bip\b|máscara|vlan|dhcp|\bdns\b|\bnat\b|tracert|ping|\/30|\/24|tcp|udp|acl|ospf|stp/i, 0],
    [/\bsql\b|select|join|tabela|normaliza|transa[cç]|chave prim|sgbd/i, 1],
    [/scrum|requisito|hist[óo]ria de usu|uml|padr[ãa]o de projeto|teste de software|kanban|m[ée]trica/i, 2],
    [/escalonad|processo|thread|mem[óo]ria|pagina[cç]|deadlock|sistema operacional/i, 3],
    [/elasticidade|demanda|oferta|infla[cç]|pib|juros|moeda/i, 7],
    [/ato administrativo|licita|servidor p[úu]blico|improbidade|lei 8\.112|14\.133/i, 8],
    [/crase|concord[âa]ncia|reg[êe]ncia|v[íi]rgula|interpreta[cç][ãa]o de texto/i, 9],
    [/proposi[cç]|tabela-verdade|porcentagem|probabilidade|equival[êe]ncia/i, 10]
];
export function palpiteMateria(texto) {
    for (const [re, i] of PALPITES) if (re.test(texto)) return MATERIAS[i][0];
    return 'Outra';
}

// ---------- Leitura do texto ----------
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function ehTitulo(linha) {
    const t = linha.trim();
    if (!t || t.length > 48) return false;
    if (/^([-•*]|\d+[.)]|[PR]:)/i.test(t)) return false;
    if (/^\/\d{1,2}$/.test(t)) return true; // "/30"
    const antes = t.split('(')[0].split(':')[0];
    const letras = antes.replace(/[^A-Za-zÀ-ÿ]/g, '');
    return letras.length >= 2 && letras === letras.toUpperCase() && !/[.;]$/.test(t);
}
const META = /^(AULA|MAT[ÉE]RIA|DATA|RETESTE|ATUALIZADO EM)\s*:?\s*(.*)$/i;

export function lerResumo(texto) {
    const bruto = String(texto || '').replace(/\r/g, '').split('\n').filter(l => !/^\s*```/.test(l));
    const nota = { titulo: '', subtitulo: [], data: '', reteste: '', materia: '', secoes: [], pergunta: null };
    let secao = null, bloco = null, ultimo = null, linhaAnteriorVazia = true;
    const novaSecao = (titulo) => { secao = { titulo, blocos: [] }; nota.secoes.push(secao); bloco = null; ultimo = null; };
    const garantirBloco = (titulo = '') => { if (!secao) novaSecao(''); bloco = { titulo, itens: [] }; secao.blocos.push(bloco); ultimo = null; };
    for (let i = 0; i < bruto.length; i++) {
        let linha = bruto[i].replace(/\s+$/, '');
        const t = linha.trim();
        if (!t) { linhaAnteriorVazia = true; ultimo = null; continue; }
        // Seção "=== X ===" (pode quebrar em duas linhas) ou "## X"
        if (/^={2,}/.test(t)) {
            let tit = t.replace(/^=+\s*/, '');
            while (!/=+\s*$/.test(tit) && i + 1 < bruto.length) { i++; tit += ' ' + bruto[i].trim(); }
            novaSecao(tit.replace(/\s*=+\s*$/, '').trim());
            linhaAnteriorVazia = true; continue;
        }
        if (/^#{1,3}\s+/.test(t)) {
            if (/^#\s/.test(t) && !nota.titulo) { nota.titulo = t.replace(/^#\s+/, ''); linhaAnteriorVazia = true; continue; }
            novaSecao(t.replace(/^#+\s+/, '')); linhaAnteriorVazia = true; continue;
        }
        const meta = t.match(META);
        if (meta && meta[2]) {
            const k = semAcento(meta[1]).toUpperCase(); const v = meta[2].trim();
            if (k === 'AULA') nota.titulo = v;
            else if (k === 'MATERIA') nota.materia = v;
            else if (k === 'DATA' || k === 'ATUALIZADO EM') nota.data = v.replace(/^em\s+/i, '');
            else if (k === 'RETESTE') nota.reteste = v;
            linhaAnteriorVazia = false; continue;
        }
        const mAtual = t.match(/^Atualizado em\s+(.+)$/i);
        if (mAtual) { nota.data = mAtual[1]; continue; }
        // Cabeçalho (antes da primeira seção): título e subtítulo
        if (!secao) {
            if (!nota.titulo) nota.titulo = t; else nota.subtitulo.push(t);
            linhaAnteriorVazia = false; continue;
        }
        // Pergunta de revisão
        const pr = t.match(/^([PR])\s*:\s*(.*)$/);
        if (pr) {
            nota.pergunta = nota.pergunta || { p: '', r: '' };
            ultimo = { tipo: pr[1] === 'P' ? 'p' : 'r' }; nota.pergunta[ultimo.tipo] = pr[2];
            linhaAnteriorVazia = false; continue;
        }
        if (ultimo && (ultimo.tipo === 'p' || ultimo.tipo === 'r')) { nota.pergunta[ultimo.tipo] += ' ' + t; continue; }
        // Subtítulo dentro da seção
        if (linhaAnteriorVazia && ehTitulo(t) && !(bruto[i + 1] || '').trim().match(/^$/)) {
            garantirBloco(t); linhaAnteriorVazia = false; continue;
        }
        if (!bloco) garantirBloco('');
        const item = t.match(/^([-•*]|\d+[.)])\s+(.*)$/);
        if (item) {
            ultimo = { tipo: /^\d/.test(item[1]) ? 'num' : 'ponto', texto: item[2] };
            bloco.itens.push(ultimo);
        } else if (ultimo && !linhaAnteriorVazia) {
            ultimo.texto += ' ' + t; // linha quebrada: continua a anterior
        } else {
            ultimo = { tipo: 'texto', texto: t };
            bloco.itens.push(ultimo);
        }
        linhaAnteriorVazia = false;
    }
    if (!nota.titulo) nota.titulo = 'Resumo da aula';
    nota.secoes = nota.secoes.filter(s => s.blocos.some(b => b.itens.length || b.titulo)); // ex.: "## PERGUNTA" vira a pergunta de revisão
    return nota;
}

// ---------- Aparência ----------
const ESTILO_SECAO = [
    [/cen[áa]rio|contexto/i, '🗺️', 'azul'], [/miss[ãa]o/i, '🎯', 'azul'], [/chamado/i, '🛠️', 'azul'],
    [/bizu|procurar primeiro|dica/i, '💡', 'amarelo'], [/cai na prova|termos de prova/i, '📝', 'roxo'],
    [/meus erros|erro t[íi]pico/i, '❌', 'vermelho'], [/mensagem|regra/i, '🔎', 'ciano'],
    [/ideia central/i, '⭐', 'amarelo'], [/pontos?-chave|resumo/i, '📌', 'azul'], [/exemplo/i, '🧩', 'verde'],
    [/pegadinha/i, '⚠️', 'vermelho'], [/pergunta/i, '❓', 'roxo'], [/gancho|macete/i, '🪝', 'amarelo']
];
const ESTILO_BLOCO = [
    [/^problema/i, '⚠️', 'vermelho'], [/^causa/i, '🔍', 'amarelo'], [/^como descobri|^investiga/i, '🕵️', 'azul'],
    [/^solu[cç][ãa]o|^conserto/i, '✅', 'verde'], [/^regra de ouro/i, '⭐', 'amarelo'], [/^exemplo/i, '🧩', 'verde'],
    [/^pegadinha|^aten[cç][ãa]o/i, '⚠️', 'vermelho']
];
const estiloDe = (lista, t, padrao) => (lista.find(([re]) => re.test(t)) || [null, ...padrao]).slice(1);
const realce = (s) => esc(s).replace(/\b([A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,}(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,})*)\b/g, '<b>$1</b>');

function htmlItens(itens) {
    let html = '', aberta = null;
    const fechar = () => { if (aberta) { html += `</${aberta}>`; aberta = null; } };
    itens.forEach(it => {
        if (it.tipo === 'texto') { fechar(); html += `<p>${realce(it.texto)}</p>`; return; }
        const tag = it.tipo === 'num' ? 'ol' : 'ul';
        if (aberta !== tag) { fechar(); html += `<${tag}>`; aberta = tag; }
        html += `<li>${realce(it.texto)}</li>`;
    });
    fechar();
    return html;
}

export function htmlCartao(nota, materia, { abrirTudo = false } = {}) {
    const [, curto, cor, ic] = infoMateria(materia);
    const indice = nota.secoes.filter(s => s.titulo).map((s, i) => `<a class="an-ind" href="#" data-an="ir" data-i="${i}">${esc(estiloDe(ESTILO_SECAO, s.titulo, ['📘'])[0])} ${esc(s.titulo.split(':')[0])}</a>`).join('');
    return `<article class="an-cartao" style="--an-cor:${cor}">
        <header class="an-topo">
            <span class="an-ic" aria-hidden="true">${ic}</span>
            <div><p class="an-mat">${esc(curto)}${nota.data ? ` · ${esc(nota.data)}` : ''}</p>
            <h3 class="an-tit">${esc(nota.titulo)}</h3>
            ${nota.subtitulo.length ? `<p class="an-sub">${esc(nota.subtitulo.join(' · '))}</p>` : ''}
            ${nota.reteste ? `<p class="an-reteste">📅 Reteste: ${esc(nota.reteste)}</p>` : ''}</div>
        </header>
        ${nota.secoes.length > 2 ? `<nav class="an-indice" aria-label="Seções">${indice}</nav>` : ''}
        ${nota.secoes.map((s, i) => {
            const [icS, corS] = estiloDe(ESTILO_SECAO, s.titulo, ['📘', 'cinza']);
            const corpo = s.blocos.map(b => {
                if (!b.titulo) return `<div class="an-solto">${htmlItens(b.itens)}</div>`;
                const [icB, corB] = estiloDe(ESTILO_BLOCO, b.titulo, ['📘', 'conceito']);
                return `<div class="an-bloco an-${corB}"><p class="an-bloco-tit">${icB} ${esc(b.titulo)}</p>${htmlItens(b.itens)}</div>`;
            }).join('');
            if (!s.titulo) return `<section class="an-secao an-sem-tit">${corpo}</section>`;
            return `<details class="an-secao an-s-${corS}" data-i="${i}" ${abrirTudo || i === 0 ? 'open' : ''}><summary><span class="an-s-ic">${icS}</span>${esc(s.titulo)}</summary>${corpo}</details>`;
        }).join('')}
        ${nota.pergunta ? `<div class="an-bloco an-roxo"><p class="an-bloco-tit">❓ Pergunta de revisão</p><p>${esc(nota.pergunta.p)}</p>${nota.pergunta.r ? `<p class="an-resp"><b>Resposta:</b> ${esc(nota.pergunta.r)}</p>` : ''}</div>` : ''}
    </article>`;
}

// ---------- Guardar e revisar ----------
const ler = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const gravar = (v) => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); return true; } catch (e) { return false; } };
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const somarDias = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dataCurta = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
export function totalParaRevisar() { const h = hojeISO(); return Object.values(ler()).filter(n => n.proxima && n.proxima <= h).length; }

// v258 (10/12): lote diário. No navio, 16 anotações coladas de uma vez venceram juntas e o passo
// "revisar as anotações" (que pedia TODAS) nunca fechava. Agora o dia pede no máximo 3, as que venceram
// há mais tempo; as outras esperam a vez, sem número de atraso. O lote é fixado na primeira consulta do dia.
export const LOTE_ANOTACOES = 3;
const CHAVE_LOTE = 'focopro_notas_lote';
const vencidasOrdenadas = (todas, h) => Object.values(todas).filter(n => n.proxima && n.proxima <= h)
    .sort((a, b) => a.proxima.localeCompare(b.proxima) || (a.criada || '').localeCompare(b.criada || ''));
export function loteDeHoje() {
    const h = hojeISO(), todas = ler();
    let l = null;
    try { l = JSON.parse(localStorage.getItem(CHAVE_LOTE) || 'null'); } catch (e) { l = null; }
    if (!l || l.dia !== h || !Array.isArray(l.ids)) {
        l = { dia: h, ids: vencidasOrdenadas(todas, h).slice(0, LOTE_ANOTACOES).map(n => n.id) };
        try { localStorage.setItem(CHAVE_LOTE, JSON.stringify(l)); } catch (e) { /* vale até fechar */ }
    }
    return l.ids.filter(id => todas[id]);
}
// { lote, feitas, faltam, emEspera }: feita = revisada hoje ou que já não vence hoje.
export function situacaoDoLote() {
    const h = hojeISO(), todas = ler(), ids = loteDeHoje();
    const feita = (id) => todas[id].ultimaRevisao === h || !(todas[id].proxima && todas[id].proxima <= h);
    const feitas = ids.filter(feita).length;
    const noLote = new Set(ids);
    const emEspera = vencidasOrdenadas(todas, h).filter(n => !noLote.has(n.id)).length;
    return { lote: ids.length, feitas, faltam: ids.length - feitas, emEspera };
}

export function abrirAnotacoes() {
    document.querySelector('.anot')?.remove();
    const el = document.createElement('div');
    el.className = 'anot';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Anotações das aulas');
    document.body.appendChild(el);
    document.body.classList.add('anot-aberta');
    let tela = 'lista', aba = 'revisar', atual = null, rascunho = { texto: '', materia: '' }, mostrarResp = false, apagando = false, materiaFiltro = '', aviso = '';

    const fechar = () => { el.remove(); document.body.classList.remove('anot-aberta'); };
    const topo = (titulo, voltar = false) => `<header class="anot-topo">${voltar ? '<button type="button" class="anot-voltar" data-an="lista" aria-label="Voltar">‹</button>' : ''}<p class="anot-titulo">${icone('anotacao')}${esc(titulo)}</p><button type="button" class="anot-x" data-an="fechar" aria-label="Fechar">✕</button></header>`;

    function telaLista() {
        const todas = Object.values(ler()).sort((a, b) => (b.criada || '').localeCompare(a.criada || ''));
        const h = hojeISO();
        const vencidas = todas.filter(n => n.proxima && n.proxima <= h).sort((a, b) => a.proxima.localeCompare(b.proxima));
        const mats = [...new Set(todas.map(n => n.materia))];
        // v258: "Para revisar hoje" mostra o lote do dia (até 3); as outras vencidas ficam "em espera"
        const idsLote = new Set(loteDeHoje());
        const sl = situacaoDoLote();
        const doLote = vencidas.filter(n => idsLote.has(n.id));
        const espera = vencidas.filter(n => !idsLote.has(n.id));
        const lista = (aba === 'revisar' ? doLote : todas).filter(n => !materiaFiltro || n.materia === materiaFiltro);
        const item = (n) => {
            const [, curto, cor, ic] = infoMateria(n.materia);
            const venc = n.proxima && n.proxima <= h;
            return `<button type="button" class="anot-item" style="--an-cor:${cor}" data-an="abrir" data-id="${esc(n.id)}"><span class="anot-item-ic">${icMateria(n.materia)}</span><span class="anot-item-txt"><b>${esc(n.titulo)}</b><small>${esc(curto)} · ${dataCurta(n.criada)} · ${venc ? (idsLote.has(n.id) ? 'revisar hoje' : 'em espera') : n.proxima ? `próxima revisão ${dataCurta(n.proxima)}` : 'revisões concluídas'}</small></span></button>`;
        };
        const htmlEspera = aba === 'revisar' && espera.length ? `<details class="anot-espera"><summary>Em espera (${espera.length}): entram nos próximos dias, ${LOTE_ANOTACOES} por dia</summary><div class="anot-lista">${espera.map(item).join('')}</div></details>` : '';
        const vazioRevisar = sl.lote && !sl.faltam ? `Lote de hoje feito: ${sl.feitas} de ${sl.lote}. ✓` : 'Nada para revisar hoje. ✓';
        return `${topo('Anotações das aulas')}<div class="anot-corpo">
            <button type="button" class="anot-colar" data-an="novo">＋ Colar resumo de uma aula</button>
            ${aviso ? `<p class="anot-aviso" role="status">${esc(aviso)}</p>` : ''}
            <div class="anot-abas" role="tablist"><button type="button" role="tab" class="${aba === 'revisar' ? 'ativa' : ''}" data-an="aba" data-v="revisar">Para revisar hoje (${sl.faltam})</button><button type="button" role="tab" class="${aba === 'todas' ? 'ativa' : ''}" data-an="aba" data-v="todas">Todas (${todas.length})</button></div>
            ${aba === 'todas' && mats.length > 1 ? `<div class="anot-mats"><button type="button" class="${!materiaFiltro ? 'ativo' : ''}" data-an="mat" data-v="">Todas</button>${mats.map(m => `<button type="button" class="${materiaFiltro === m ? 'ativo' : ''}" data-an="mat" data-v="${esc(m)}" style="--an-cor:${infoMateria(m)[2]}">${icMateria(m)}${esc(infoMateria(m)[1])}</button>`).join('')}</div>` : ''}
            ${aba === 'revisar' && sl.lote ? `<p class="anot-lote">Lote de hoje: <b>${sl.feitas} de ${sl.lote}</b> revisadas.</p>` : ''}
            ${lista.length ? `<div class="anot-lista">${lista.map(item).join('')}</div>`
            : `<p class="anot-vazio">${aba === 'revisar' ? (todas.length ? vazioRevisar : 'Nenhuma anotação ainda. Toque em “Colar resumo de uma aula” e cole o texto que a Sala de Aula mandou.') : 'Nenhuma anotação ainda.'}</p>`}
            ${htmlEspera}
            <p class="anot-nota">Cada resumo volta para revisão depois de 1, 7, 30 e 60 dias. Fica guardado neste aparelho, funciona sem internet e entra no “Salvar meu progresso”.</p>
        </div>`;
    }
    function telaNovo() {
        const nota = rascunho.texto.trim() ? lerResumo(rascunho.texto) : null;
        const mat = rascunho.materia || (nota && (MATERIAS.find(m => nota.materia && semAcento(m[1] + ' ' + m[0]).toLowerCase().includes(semAcento(nota.materia).toLowerCase().split(' ')[0]))?.[0] || palpiteMateria(rascunho.texto))) || 'Outra';
        return `${topo(atual ? 'Editar resumo' : 'Colar resumo da aula', true)}<div class="anot-corpo">
            <label class="anot-rot" for="an-texto">Cole aqui o texto inteiro do resumo (do jeito que veio da Sala de Aula)</label>
            <textarea id="an-texto" class="anot-texto" rows="8" placeholder="PROJETO 3: MATRIZ E FILIAL&#10;=== O CENÁRIO ===&#10;...">${esc(rascunho.texto)}</textarea>
            <label class="anot-rot" for="an-mat">Matéria</label>
            <select id="an-mat" class="anot-select">${MATERIAS.map(m => `<option value="${esc(m[0])}" ${m[0] === mat ? 'selected' : ''}>${m[3]} ${esc(m[1])}</option>`).join('')}</select>
            <button type="button" class="anot-colar" data-an="previa">Ver como fica</button>
            ${nota ? `<p class="anot-rot">Prévia</p>${htmlCartao(nota, mat)}<button type="button" class="anot-salvar" data-an="salvar">✓ Salvar anotação</button>` : ''}
        </div>`;
    }
    function telaVer() {
        const n = ler()[atual]; if (!n) { tela = 'lista'; return telaLista(); }
        const nota = lerResumo(n.texto);
        const venc = n.proxima && n.proxima <= hojeISO();
        const perguntaPrimeiro = venc && nota.pergunta && !mostrarResp;
        return `${topo('Anotação', true)}<div class="anot-corpo">
            ${venc ? `<div class="anot-revisar"><p><b>Revisão de hoje.</b> ${nota.pergunta ? 'Responda a pergunta de cabeça antes de abrir.' : 'Antes de abrir as seções, diga em voz alta a ideia central e o bizu deste assunto.'}</p>
                ${perguntaPrimeiro ? `<p class="anot-pergunta">${icone('duvida')}<span>${esc(nota.pergunta.p)}</span></p><button type="button" class="anot-colar" data-an="resposta">Mostrar o resumo</button>` : ''}</div>` : ''}
            ${perguntaPrimeiro ? '' : htmlCartao(nota, n.materia)}
            ${venc && !perguntaPrimeiro ? `<div class="anot-acoes-rev"><button type="button" class="anot-salvar" data-an="revisei" data-v="bem">✓ Lembrei bem</button><button type="button" class="anot-sec" data-an="revisei" data-v="pouco">Lembrei pouco (volta amanhã)</button></div>` : ''}
            <div class="anot-acoes">
                <button type="button" class="anot-sec" data-an="abrir-tudo">Abrir todas as seções</button>
                <button type="button" class="anot-sec" data-an="editar">Editar</button>
                <button type="button" class="anot-sec perigo" data-an="apagar">${apagando ? 'Toque de novo para apagar' : 'Apagar'}</button>
            </div>
            <p class="anot-nota">Criada em ${dataCurta(n.criada)} · ${n.revisoes ? `${n.revisoes} ${n.revisoes === 1 ? 'revisão' : 'revisões'}` : 'ainda não revisada'} · ${n.proxima ? `próxima: ${dataCurta(n.proxima)}` : 'revisões concluídas'}</p>
        </div>`;
    }
    function desenhar() {
        el.innerHTML = tela === 'novo' ? telaNovo() : tela === 'ver' ? telaVer() : telaLista();
        aviso = '';
    }
    el.addEventListener('input', (e) => {
        if (e.target.id === 'an-texto') rascunho.texto = e.target.value;
    });
    el.addEventListener('change', (e) => {
        if (e.target.id === 'an-mat') { rascunho.materia = e.target.value; if (rascunho.texto.trim()) desenhar(); }
    });
    el.addEventListener('click', (e) => {
        const t = e.target.closest('[data-an]'); if (!t) return;
        const a = t.dataset.an;
        if (a === 'ir') {
            e.preventDefault();
            const d = el.querySelector(`details.an-secao[data-i="${t.dataset.i}"]`);
            if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
            return;
        }
        if (a === 'fechar') return fechar();
        if (a === 'lista') { tela = 'lista'; atual = null; apagando = false; return desenhar(); }
        if (a === 'aba') { aba = t.dataset.v; return desenhar(); }
        if (a === 'mat') { materiaFiltro = t.dataset.v; return desenhar(); }
        if (a === 'novo') { tela = 'novo'; atual = null; rascunho = { texto: '', materia: '' }; desenhar(); el.querySelector('#an-texto')?.focus(); return; }
        if (a === 'previa') { const ta = el.querySelector('#an-texto'); if (ta) rascunho.texto = ta.value; return desenhar(); }
        if (a === 'salvar') {
            const texto = rascunho.texto.trim(); if (!texto) return;
            const nota = lerResumo(texto);
            const materia = el.querySelector('#an-mat')?.value || 'Outra';
            const todas = ler();
            const id = atual || `a${Date.now().toString(36)}`;
            const antes = todas[id] || {};
            todas[id] = { ...antes, id, texto, materia, titulo: nota.titulo, criada: antes.criada || hojeISO(), proxima: antes.proxima !== undefined ? antes.proxima : somarDias(INTERVALOS[0]), etapa: antes.etapa || 0, revisoes: antes.revisoes || 0 };
            if (!gravar(todas)) { aviso = 'Não deu para salvar (memória do aparelho cheia?).'; return desenhar(); }
            aviso = atual ? 'Anotação atualizada.' : `Salva. Primeira revisão em ${dataCurta(todas[id].proxima)}.`;
            tela = 'lista'; aba = 'todas'; atual = null; return desenhar();
        }
        if (a === 'abrir') { atual = t.dataset.id; tela = 'ver'; mostrarResp = false; apagando = false; desenhar(); el.scrollTop = 0; return; }
        if (a === 'resposta') { mostrarResp = true; return desenhar(); }
        if (a === 'abrir-tudo') { el.querySelectorAll('details.an-secao').forEach(d => { d.open = true; }); return; }
        if (a === 'editar') { const n = ler()[atual]; rascunho = { texto: n.texto, materia: n.materia }; tela = 'novo'; return desenhar(); }
        if (a === 'apagar') {
            if (!apagando) { apagando = true; return desenhar(); }
            const todas = ler(); delete todas[atual]; gravar(todas); aviso = 'Anotação apagada.'; tela = 'lista'; atual = null; apagando = false; return desenhar();
        }
        if (a === 'revisei') {
            const todas = ler(); const n = todas[atual]; if (!n) return;
            if (t.dataset.v === 'bem') { n.etapa = (n.etapa || 0) + 1; n.proxima = n.etapa < INTERVALOS.length ? somarDias(INTERVALOS[n.etapa]) : null; }
            else { n.etapa = 0; n.proxima = somarDias(1); }
            n.revisoes = (n.revisoes || 0) + 1; n.ultimaRevisao = hojeISO();
            gravar(todas);
            aviso = n.proxima ? `Revisada. Próxima em ${dataCurta(n.proxima)}.` : 'Revisada. Ciclo de revisões concluído.';
            tela = 'lista'; atual = null; return desenhar();
        }
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
    desenhar();
}
