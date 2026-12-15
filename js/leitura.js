// ============================================================
// js/leitura.js - Aprender 2.0: modo leitura (FocoPro)
// ============================================================
// Decidido em 01/11/2026 e simplificado em 05/11/2026: o Aprender é leitura pura, sem perguntas e sem
// controle por cartão. A pessoa avança e volta (← →) pelos cartões do assunto e, no último, toca em
// "Aprendi" ou "Ler novamente".
//   - Cartões: data/aprender-cartoes.json (formato em claude/aprender-2-0.md no Project).
//   - "Aprendi" é uma marca por ASSUNTO, guardada no aparelho (localStorage) com a data e um nível;
//     desde a v186 também sobe para a tabela "aprendidos" (por conta), via app.js
//     (0 na primeira vez; sobe a cada novo "Aprendi"), pronta para um futuro lembrete de releitura.
//   - Quem usou a versão antiga ("Entendi" por cartão): se todos os cartões de um assunto estavam
//     entendidos, ele vira "Aprendi" uma única vez (migrarEntendidos).

import { abrirVideo, formatarDuracao } from './video-aprenda.js';
import { esc } from './ui.js';
import { icone } from './icones.js';
import { diaLocal } from './util.js';
import { lerMemoria, registrarLeitura, responderCartao, RESPOSTAS, INTERVALOS, estadoDoCartao } from './memoria-cartoes.js';
import { htmlNaProva, htmlMapa, htmlFaixaEsquema } from './painel-prova.js';

const ARQUIVO_CARTOES = './data/aprender-cartoes.json';
const CHAVE_APRENDIDOS = 'appEstudos_AprenderAprendidos';
const CHAVE_ENTENDIDOS_ANTIGO = 'appEstudos_Aprender2Entendidos';
const CHAVE_MIGRADO = 'appEstudos_AprenderMigrado1';
const NOMES_NIVEL = { 1: 'Iniciante', 2: 'Intermediário', 3: 'Avançado', 4: 'Especialista' };

// ---------- Dados ----------
let cartoesPorAssunto = null; // Map "materia|assunto" -> cartões, na ordem do arquivo

async function carregarCartoes() {
    if (cartoesPorAssunto) return cartoesPorAssunto;
    try {
        const resp = await fetch(ARQUIVO_CARTOES);
        const lista = resp.ok ? await resp.json() : [];
        const mapa = new Map();
        (Array.isArray(lista) ? lista : []).forEach(c => {
            if (!c || !c.id || !c.materia || !c.assunto) return;
            const chave = `${c.materia}|${c.assunto}`;
            if (!mapa.has(chave)) mapa.set(chave, []);
            mapa.get(chave).push(c);
        });
        cartoesPorAssunto = mapa;
    } catch (e) {
        return new Map(); // sem internet ou arquivo ausente: tenta de novo na próxima vez
    }
    return cartoesPorAssunto;
}

// Assuntos que já têm cartões novos: [{ materia, assunto, cartoes }]
export async function assuntosComCartoes() {
    const mapa = await carregarCartoes();
    return [...mapa.values()].map(cartoes => ({ materia: cartoes[0].materia, assunto: cartoes[0].assunto, cartoes }));
}

// ---------- "Aprendi" por assunto, guardado no aparelho ----------
const chaveAssunto = (materia, assunto) => `${materia}|${assunto}`;
const hojeLocal = () => diaLocal();

// { "materia|assunto": { data: "AAAA-MM-DD", nivel: 0 } }
export function lerAprendidos() {
    try {
        const v = JSON.parse(localStorage.getItem(CHAVE_APRENDIDOS) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) {
        return {};
    }
}

function gravarAprendidos(v) {
    try { localStorage.setItem(CHAVE_APRENDIDOS, JSON.stringify(v)); } catch (e) { /* segue sem guardar */ }
    // v287: "Aprendi" conta como assunto estudado na limpeza da revisão
    try { if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new Event('focopro:estudado')); } catch (e) { /* sem tela */ }
}

// Backup das marcas "Aprendi": arquivo { tipo, versao, exportadoEm, aprendidos }.
export function montarBackupAprendidos(hoje = hojeLocal()) {
    return { tipo: 'focopro-aprendidos', versao: 1, exportadoEm: hoje, aprendidos: lerAprendidos() };
}

// Junta o arquivo com o que já existe no aparelho: fica a marca de data mais recente de cada assunto.
// Devolve { ok, novos, atualizados, ignorados } ou { ok:false, erro }.
export function mesclarBackupAprendidos(arquivo) {
    const origem = arquivo && arquivo.tipo === 'focopro-aprendidos' ? arquivo.aprendidos : null;
    if (!origem || typeof origem !== 'object' || Array.isArray(origem)) return { ok: false, erro: 'Esse arquivo não é um backup do Aprender.' };
    const atual = lerAprendidos();
    let novos = 0, atualizados = 0, ignorados = 0;
    for (const [k, v] of Object.entries(origem)) {
        const valido = k.includes('|') && v && /^\d{4}-\d{2}-\d{2}$/.test(String(v.data));
        if (!valido) { ignorados++; continue; }
        const nivel = Math.max(0, Math.min(Number(v.nivel) || 0, 4));
        const em = Number(v.em) || undefined;
        if (!atual[k]) { atual[k] = { data: v.data, nivel, ...(em ? { em } : {}) }; novos++; }
        else if (v.data > atual[k].data || (v.data === atual[k].data && nivel > (Number(atual[k].nivel) || 0))) { atual[k] = { data: v.data, nivel, ...(em ? { em } : {}) }; atualizados++; }
    }
    gravarAprendidos(atual);
    return { ok: true, novos, atualizados, ignorados };
}

// A11 (v186): o app avisa a nuvem a cada marca; aqui só guardamos quem ouvir.
let aoMarcarAprendido = null;
export function ouvirMarcaAprendi(fn) { aoMarcarAprendido = typeof fn === 'function' ? fn : null; }

export function marcarAprendi(materia, assunto, hoje = hojeLocal()) {
    const v = lerAprendidos();
    const k = chaveAssunto(materia, assunto);
    v[k] = { data: hoje, nivel: v[k] ? Math.min((Number(v[k].nivel) || 0) + 1, 4) : 0, em: Date.now() };   // em (v290): o momento, para liberar o que travou antes
    gravarAprendidos(v);
    if (aoMarcarAprendido) { try { aoMarcarAprendido(k, v[k]); } catch (e) { /* nuvem é opcional */ } }
    return v[k];
}

export function assuntoAprendido(materia, assunto, aprendidos = lerAprendidos()) {
    return Boolean(aprendidos[chaveAssunto(materia, assunto)]);
}

// Converte o "Entendi" por cartão da versão antiga: assunto com todos os cartões entendidos vira "Aprendi".
// Roda uma vez por aparelho. `lista` = [{ materia, assunto, cartoes }].
export function migrarEntendidos(lista) {
    try {
        if (localStorage.getItem(CHAVE_MIGRADO)) return;
        const antigo = JSON.parse(localStorage.getItem(CHAVE_ENTENDIDOS_ANTIGO) || '{}') || {};
        const v = lerAprendidos();
        lista.forEach(a => {
            const k = chaveAssunto(a.materia, a.assunto);
            if (v[k] || !a.cartoes.every(c => antigo[c.id])) return;
            const datas = a.cartoes.map(c => String(antigo[c.id])).sort();
            v[k] = { data: datas[datas.length - 1], nivel: 0 };
        });
        gravarAprendidos(v);
        localStorage.setItem(CHAVE_MIGRADO, '1');
    } catch (e) { /* segue sem migrar */ }
}

// ---------- Navegação (regras puras, testáveis sem tela) ----------
export function novaSessao(total) {
    return { indice: 0, total };
}

// 'proximo' e 'anterior' andam um cartão; passar do último leva à tela final (indice === total)
export function navegar(sessao, acao) {
    if (acao === 'proximo') return { ...sessao, indice: Math.min(sessao.indice + 1, sessao.total) };
    if (acao === 'anterior') return { ...sessao, indice: Math.max(sessao.indice - 1, 0) };
    return sessao;
}

// ---------- Tela ----------
// Separa o exemplo do resumo ("... Exemplo: ..." ou "... Ex.: ...") para dar destaque à frase central
function dividirExemplo(texto) {
    const t = String(texto || '');
    const m = t.match(/\s(Exemplo:|Ex\.:)/);
    return m ? [t.slice(0, m.index), t.slice(m.index + 1)] : [t, ''];
}

// Modelo "direto ao ponto" v2 (13/11/2026): cor por papel, não por assunto.
// azul = o conceito do cartão; laranja = o vizinho que se confunde; âmbar = "Na prova"; lilás = exemplo.
// A cor nunca é a única pista: a sigla vem em negrito e cada bloco tem rótulo.
// Tudo sai dos campos que já existem (sem campo novo): a sigla vem do "(SIGLA)" do termo em inglês.
function separarSigla(texto) {
    const t = String(texto || '').trim();
    const m = t.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    return m ? { nome: m[1].trim(), parenteses: m[2].trim() } : { nome: t, parenteses: '' };
}
const ehSigla = s => /^[A-Z0-9][A-Za-z0-9./-]{1,11}$/.test(s) && /[A-Z]{2}/.test(s);

function palavras(t) { return new Set((String(t || '').toLowerCase().match(/[a-zà-ú0-9]{4,}/g) || [])); }
function repete(a, b) {
    const A = palavras(a), B = palavras(b);
    if (!A.size) return true;
    let comum = 0; A.forEach(w => { if (B.has(w)) comum++; });
    return comum / A.size >= 0.5;
}
// Destaca a sigla do conceito (azul) na frase, só a primeira vez
function marcarSigla(textoEsc, sigla, classe) {
    if (!sigla) return textoEsc;
    const re = new RegExp(`(^|[^A-Za-z0-9])(${sigla.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![A-Za-z0-9])`);
    return textoEsc.replace(re, `$1<b class="${classe}">$2</b>`);
}
// "DHCP entrega…" depois do rótulo DHCP: tira a sigla repetida do começo da frase
function semSiglaInicial(texto, conceito) {
    const { nome, parenteses } = separarSigla(conceito);
    const sig = ehSigla(nome) ? nome : (ehSigla(parenteses) ? parenteses : '');
    if (!sig) return texto;
    if (new RegExp(`^(o |a )?${sig}\\s*\\(`, 'i').test(String(texto))) return texto;
    const t = String(texto).replace(new RegExp(`^(o |a )?${sig}\\s+`, 'i'), '');
    return t.charAt(0).toUpperCase() + t.slice(1);
}
function rotuloVizinho(conceito) {
    const { nome, parenteses } = separarSigla(conceito);
    if (parenteses && ehSigla(nome)) return `<b class="lv-viz">${esc(nome)}</b> <small class="lv-extenso">${esc(parenteses)}</small>`;
    if (parenteses && ehSigla(parenteses)) return `<b class="lv-viz">${esc(parenteses)}</b> <small class="lv-extenso">${esc(nome)}</small>`;
    if (/^erro comum$/i.test(nome)) return '';
    return `<b class="lv-viz">${esc(nome)}</b>`;
}

// ---------- "Agora compare" (fim do assunto) ----------
const normConceito = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\(.*?\)/g, '').split(':')[0].replace(/\s+/g, ' ').trim();
const mesmoConceito = (a, b) => { const x = normConceito(a), y = normConceito(b); return !!x && !!y && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };

// Pares "Não confundir" em que os DOIS lados já foram lidos: os cartões deste assunto e os de assuntos marcados "Aprendi".
export function paresParaComparar(cartoes, conhecidos = []) {
    const todos = [...cartoes, ...conhecidos];
    const acharCartao = nome => todos.find(x => mesmoConceito(x.conceito, nome));
    const linhas = new Map();
    for (const c of cartoes) {
        if (/\s×\s/.test(c.conceito || '')) continue;
        for (const p of (Array.isArray(c.nao_confundir) ? c.nao_confundir : [])) {
            if (!p || !p.conceito || /^erro comum$/i.test(String(p.conceito).trim())) continue;
            const outro = acharCartao(p.conceito);
            if (!outro) continue;
            const a = String(c.conceito).split(':')[0].trim(), b = String(outro.conceito).split(':')[0].trim();
            const chave = [normConceito(a), normConceito(b)].sort().join('|');
            if (!linhas.has(chave)) linhas.set(chave, { a, b, difA: dividirExemplo(c.resumo)[0], difB: '' });
            const l = linhas.get(chave);
            if (normConceito(l.b) === normConceito(b)) l.difB = String(p.diferenca || '');
            else l.difA = String(p.diferenca || '');
        }
    }
    return [...linhas.values()].map(l => ({ ...l, difB: l.difB || dividirExemplo(acharCartao(l.b).resumo)[0] }));
}

function compararHTML(c) {
    return `
        <article class="leitura-cartao v2 leitura-comparar">
            <p class="leitura-meta">${esc(c.materia)} · revisão do assunto</p>
            <h3 class="leitura-conceito" tabindex="-1">Agora compare</h3>
            <p class="leitura-fim-dica">Você já leu os dois lados de cada par. É aqui que a prova costuma trocar um pelo outro.</p>
            ${c.pares.map(l => `<section class="leitura-bloco lv-comp">
                <h4><span class="lv-conc">${esc(l.a)}</span> <span class="lv-x">×</span> <span class="lv-viz">${esc(l.b)}</span></h4>
                <ul class="lv-pares"><li class="lv-par"><b class="lv-conc">${esc(l.a)}</b><span>${esc(l.difA)}</span></li>
                <li class="lv-par lv-par-viz"><b class="lv-viz">${esc(l.b)}</b><span>${esc(l.difB)}</span></li></ul></section>`).join('')}
        </article>`;
}

// Título do cartão (sigla em destaque, comparação "A × B"): o mesmo na frente (pergunta) e no verso
function tituloDoCartao(c) {
    const ingles = separarSigla(c.termo_ingles);
    const doConceito = separarSigla(c.conceito);
    const sigla = ehSigla(ingles.parenteses) ? ingles.parenteses : (ehSigla(doConceito.parenteses) ? doConceito.parenteses : '');
    let nomeConceito = (!ehSigla(ingles.parenteses) && sigla) ? doConceito.nome : String(c.conceito);
    if (sigla) nomeConceito = nomeConceito.replace(new RegExp(`^${sigla}\\s*[:–-]\\s*`), '');
    const comparacao = /\s×\s/.test(c.conceito || '');
    let titulo;
    if (comparacao) {
        const [a, b] = String(c.conceito).split(/\s×\s/);
        titulo = `<span class="lv-conc">${esc(a)}</span> <span class="lv-x">×</span> <span class="lv-viz">${esc(b)}</span>`;
    } else if (sigla) {
        titulo = `<span class="lv-conc">${esc(sigla)}</span> <small class="lv-extenso">${esc(nomeConceito)}</small>`;
    } else {
        titulo = esc(c.conceito);
    }
    return { ingles, sigla, comparacao, titulo };
}

// v280 (Aprender 3.0): a frente do cartão já lido. Só o conceito: a resposta fica no verso.
function frenteHTML(c, s) {
    const { comparacao, titulo } = tituloDoCartao(c);
    const nivel = s ? Number(s.n) || 0 : 0;
    return `
        <article class="leitura-cartao v2 lv-frente">
            <p class="leitura-meta">${esc(c.materia)} · ${esc(c.assunto)}</p>
            <p class="lv-pergunta-rot">${icone('duvida')}Lembra?</p>
            <h3 class="leitura-conceito" tabindex="-1">${titulo}</h3>
            <p class="lv-pergunta-dica">${comparacao ? 'Diga de cabeça a diferença entre os dois e quando cai cada um.' : 'Diga de cabeça o que é, um exemplo e a pegadinha de prova.'} Só depois vire o cartão.</p>
            <p class="lv-nivel" aria-label="Nível de memória ${nivel} de ${INTERVALOS.length - 1}">${Array.from({ length: INTERVALOS.length - 1 }, (_, i) => `<i class="${i < nivel ? 'on' : ''}"></i>`).join('')}<span>${nivel >= 3 ? 'firme' : nivel === 1 ? 'lembrou 1 vez' : nivel ? `lembrou ${nivel} vezes seguidas` : 'aprendendo'}</span></p>
        </article>`;
}

function cartaoHTML(c) {
    if (c && c.tipo === 'comparar') return compararHTML(c);
    const [central, exemplo] = dividirExemplo(c.resumo);
    // 29/11 (pedido do Nathan): na leitura, o cartão não mostra o "Não confundir" (ainda não se conhece o vizinho).
    // Os pares voltam no cartão "Agora compare", no fim do assunto, só quando os dois lados já foram lidos.
    // "Erro comum" continua no cartão: não depende de conhecer outro conceito.
    const pares = Array.isArray(c.nao_confundir) ? c.nao_confundir.filter(p => p && p.conceito && /^erro comum$/i.test(String(p.conceito).trim())) : [];
    const { ingles, sigla, comparacao, titulo } = tituloDoCartao(c);
    const nomeEn = (sigla && !comparacao) ? ingles.nome : String(c.termo_ingles || '').trim();
    const traducao = String(c.traducao || '').trim();
    // v201 (modelo direto ao ponto): a tradução só aparece quando é curta (nome em português, até 6 palavras).
    // Tradução longa vira definição repetida e deixa o cartão com cara de modelo antigo; o dado continua no JSON.
    const traducaoCurta = traducao.split(/\s+/).length <= 6 && !/[:.;]/.test(traducao.replace(/\.$/, ''));
    const mostrarTraducao = traducao && traducaoCurta && !repete(traducao, c.resumo);
    const linhaNC = p => {
        const dif = String(p.diferenca || '');
        const partes = dif.split(/;\s*/);
        // Sala Design (13/11): o lado do próprio conceito já está no resumo; mostra só o vizinho
        if (partes.length === 2 && sigla && new RegExp(`\\b${sigla}\\b`).test(partes[0]) && !new RegExp(`\\b${sigla}\\b`).test(partes[1])) {
            return `<li class="lv-par lv-par-viz">${rotuloVizinho(p.conceito)}<span>${esc(semSiglaInicial(partes[1], p.conceito))}</span></li>`;
        }
        return `<li class="lv-par lv-par-viz">${rotuloVizinho(p.conceito)}<span>${esc(dif)}</span></li>`;
    };
    return `
        <article class="leitura-cartao v2">
            <p class="leitura-meta">${esc(c.materia)} · ${esc(NOMES_NIVEL[c.nivel] || 'Iniciante')}</p>
            <h3 class="leitura-conceito" tabindex="-1">${titulo}</h3>
            ${nomeEn ? `<p class="leitura-termo"><span class="leitura-en">EN</span><span lang="en">${esc(nomeEn)}</span>${mostrarTraducao ? `<span class="leitura-traducao">→ ${esc(traducao)}</span>` : ''}</p>` : (mostrarTraducao ? `<p class="leitura-termo"><span class="leitura-traducao">${esc(traducao)}</span></p>` : '')}
            <p class="leitura-resumo">${comparacao
                ? marcarSigla(marcarSigla(esc(central), String(c.conceito).split(/\s×\s/)[0].trim(), 'lv-conc'), String(c.conceito).split(/\s×\s/)[1].trim(), 'lv-viz')
                : marcarSigla(esc(central), sigla, 'lv-conc')}</p>
            ${exemplo ? `<p class="leitura-exemplo">${esc(exemplo)}</p>` : ''}
            ${pares.length ? `<section class="leitura-bloco"><h4>${icone("ciclo")}${pares.every(p => /^erro comum$/i.test(String(p.conceito).trim())) ? 'Erro comum' : 'Não confundir'}</h4><ul class="lv-pares">${pares.map(linhaNC).join('')}</ul></section>` : ''}
            ${c.atencao ? `<section class="leitura-bloco atencao"><h4>${icone("alvo")}Na prova</h4><p>${esc(c.atencao)}</p></section>` : ''}
            ${fonteHTML(c.fonte)}
        </article>`;
}

// Fontes: o texto do cartão traz título e endereço de cada fonte, separados por " ; ". Na leitura ficam recolhidas
// ("Ver fonte"), cada uma com o título e um link curto, para não ocupar a tela nem estourar a largura (05/11/2026).
export function fonteHTML(fonte) {
    const partes = String(fonte || '').split(/\s;\s/).map(p => p.trim()).filter(Boolean);
    if (!partes.length) return '';
    const itens = partes.map(p => {
        const m = p.match(/https?:\/\/\S+/);
        const titulo = (m ? p.replace(m[0], '') : p).replace(/\s*[—-]\s*$/, '').trim();
        const link = m ? ` <a href="${esc(m[0])}" target="_blank" rel="noopener noreferrer">abrir</a>` : '';
        return `<li>${esc(titulo)}${link}</li>`;
    }).join('');
    return `<details class="leitura-fonte"><summary>Ver fonte${partes.length > 1 ? 's' : ''}</summary><ul>${itens}</ul></details>`;
}

// Abre a leitura de um assunto. Só um por vez.
// aoPraticar (opcional): se vier, a tela final ganha o botão "Praticar" (atalho para as questões do assunto
// no Testar). Quem chama decide se há questões; sem a função, o botão não aparece.
// aoAprender (opcional): chamado depois de marcar "Aprendi".
// nivelPraticar (opcional): nome do nível que o Praticar abre, para o texto não prometer o nível errado.
// avisoSemQuestoes (opcional): sem aoPraticar, frase que explica por que não há o que praticar.
// Faixa de vídeos da leitura. Um vídeo: um botão de uma linha. Dois ou mais: um botão só ("▶ 4 vídeos · 6:41")
// que abre a lista por cima do cartão; o cartão fica com a tela inteira (pedido do Nathan, 14/11).
function faixaVideos(videos) {
    if (!videos.length) return '';
    const botao = (v, i) => `<button type="button" class="leitura-video" data-acao="video" data-i="${i}">${icone("play")}${esc(v.titulo)} <span>${formatarDuracao(v.duracao)}</span></button>`;
    if (videos.length === 1) return `<div class="leitura-videos">${botao(videos[0], 0)}</div>`;
    const total = videos.reduce((s, v) => s + (Number(v.duracao) || 0), 0);
    return `<div class="leitura-videos multi">
            <button type="button" class="leitura-video leitura-videos-abrir" data-acao="videos" aria-expanded="false" aria-controls="leitura-videos-lista">${icone("play")}${videos.length} vídeos do assunto <span>${formatarDuracao(total)}</span><b class="seta" aria-hidden="true">▾</b></button>
            <div class="leitura-videos-lista" id="leitura-videos-lista" hidden>${videos.map(botao).join('')}</div>
        </div>`;
}

// videos (opcional): vídeos "Aprenda em 1 min" do assunto (data/videos.json); cada um ganha um botão no topo da leitura.
// revisao (v280): "Cartões de hoje", cartões de vários assuntos, todos como pergunta, sem "Aprendi" no fim.
// painel (v292, D2): os dados da abertura do assunto (montarAbertura). Com ele, no computador a leitura vira três
// colunas: Mapa do assunto · cartão · Na prova. No celular, o painel abre por um botão abaixo do cartão.
export function abrirLeitura(cartoes, { titulo, aoFechar, aoPraticar, aoAprender, nivelPraticar, avisoSemQuestoes, videos = [], revisao = false, painel = null } = {}) {
    if (!Array.isArray(cartoes) || !cartoes.length || document.querySelector('.leitura')) return;
    // Cartão "Agora compare" no fim, quando houver pares com os dois lados já lidos
    const aprendidos = lerAprendidos();
    if (!revisao) {
        const conhecidos = cartoesPorAssunto ? [...cartoesPorAssunto.entries()]
            .filter(([k]) => aprendidos[k] && k !== `${cartoes[0].materia}|${cartoes[0].assunto}`).flatMap(([, v]) => v) : [];
        const paresComp = paresParaComparar(cartoes, conhecidos);
        if (paresComp.length) cartoes = [...cartoes, { tipo: 'comparar', materia: cartoes[0].materia, assunto: cartoes[0].assunto, pares: paresComp }];
    }
    // v280: cartão já lido antes de abrir vira pergunta (frente, "Mostrar resposta", Lembrei/Quase/Não lembrei).
    // Cartão nunca lido é lido normalmente e entra na memória (volta amanhã como pergunta).
    const memoriaAntes = lerMemoria();
    const ehPergunta = (c) => c && c.id && c.tipo !== 'comparar' && (revisao || Boolean(memoriaAntes[c.id]));
    const virados = new Set();
    const respostas = {};   // id -> resposta desta sessão
    const assunto = titulo || cartoes[0].assunto;
    const materia = cartoes[0].materia;
    let sessao = novaSessao(cartoes.length);
    const jaEraAprender = document.body.classList.contains('modo-aprender');
    const focoAntes = document.activeElement;

    const el = document.createElement('div');
    el.className = 'leitura';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'leitura-titulo');
    const d2 = Boolean(painel) && !revisao;
    if (d2) el.classList.add('lv-d2');
    const podePraticarJa = typeof aoPraticar === 'function';
    el.innerHTML = `
        <header class="leitura-topo">
            <div>
                <p class="leitura-faixa">${icone("livro")}${revisao ? 'Cartões de hoje · puxe da memória' : `Aprender · ${esc(materia)}`}</p>
                <h2 id="leitura-titulo" class="leitura-titulo">${esc(assunto)}</h2>
            </div>
            <div class="lv-topo-acoes">
                ${d2 ? `<button type="button" class="lv-prova-btn" data-acao="painel" aria-expanded="false" aria-controls="lv-prova" aria-label="Na prova: peso, seus números e a pegadinha">${icone('alvo')}<span>Na prova</span></button>` : ''}
                <button type="button" class="leitura-sair" data-acao="fechar" aria-label="Sair da leitura">${icone("fechar")}</button>
            </div>
        </header>
        <div class="lv-grade">
            ${d2 ? '<nav class="lv-mapa" aria-label="Mapa do assunto"></nav>' : ''}
            <div class="lv-centro">
                ${faixaVideos(videos)}
                <div class="leitura-bolas" aria-hidden="true"></div>
                <p class="leitura-contagem" aria-live="polite"></p>
                ${d2 ? '<div class="lv-esq-area"></div>' : ''}
                <div class="leitura-corpo"></div>
                <div class="leitura-acoes"></div>
                <p class="leitura-atalhos">Teclado: ← anterior · → próximo · espaço = virar · 1 2 3 = não lembrei, quase, lembrei · Esc = sair</p>
            </div>
            ${d2 ? `<aside class="lv-prova" id="lv-prova" aria-label="Na prova"><button type="button" class="lv-prova-fechar" data-acao="painel" aria-label="Fechar o painel Na prova">${icone('fechar')}</button>${htmlNaProva(painel, { podePraticar: podePraticarJa })}</aside>` : ''}
        </div>`;
    const bolas = el.querySelector('.leitura-bolas');
    const contagem = el.querySelector('.leitura-contagem');
    const corpo = el.querySelector('.leitura-corpo');
    const acoes = el.querySelector('.leitura-acoes');
    const naFinal = () => sessao.indice >= cartoes.length;

    // v292 (D2): mapa do assunto e faixa do esquema, redesenhados a cada cartão (o estado muda ao ler/responder)
    function desenharLados() {
        if (!d2) return;
        const memoria = lerMemoria();
        const itens = cartoes.map((c) => c && c.tipo === 'comparar'
            ? { conceito: 'Agora compare (resumo)', estado: 'novo' }
            : { conceito: c.conceito, estado: estadoDoCartao(c.id, memoria) });
        el.querySelector('.lv-mapa').innerHTML = htmlMapa(itens, naFinal() ? -1 : sessao.indice);
        const c = cartoes[sessao.indice];
        el.querySelector('.lv-esq-area').innerHTML = !naFinal() && c && c.id ? htmlFaixaEsquema(painel.esquema, c.id) : '';
    }
    function desenhar() {
        bolas.innerHTML = cartoes.map((c, i) => `<i class="leitura-bola${i < sessao.indice ? ' feita' : ''}${i === sessao.indice ? ' atual' : ''}${c && respostas[c.id] ? ` r-${respostas[c.id]}` : ''}"></i>`).join('');
        const nResp = Object.values(respostas);
        const placar = nResp.length ? `${nResp.filter((r) => r === 'lembrei').length} lembrei · ${nResp.filter((r) => r === 'quase').length} quase · ${nResp.filter((r) => r === 'nao').length} não lembrei` : '';
        if (naFinal() && revisao) {
            contagem.textContent = `${cartoes.length} de ${cartoes.length}`;
            const semResposta = cartoes.length - nResp.length;
            corpo.innerHTML = `
                <div class="leitura-fim">
                    <p class="leitura-fim-icone" aria-hidden="true">${icone("feito")}</p>
                    <h3 class="leitura-conceito" tabindex="-1">Cartões de hoje feitos</h3>
                    <p>${placar || 'Nenhum cartão respondido.'}</p>
                    <p class="leitura-fim-dica">O que você lembrou volta mais tarde (3, 7, 21 dias); o que não lembrou volta amanhã.${semResposta ? ` ${semResposta} ${semResposta === 1 ? 'cartão ficou' : 'cartões ficaram'} sem resposta e ${semResposta === 1 ? 'continua' : 'continuam'} para hoje.` : ''}</p>
                </div>`;
            acoes.innerHTML = `<button type="button" class="leitura-btn entendi" data-acao="fechar">Fechar</button>`;
        } else if (naFinal()) {
            contagem.textContent = `${cartoes.length} de ${cartoes.length} cartões lidos`;
            corpo.innerHTML = `
                <div class="leitura-fim">
                    <p class="leitura-fim-icone" aria-hidden="true">${icone("feito")}</p>
                    <h3 class="leitura-conceito" tabindex="-1">Você leu os ${cartoes.length} cartões</h3>
                    <p>${esc(assunto)}</p>
                    ${placar ? `<p class="leitura-fim-placar">Puxando da memória: ${placar}.</p>` : ''}
                    <p class="leitura-fim-dica">${typeof aoPraticar === 'function'
                        ? `"Aprendi" marca o assunto e já abre as questões dele (nível ${esc(nivelPraticar || 'Iniciante')}). "Praticar" abre as questões sem marcar.`
                        : 'Toque em "Aprendi" para marcar o assunto como aprendido.'}</p>
                    ${typeof aoPraticar !== 'function' && avisoSemQuestoes ? `<p class="leitura-fim-dica leitura-sem-questoes">${esc(avisoSemQuestoes)}</p>` : ''}
                </div>`;
            acoes.innerHTML = `
                <button type="button" class="leitura-btn ainda" data-acao="denovo">Ler novamente</button>
                <button type="button" class="leitura-btn entendi" data-acao="aprendi">${typeof aoPraticar === 'function' ? 'Aprendi ✓ e praticar →' : 'Aprendi ✓'}</button>
                ${typeof aoPraticar === 'function' ? '<button type="button" class="leitura-btn praticar" data-acao="praticar">Praticar →</button>' : ''}`;
        } else {
            const c = cartoes[sessao.indice];
            contagem.textContent = `${sessao.indice + 1} de ${cartoes.length}${revisao ? ` · ${esc(c.assunto)}` : ''}`;
            const anterior = `<button type="button" class="leitura-btn ainda" data-acao="anterior"${sessao.indice === 0 ? ' disabled' : ''}>← Anterior</button>`;
            if (ehPergunta(c) && !virados.has(sessao.indice)) {
                corpo.innerHTML = frenteHTML(c, lerMemoria()[c.id]);
                acoes.innerHTML = `${anterior}
                    <button type="button" class="leitura-btn entendi" data-acao="virar">Mostrar resposta</button>`;
            } else if (ehPergunta(c)) {
                corpo.innerHTML = cartaoHTML(c);
                const marcada = respostas[c.id];
                acoes.innerHTML = `<p class="lv-como">Como foi? Seja honesto: é isso que decide quando ele volta.</p>
                    ${Object.entries(RESPOSTAS).map(([k, x]) => `<button type="button" class="leitura-btn lv-resp lv-resp-${k}${marcada === k ? ' marcada' : ''}" data-acao="resp" data-r="${k}" aria-pressed="${marcada === k}">${esc(x.rotulo)}</button>`).join('')}`;
            } else {
                if (c && c.id && c.tipo !== 'comparar') registrarLeitura(c.id);   // primeira leitura: volta amanhã como pergunta
                corpo.innerHTML = cartaoHTML(c);
                acoes.innerHTML = `${anterior}
                    <button type="button" class="leitura-btn entendi" data-acao="proximo">${sessao.indice === cartoes.length - 1 ? 'Concluir' : 'Próximo →'}</button>`;
            }
        }
        corpo.scrollTop = 0;
        requestAnimationFrame(() => { corpo.scrollTop = 0; }); // celular: garante o topo depois do layout
        desenharLados();
        const tituloCartao = corpo.querySelector('.leitura-conceito');
        if (tituloCartao) tituloCartao.focus({ preventScroll: true });
    }

    function mostrarListaVideos(abrir) {
        const lista = el.querySelector('.leitura-videos-lista');
        const abre = el.querySelector('.leitura-videos-abrir');
        if (!lista || !abre) return;
        lista.hidden = !abrir;
        abre.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    }

    function agir(acao, botao) {
        if (acao === 'fechar') return fechar();
        if (acao === 'videos') return mostrarListaVideos(botao.getAttribute('aria-expanded') !== 'true');
        if (acao === 'video') {
            mostrarListaVideos(false);
            const v = videos[Number(botao && botao.dataset.i)];
            // "Praticar" do vídeo faz o mesmo que o da leitura (sem marcar "Aprendi"): fecha a leitura e abre as questões
            return abrirVideo(v, { aoPraticar: typeof aoPraticar === 'function' ? () => { fechar(); aoPraticar(); } : undefined, nivelPraticar });
        }
        if (acao === 'aprendi') {
            if (!naFinal()) return;
            marcarAprendi(materia, assunto);
            fechar();
            if (typeof aoAprender === 'function') aoAprender();
            // Marcou "Aprendi": segue direto para as questões do assunto (antes voltava à tela inicial)
            if (typeof aoPraticar === 'function') return aoPraticar();
            return;
        }
        if (acao === 'praticar') {
            // só vale na tela final: fecha a leitura e deixa o app abrir as questões (não marca "Aprendi")
            if (!naFinal() || typeof aoPraticar !== 'function') return;
            fechar();
            return aoPraticar();
        }
        if (acao === 'denovo') { sessao = novaSessao(cartoes.length); virados.clear(); return desenhar(); }
        // v292 (D2): mapa leva ao cartão; botão do painel no celular; praticar direto do painel (não marca "Aprendi")
        if (acao === 'ir') { const i = Number(botao && botao.dataset.i); if (i >= 0 && i < cartoes.length) { sessao = { ...sessao, indice: i }; desenhar(); } return; }
        if (acao === 'painel') {
            const aberto = el.classList.toggle('lv-prova-aberta');
            const bt = el.querySelector('.lv-prova-btn');
            if (bt) bt.setAttribute('aria-expanded', String(aberto));
            const alvoFoco = aberto ? el.querySelector('.lv-prova-fechar') : bt;
            if (alvoFoco) alvoFoco.focus({ preventScroll: true });
            return;
        }
        if (acao === 'praticar-ja') { if (typeof aoPraticar !== 'function') return; fechar(); return aoPraticar(); }
        if (acao === 'virar') { if (!naFinal()) { virados.add(sessao.indice); desenhar(); } return; }
        if (acao === 'resp') {
            const c = cartoes[sessao.indice];
            const r = botao && botao.dataset.r;
            if (naFinal() || !ehPergunta(c) || !virados.has(sessao.indice) || !RESPOSTAS[r]) return;
            responderCartao(c.id, r);
            respostas[c.id] = r;
            sessao = navegar(sessao, 'proximo');
            return desenhar();
        }
        if (acao === 'proximo' || acao === 'anterior') {
            if (naFinal() && acao === 'proximo') return;
            sessao = navegar(sessao, acao);
            desenhar();
        }
    }

    // Captura: os atalhos do app (busca "/", letras do Modo Foco) não podem agir por trás da leitura
    function aoTeclar(e) {
        if (document.querySelector('.video-tela')) return; // o vídeo aberto por cima cuida do teclado
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Tab') {
            const focaveis = [...el.querySelectorAll('button:not([disabled]), summary, a[href]')];
            if (!focaveis.length) return;
            const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
            if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
            else if (!el.contains(document.activeElement)) { e.preventDefault(); primeiro.focus(); }
            return;
        }
        e.stopPropagation();
        if (e.key === 'Escape') {
            e.preventDefault();
            const lista = el.querySelector('.leitura-videos-lista');
            if (lista && !lista.hidden) return mostrarListaVideos(false); // Esc fecha a lista antes de fechar a leitura
            if (el.classList.contains('lv-prova-aberta')) return agir('painel');   // v292: e a folha "Na prova" no celular
            agir('fechar');
        }
        else if (!naFinal() && ehPergunta(cartoes[sessao.indice]) && !virados.has(sessao.indice) && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('button, summary, a')) { e.preventDefault(); agir('virar'); }
        else if (!naFinal() && ehPergunta(cartoes[sessao.indice]) && virados.has(sessao.indice) && ['1', '2', '3'].includes(e.key)) {
            e.preventDefault();
            const r = Object.keys(RESPOSTAS).find((k) => RESPOSTAS[k].tecla === e.key);
            agir('resp', { dataset: { r } });
        }
        else if (e.key === 'ArrowRight' && !naFinal()) { e.preventDefault(); agir('proximo'); }
        else if (e.key === 'ArrowLeft' && sessao.indice > 0) { e.preventDefault(); agir('anterior'); }
    }

    let fechada = false;
    function fechar() {
        if (fechada) return;
        fechada = true;
        document.removeEventListener('keydown', aoTeclar, true);
        el.classList.remove('visivel');
        if (!jaEraAprender) document.body.classList.remove('modo-aprender');
        setTimeout(() => el.remove(), 180);
        if (focoAntes && typeof focoAntes.focus === 'function' && document.contains(focoAntes)) focoAntes.focus({ preventScroll: true });
        if (typeof aoFechar === 'function') aoFechar();
    }

    el.addEventListener('click', (e) => {
        if (!e.target.closest('.leitura-videos')) mostrarListaVideos(false); // toque fora fecha a lista de vídeos
        const botao = e.target.closest('[data-acao]');
        if (botao && !botao.disabled) agir(botao.dataset.acao, botao);
    });
    document.addEventListener('keydown', aoTeclar, true);
    document.body.classList.add('modo-aprender');
    document.body.appendChild(el);
    desenhar();
    requestAnimationFrame(() => el.classList.add('visivel'));
}
