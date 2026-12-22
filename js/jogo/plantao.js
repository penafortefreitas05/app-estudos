// ============================================================
// js/jogo/plantao.js - Plantão de TI: o jogo dos chamados de Redes (12/2026)
// ============================================================
// Substitui as Missões de bolso de Redes. Cada fase é um chamado de js/lab/bolso-missoes.js (a rede com o
// defeito, os comandos, as causas, os consertos e a lição) jogado em tela cheia:
//   chamado → investigar → diagnosticar → consertar → questão da prova → resultado.
// Tudo roda no simulador do Laboratório (js/lab/motor.js): o que cada comando mostra e o caminho de cada
// pacote saem da simulação, não de texto escrito à mão. Os pings são animados quadro a quadro, cabo a cabo
// (ARP em amarelo, pedido em azul, resposta em verde); onde parar, fica marcado e dá para tocar.
// Regras: 3 vidas por fase (causa ou conserto errado custa uma e sempre explica por quê); cada investigação
// gasta 2 minutos do plantão; 3 estrelas = sem erro e sem investigar demais; abaixo de 3, revanche em 3 dias.
// Funciona sem internet. Progresso em focopro_lab_jogo_missoes (entra no "Salvar meu progresso").
import * as M from '../lab/motor.js';
import { MISSOES } from '../lab/missoes.js';
import { MISSOES_BOLSO, CAPITULOS } from '../lab/bolso-missoes.js';
import { executar, descreverCmd } from '../lab/bolso.js';
import { registrarMissaoFeita } from '../lab-feitas.js';
import { lerLocal, gravarLocal, esc, ordemFixa, diaLocal, somarDias } from '../util.js';
import { icone } from '../icones.js';
import { EXTRAS } from './extras-redes.js';
import { FERRAMENTAS, ACOES, PREFIXOS, mascaraDe, ferramentasDo, destinosDoPing, acoesDo, aplicarAcao, ipDuplicado, explicarErro, avisoDepois, classificarReplay, estrelasV2, descreverAcao } from './acoes.js';
import { gerarPergunta, DURACAO } from './treino.js';

export const CHAVE_JOGO = 'focopro_lab_jogo_missoes';
export const CHAVE_TREINO = 'focopro_lab_jogo_treino';   // v297: recorde do treino de mira
const VIDAS = 3;
const MIN_POR_INVESTIGACAO = 2;
const HORA_INICIO = 7 * 60 + 40;
const DIAS_REVANCHE = 3;
const lerProg = () => lerLocal(CHAVE_JOGO, {}) || {};

// Ícones de traço dos aparelhos (24×24, mesmo estilo de js/icones.js)
const IC_APARELHO = {
    pc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    notebook: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
    servidor: '<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/><path d="M8 6.5h.01M8 17.5h.01"/>',
    impressora: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    switch: '<rect x="2" y="8" width="20" height="8" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01"/>',
    roteador: '<circle cx="12" cy="12" r="8"/><path d="M8 12h8M13 9l3 3-3 3M11 9 8 12l3 3"/>',
    nuvem: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z"/>'
};
const svgAparelho = (tipo) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC_APARELHO[tipo] || IC_APARELHO.pc}</svg>`;
const ESCUDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>';
const ESTRELA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>';

// Ajuda que vai sumindo ao longo da campanha (a fase pode mudar em extras-redes.js)
function ajudaDa(m) {
    const ex = EXTRAS[m.id];
    if (ex && ex.ajuda) return ex.ajuda;
    const n = Number(String(m.cap).replace(/\D/g, '')) || 1;
    return n <= 3 ? 'completa' : n <= 7 ? 'marcador' : 'sintoma';
}
const numeroDoChamado = (m) => 13 + MISSOES_BOLSO.findIndex((x) => x.id === m.id);
const relogio = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const ehPing = (cmd) => /^(ping|tracert)\s/i.test(cmd) && !/[a-z]/i.test((cmd.split(/\s+/)[1] || '').replace(/\./g, ''));

function carregarCss() {
    if (document.getElementById('css-jogo')) return;
    const l = document.createElement('link');
    l.id = 'css-jogo'; l.rel = 'stylesheet'; l.href = 'css/jogo.css';
    document.head.appendChild(l);
}

// ---------- estrelas e progresso ----------
export function estrelasDe({ erros, investigacoes, comandos }) {
    if (erros === 0 && investigacoes <= Math.max(3, comandos)) return 3;
    if (erros <= 1) return 2;
    return 1;
}
function liberada(m, prog) {
    const lista = MISSOES_BOLSO.filter((x) => x.cap === m.cap);
    const i = lista.findIndex((x) => x.id === m.id);
    return i === 0 || !!prog[m.id] || !!prog[lista[i - 1].id];
}
export function revanchesVencidas(agora = new Date()) {
    const hoje = diaLocal(agora); const prog = lerProg();
    return MISSOES_BOLSO.filter((m) => prog[m.id] && prog[m.id].revancheEm && prog[m.id].revancheEm <= hoje);
}

// ============================================================
export function abrirPlantao(idInicial = null) {
    if (document.querySelector('.pj')) return;
    carregarCss();
    const el = document.createElement('div');
    el.className = 'pj';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Plantão de TI');
    document.body.appendChild(el);
    document.body.classList.add('modo-bancada');

    // estado da fase
    let m = null, base = null, ex = {}, rede = null, est = null, donos = {}, tela = 'campanha';
    let sel = null, saida = null, vidas = VIDAS, investigacoes = 0, feitos = new Set(), errosDiag = 0, errosFix = 0;
    let tentouDiag = new Set(), tentouFix = new Set(), erroTela = null, parada = null, nota = null, animando = false;
    let questaoResp = null, fimFase = null, legenda = '', resolvido = false;
    // v297 (2.0): aba do painel, destinos do ping abertos, linha do tempo, aviso do conserto; treino de mira
    let aba = 'investigar', pingDe = null, eventos = [], avisoFim = '', tr = null, relogioTreino = null;
    const v2 = () => Boolean(ex && ex.v2);

    const pararTreino = () => { if (relogioTreino) { clearInterval(relogioTreino); relogioTreino = null; } };
    const fechar = () => { pararTreino(); el.remove(); document.body.classList.remove('modo-bancada'); document.removeEventListener('keydown', teclas); };
    const teclas = (ev) => { if (ev.key === 'Escape') { if (erroTela) { erroTela = null; desenhar(); } else if (tela === 'campanha') fechar(); else { pararTreino(); tela = 'campanha'; desenhar(); } } };
    document.addEventListener('keydown', teclas);

    function iniciar(mb) {
        m = mb; base = MISSOES.find((x) => x.id === mb.base); ex = EXTRAS[mb.id] || {};
        rede = base.inicio(); est = M.novoEstado();
        donos = {}; rede.aparelhos.forEach((a) => M.interfaces(a).forEach((p) => { if (p.ip && !donos[p.ip]) donos[p.ip] = a.nome; }));
        sel = m.teste[0]; saida = null; vidas = VIDAS; investigacoes = 0; feitos = new Set(); errosDiag = 0; errosFix = 0;
        tentouDiag = new Set(); tentouFix = new Set(); erroTela = null; parada = null; nota = null; questaoResp = null; fimFase = null; legenda = ''; resolvido = false;
        aba = 'investigar'; pingDe = null; eventos = []; avisoFim = '';
        tela = 'chamado'; desenhar();
    }

    // ---------- cabeçalho do plantão ----------
    function placar() {
        const v = Array.from({ length: VIDAS }, (_, i) => `<span class="pj-vida${i < vidas ? '' : ' perdida'}">${ESCUDO}</span>`).join('');
        return `<header class="pj-topo">
            <button type="button" class="pj-icone-btn" data-acao="campanha" aria-label="Voltar aos chamados">${icone('fechar')}</button>
            <div class="pj-vidas" aria-label="${vidas} de ${VIDAS} vidas">${v}</div>
            <div class="pj-relogio"><span>${icone('busca')}${investigacoes}</span><span>${icone('relogio')}${relogio(HORA_INICIO + investigacoes * MIN_POR_INVESTIGACAO)}</span></div>
        </header>`;
    }
    const faixa = (txt) => `<p class="pj-faixa">${esc(txt)} · #${String(numeroDoChamado(m)).padStart(3, '0')}</p>`;

    // ---------- campanha ----------
    function telaCampanha() {
        const prog = lerProg();
        const feitas = MISSOES_BOLSO.filter((x) => prog[x.id]).length;
        const estrelas = MISSOES_BOLSO.reduce((t, x) => t + ((prog[x.id] && prog[x.id].estrelas) || 0), 0);
        const rev = revanchesVencidas();
        return `<header class="pj-topo"><div class="pj-marca"><p class="pj-faixa">Plantão de TI</p><p class="pj-sub">${feitas} de ${MISSOES_BOLSO.length} chamados · ${estrelas} estrelas</p></div>
            <button type="button" class="pj-icone-btn" data-acao="fechar" aria-label="Fechar">${icone('fechar')}</button></header>
        <div class="pj-corpo">
            ${htmlEntradaTreino()}
            ${rev.length ? `<section class="pj-revanche"><p class="pj-rot">${icone('repetir')}Revanche de hoje</p>${rev.map((x) => `<button type="button" class="pj-item rev" data-missao="${x.id}"><span class="pj-item-num">#${String(numeroDoChamado(x)).padStart(3, '0')}</span><span class="pj-item-txt">${esc(x.titulo)}</span></button>`).join('')}</section>` : ''}
            ${CAPITULOS.map((cap) => {
                const lista = MISSOES_BOLSO.filter((x) => x.cap === cap.id);
                if (!lista.length) return '';
                const nFeitas = lista.filter((x) => prog[x.id]).length;
                return `<section class="pj-cap"><div class="pj-cap-topo"><h3>${esc(cap.titulo)}</h3><span>${nFeitas}/${lista.length}</span></div><p class="pj-cap-sub">${esc(cap.sub)}</p>
                <div class="pj-trilha">${lista.map((x) => {
                    const p = prog[x.id]; const livre = liberada(x, prog);
                    const est3 = p ? Array.from({ length: 3 }, (_, i) => `<span class="pj-est${i < p.estrelas ? ' on' : ''}">${ESTRELA}</span>`).join('') : '';
                    return `<button type="button" class="pj-item${p ? ' feita' : ''}" data-missao="${x.id}" ${livre ? '' : 'disabled'}>
                        <span class="pj-item-num">${livre ? `#${String(numeroDoChamado(x)).padStart(3, '0')}` : icone('cadeado')}</span>
                        <span class="pj-item-txt">${esc(x.titulo)}${p ? `<span class="pj-estrelas">${est3}</span>` : ''}</span></button>`;
                }).join('')}</div></section>`;
            }).join('')}
        </div>`;
    }

    // ---------- 1. o chamado chega ----------
    function telaChamado() {
        const pessoa = ex.pessoa || { nome: 'Usuário', setor: 'Chamado', texto: m.chamado };
        const alta = (ex.prioridade || 'normal') === 'alta';
        return `${placar()}<div class="pj-corpo pj-centro">
            <p class="pj-novo${alta ? ' alta' : ''}"><span class="pj-ponto"></span>Novo chamado${alta ? ' · prioridade alta' : ''}</p>
            <article class="pj-cartao pj-entra">
                ${faixa(CAPITULOS.find((c) => c.id === m.cap).titulo.split(' · ')[0])}
                <h1 class="pj-titulo">${esc(m.titulo)}</h1>
                <div class="pj-msg"><span class="pj-avatar">${esc(pessoa.nome[0])}</span><div><p class="pj-quem">${esc(pessoa.nome)} · ${esc(pessoa.setor)}</p><p class="pj-balao">${esc(pessoa.texto)}</p></div></div>
            </article>
            <div class="pj-regras pj-entra-2">
                <div><span class="pj-r-ic vida">${ESCUDO}</span><b>${VIDAS} vidas</b><small>${v2() ? 'Conserto que não resolve custa uma e explica por quê' : 'Causa ou conserto errado custa uma'}</small></div>
                <div><span class="pj-r-ic">${icone('busca')}</span><b>${MIN_POR_INVESTIGACAO} min</b><small>${v2() ? 'Cada ferramenta usada gasta do plantão' : 'Cada investigação gasta do plantão'}</small></div>
                <div><span class="pj-r-ic est">${ESTRELA}</span><b>Meta</b><small>3 estrelas: sem erro e sem investigar demais</small></div>
            </div>
        </div>
        <footer class="pj-rodape"><button type="button" class="pj-principal" data-acao="investigar">Aceitar chamado</button></footer>`;
    }

    // ---------- mapa da rede ----------
    function caixa() {
        const xs = rede.aparelhos.map((a) => a.x), ys = rede.aparelhos.map((a) => a.y);
        const minX = Math.min(...xs) - 60, maxX = Math.max(...xs) + 60, minY = Math.min(...ys) - 44, maxY = Math.max(...ys) + 60;
        return { minX, minY, w: maxX - minX, h: maxY - minY };
    }
    function mapa() {
        const cx = caixa();
        const cabos = rede.cabos.map((c) => {
            const A = M.aparelho(rede, c.a.id), B = M.aparelho(rede, c.b.id); if (!A || !B) return '';
            const ok = M.estadoPorta(rede, A, M.porta(A, c.a.porta)) === 'up' && M.estadoPorta(rede, B, M.porta(B, c.b.porta)) === 'up';
            return `<line class="pj-cabo${ok ? '' : ' parado'}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
        }).join('');
        const temCmd = new Set(m.comandos.map(([n]) => n));
        const nos = rede.aparelhos.map((a) => {
            const ip = (M.interfaces(a).find((p) => p.ip) || {}).ip || '';
            const cls = [a.nome === sel ? 'sel' : '', temCmd.has(a.nome) ? 'tem' : '', parada && parada.nome === a.nome ? 'parou' : ''].join(' ');
            return `<g class="pj-no ${cls}" style="--i:${rede.aparelhos.indexOf(a)}" data-no="${esc(a.nome)}" transform="translate(${a.x},${a.y})" tabindex="0" role="button" aria-label="${esc(a.nome)}${ip ? ' ' + esc(ip) : ''}">
                <rect x="-22" y="-22" width="44" height="44" rx="12"/><g class="pj-no-ic" transform="translate(-11,-11) scale(.92)">${IC_APARELHO[a.tipo] || IC_APARELHO.pc}</g>
                <text class="pj-no-nome" y="38">${esc(a.nome)}</text>${ip && a.tipo !== 'switch' ? `<text class="pj-no-ip" y="52">${esc(ip)}</text>` : ''}</g>`;
        }).join('');
        return `<div class="pj-mapa-caixa${resolvido ? ' resolvido' : ''}"><svg class="pj-mapa" viewBox="${cx.minX} ${cx.minY} ${cx.w} ${cx.h}" preserveAspectRatio="xMidYMid meet">
            <g class="pj-cabos">${cabos}</g><g class="pj-pacotes"></g><g class="pj-nos">${nos}</g></svg>
            <p class="pj-legenda" aria-live="polite">${esc(legenda)}</p>
            ${parada && ajudaDa(m) !== 'sintoma' ? `<button type="button" class="pj-marco" data-acao="marco" style="left:${Math.min(84, Math.max(16, ((parada.x - cx.minX) / cx.w) * 100))}%;top:${((parada.y - 40 - cx.minY) / cx.h) * 100}%">${icone('alerta')}Parou aqui</button>` : ''}
            ${resolvido ? `<p class="pj-resolvido-faixa">${icone('certo')}Teste passou: chamado resolvido</p>` : ''}
        </div>`;
    }

    // ---------- 2. investigar ----------
    function telaInvestigar() {
        if (v2()) return telaInvestigarV2();
        const a = rede.aparelhos.find((x) => x.nome === sel);
        const cmds = m.comandos.filter(([n]) => n === sel);
        const testes = m.comandos.filter(([n, c]) => n === m.teste[0] && ehPing(c));
        return `${placar()}<div class="pj-corpo">
            ${faixa('Investigar')}
            <p class="pj-chamado-curto">${esc(m.chamado)}</p>
            ${testes.length ? `<div class="pj-testes">${testes.map(([n, c]) => `<button type="button" class="pj-teste" data-cmd="${esc(c)}" data-de="${esc(n)}" ${animando ? 'disabled' : ''}>${icone('play')}${esc(descreverCmd(donos, n, c))}</button>`).join('')}</div>` : ''}
            ${mapa()}
            ${nota ? `<p class="pj-nota pj-revela">${esc(nota)}</p>` : ''}
            <section class="pj-painel">
                <p class="pj-rot">${a ? `<span class="pj-rot-ic">${svgAparelho(a.tipo)}</span>Verificar no <b>${esc(a.nome)}</b> · ${MIN_POR_INVESTIGACAO} min cada` : 'Toque num aparelho do mapa'}</p>
                ${cmds.length ? cmds.map(([n, c]) => { const k = `${n}|${c}`; return `<button type="button" class="pj-acao${feitos.has(k) ? ' feita' : ''}" data-cmd="${esc(c)}" data-de="${esc(n)}" ${animando ? 'disabled' : ''}><span>${esc(descreverCmd(donos, n, c))}</span><code>${esc(c)}</code></button>`; }).join('') : a ? '<p class="pj-vazio">Nada para verificar aqui neste chamado.</p>' : ''}
                ${saida ? `<pre class="pj-term pj-revela">${saida.map((l) => `<span class="${l.t}">${esc(l.texto)}</span>`).join('\n')}</pre>` : ''}
            </section>
        </div>
        <footer class="pj-rodape"><button type="button" class="pj-principal" data-acao="diagnosticar" ${investigacoes ? '' : 'disabled'}>Já sei o que é</button></footer>`;
    }

    // ---------- 2. investigar e consertar (2.0, v297) ----------
    // O painel do aparelho tem duas abas: Investigar (ferramentas, cada uma gasta tempo) e Consertar (ações
    // livres: o app aplica e roda o teste do chamado; se não resolver, explica e desfaz).
    function painelFerramentas(a) {
        const chaves = ferramentasDo(a);
        if (!chaves.length) return '<p class="pj-vazio">Nada para verificar neste aparelho.</p>';
        return chaves.map((k) => {
            const f = FERRAMENTAS[k];
            if (k === 'ping') {
                const aberto = pingDe === a.nome;
                const alvos = aberto ? destinosDoPing(donos, a.nome) : [];
                return `<div class="pj-ferr${aberto ? ' aberta' : ''}"><button type="button" class="pj-acao" data-pingde="${esc(a.nome)}" aria-expanded="${aberto}" ${animando ? 'disabled' : ''}><span>${esc(f.rotulo)}</span><code>ping</code><small>${esc(f.serve)}</small></button>
                    ${aberto ? `<div class="pj-alvos" role="group" aria-label="Destino do ping">${alvos.map((x) => { const c = `ping ${x.ip}`; return `<button type="button" class="pj-alvo${feitos.has(`${a.nome}|${c}`) ? ' feita' : ''}" data-cmd="${esc(c)}" data-de="${esc(a.nome)}" ${animando ? 'disabled' : ''}>${esc(x.nome)}<small>${esc(x.ip)}</small></button>`; }).join('')}</div>` : ''}</div>`;
            }
            return `<button type="button" class="pj-acao${feitos.has(`${a.nome}|${k}`) ? ' feita' : ''}" data-cmd="${esc(k)}" data-de="${esc(a.nome)}" ${animando ? 'disabled' : ''}><span>${esc(f.rotulo)}</span><code>${esc(k)}</code><small>${esc(f.serve)}</small></button>`;
        }).join('');
    }
    function painelConserto(a) {
        const d = acoesDo(rede, a);
        const linha = (tipo, campo) => `<div class="pj-agir"><div class="pj-agir-topo"><b>${esc(ACOES[tipo].rotulo)}</b><small>${esc(ACOES[tipo].serve)}</small></div>
            <div class="pj-agir-campos">${campo}<button type="button" class="pj-agir-btn" data-agir="${tipo}" ${animando ? 'disabled' : ''}>Aplicar e testar</button></div></div>`;
        if (d.tipo === 'host') {
            return linha('ip', `<input class="pj-campo" id="pj-v-ip" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Novo IP do ${esc(a.nome)}" value="${esc(d.ip)}">`)
                + linha('mascara', `<select class="pj-campo" id="pj-v-mascara" aria-label="Nova máscara do ${esc(a.nome)}">${PREFIXOS.map((p) => `<option value="${p}"${p === d.prefixo ? ' selected' : ''}>/${p} · ${mascaraDe(p)}</option>`).join('')}</select>`)
                + linha('gateway', `<input class="pj-campo" id="pj-v-gateway" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Novo gateway do ${esc(a.nome)}" placeholder="vazio" value="${esc(d.gateway)}">`);
        }
        if (d.tipo === 'portas') {
            return `<p class="pj-sub2">${esc(ACOES.ligar.serve)} ${esc(ACOES.desligar.quando)}</p>` + d.portas.map((p) => `<div class="pj-porta"><span><b>${esc(p.nome)}</b><small>${esc(p.liga)} · ${p.estado === 'up' ? 'connected' : p.estado === 'admin' ? 'disabled' : 'notconnect'}</small></span>
                <button type="button" class="pj-agir-btn${p.ligada ? ' sec' : ''}" data-agir="${p.ligada ? 'desligar' : 'ligar'}" data-porta="${esc(p.nome)}" ${animando ? 'disabled' : ''}>${p.ligada ? 'Desligar (shutdown)' : 'Ligar (no shutdown)'}</button></div>`).join('');
        }
        return '<p class="pj-vazio">Nada para mudar neste aparelho.</p>';
    }
    function telaInvestigarV2() {
        const a = rede.aparelhos.find((x) => x.nome === sel);
        return `${placar()}<div class="pj-corpo">
            ${faixa('Investigar e consertar')}
            <p class="pj-chamado-curto">${esc((ex.pessoa && ex.pessoa.texto) || m.chamado)}</p>
            ${mapa()}
            ${nota ? `<p class="pj-nota pj-revela">${esc(nota)}</p>` : ''}
            <section class="pj-painel">
                <p class="pj-rot">${a ? `<span class="pj-rot-ic">${svgAparelho(a.tipo)}</span>No <b>${esc(a.nome)}</b>` : 'Toque num aparelho do mapa'}</p>
                ${a ? `<div class="pj-abas" role="tablist"><button type="button" role="tab" class="pj-aba${aba === 'investigar' ? ' on' : ''}" data-aba="investigar" aria-selected="${aba === 'investigar'}">${icone('busca')}Investigar · ${MIN_POR_INVESTIGACAO} min</button><button type="button" role="tab" class="pj-aba${aba === 'consertar' ? ' on' : ''}" data-aba="consertar" aria-selected="${aba === 'consertar'}">${icone('lapis')}Consertar</button></div>
                <div role="tabpanel">${aba === 'investigar' ? painelFerramentas(a) : painelConserto(a)}</div>` : ''}
                ${saida && aba === 'investigar' ? `<pre class="pj-term pj-revela">${saida.map((l) => `<span class="${l.t}">${esc(l.texto)}</span>`).join('\n')}</pre>` : ''}
            </section>
            <p class="pj-sub2">Investigue até achar a diferença entre quem funciona e quem não funciona. Achou? Toque no aparelho com defeito e use <b>Consertar</b>.</p>
        </div>`;
    }
    async function aplicarV2(acao) {
        const antes = M.serializar(rede);
        const r = aplicarAcao(rede, acao);
        if (r.erro) { nota = r.erro; desenhar(); return; }
        if (r.igual) { nota = 'Nada mudou: já estava assim. Isso não custa vida.'; desenhar(); return; }
        M.limparTabelas(est);
        const dup = ipDuplicado(rede);
        const minuto = investigacoes * MIN_POR_INVESTIGACAO;
        const [de, cmd] = m.teste;
        const selAntes = sel; nota = null;
        const anim = await rodar(de, cmd, false);
        if (!dup && m.resolvido(rede)) {
            avisoFim = avisoDepois(rede, acao, ex.v2);
            eventos.push({ min: minuto, tipo: 'acao', texto: descreverAcao(acao), util: true, nota: '' });
            resolvido = true; parada = null; desenhar();
            await new Promise((ok) => setTimeout(ok, 2200)); concluir(false); desenhar(); return;
        }
        errosFix++; perderVida();
        const exp = explicarErro(acao, ex.v2, dup);
        eventos.push({ min: minuto, tipo: 'acao', texto: exp.escolha, util: false, nota: exp.porque });
        const teste = saida;
        const volta = M.carregar(antes); rede.aparelhos = volta.aparelhos; rede.cabos = volta.cabos; M.limparTabelas(est);
        parada = anim ? ondeParou(anim, rede.aparelhos.find((x) => x.nome === de)) : null;
        sel = selAntes; saida = null;
        erroTela = { ...exp, pista: null, teste };
        desenhar();
    }
    function htmlReplay() {
        const ev = classificarReplay(eventos, m.comandos);
        const curto = (ex.v2.curto || []).map(([n, c]) => descreverCmd(donos, n, c));
        const d = m.diagnostico;
        return `<div class="pj-causa"><p class="pj-rot">${icone('alvo')}Era isto</p><p><b>${esc(d.opcoes[d.certa])}.</b> ${esc(d.porque)}</p></div>
            ${avisoFim ? `<p class="pj-aviso">${icone('alerta')}${esc(avisoFim)}</p>` : ''}
            <details class="pj-replay" open><summary>Replay do chamado (${ev.length} ${ev.length === 1 ? 'passo' : 'passos'})</summary>
                <ol class="pj-linha-tempo">${ev.map((e) => `<li class="${e.util ? 'util' : 'perdeu'}"><span class="pj-lt-min">${relogio(HORA_INICIO + e.min)}</span><span class="pj-lt-txt"><b>${e.tipo === 'acao' ? (e.util ? 'Consertou: ' : 'Tentou: ') : ''}${esc(e.texto)}</b>${e.nota ? `<small>${esc(e.nota)}</small>` : ''}</span></li>`).join('')}</ol>
                <p class="pj-rot">Caminho mais curto (${curto.length} passos)</p>
                <ol class="pj-curto">${curto.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
            </details>`;
    }

    // ---------- treino de mira: sub-rede em 60 s (v297) ----------
    function lerTreino() { return lerLocal(CHAVE_TREINO, {}) || {}; }
    function htmlEntradaTreino() {
        const t = lerTreino();
        return `<button type="button" class="pj-treino-entrada" data-acao="treino"><span class="pj-tr-ic">${icone('alvo')}</span><span><b>Treino de mira · ${DURACAO} s</b><small>Sub-rede de cabeça: mesma rede?, rede, broadcast, hosts${t.recorde ? ` · recorde ${t.recorde}` : ''}</small></span></button>`;
    }
    function iniciarTreino() {
        pararTreino();
        tr = { fim: Date.now() + DURACAO * 1000, q: gerarPergunta(), acertos: 0, total: 0, erros: [], resp: null, acabou: false };
        tela = 'treino'; desenhar();
        relogioTreino = setInterval(() => {
            const resta = Math.max(0, Math.ceil((tr.fim - Date.now()) / 1000));
            const elT = el.querySelector('.pj-tr-tempo'); if (elT) elT.textContent = `${resta} s`;
            if (resta <= 0) terminarTreino();
        }, 250);
    }
    function terminarTreino() {
        pararTreino(); if (!tr || tr.acabou) return;
        tr.acabou = true;
        const t = lerTreino(); tr.recordeAntes = t.recorde || 0;
        gravarLocal(CHAVE_TREINO, { recorde: Math.max(t.recorde || 0, tr.acertos), vezes: (t.vezes || 0) + 1, ultima: tr.acertos, em: diaLocal() });
        desenhar();
    }
    function telaTreino() {
        if (tr.acabou) {
            const novo = tr.acertos > tr.recordeAntes;
            return `<header class="pj-topo"><button type="button" class="pj-icone-btn" data-acao="campanha" aria-label="Voltar aos chamados">${icone('fechar')}</button><p class="pj-faixa">Treino de mira</p><span></span></header>
            <div class="pj-corpo"><section class="pj-cartao pj-sobe"><p class="pj-res-tit">${tr.acertos} ${tr.acertos === 1 ? 'acerto' : 'acertos'} em ${DURACAO} s</p>
                <p class="pj-sub2">${tr.total} respondidas · ${tr.total - tr.acertos} erradas · ${novo ? 'novo recorde!' : `recorde: ${tr.recordeAntes}`}</p>
                ${tr.erros.length ? `<p class="pj-rot">Para rever</p><ul class="pj-tr-erros">${tr.erros.map((e) => `<li><b>${esc(e.texto)}</b><small>Resposta: ${esc(e.certa)}. ${esc(e.porque)}</small></li>`).join('')}</ul>` : '<p class="pj-sub2">Sem erros. Mira afiada.</p>'}
            </section></div>
            <footer class="pj-rodape"><button type="button" class="pj-sec" data-acao="campanha">Chamados</button><button type="button" class="pj-principal" data-acao="treino">De novo</button></footer>`;
        }
        const q = tr.q; const viu = tr.resp !== null;
        return `<header class="pj-topo"><button type="button" class="pj-icone-btn" data-acao="campanha" aria-label="Sair do treino">${icone('fechar')}</button>
            <p class="pj-tr-placar"><b>${tr.acertos}</b> ${tr.acertos === 1 ? 'acerto' : 'acertos'}</p><p class="pj-tr-tempo" aria-live="off">${Math.max(0, Math.ceil((tr.fim - Date.now()) / 1000))} s</p></header>
        <div class="pj-corpo pj-centro"><section class="pj-cartao"><p class="pj-faixa">Treino de mira</p>
            <p class="pj-tr-q">${esc(q.texto)}</p>
            <div class="pj-q-ops${q.opcoes.length === 2 ? ' ce' : ''}">${q.opcoes.map((o, i) => `<button type="button" class="pj-q${q.opcoes.length > 2 ? ' larga' : ''}${viu ? (i === q.certa ? ' certa' : i === tr.resp ? ' errada' : '') : ''}" data-tr="${i}" ${viu ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
            ${viu && tr.resp !== q.certa ? `<p class="pj-q-exp pj-revela"><b class="ruim">Errou.</b> ${esc(q.porque)}</p>` : viu ? '<p class="pj-q-exp pj-revela"><b class="ok">Certo.</b></p>' : ''}
        </section></div>`;
    }
    function responderTreino(i) {
        if (!tr || tr.acabou || tr.resp !== null) return;
        const q = tr.q; tr.resp = i; tr.total++;
        if (i === q.certa) tr.acertos++; else tr.erros.push({ texto: q.texto, certa: q.opcoes[q.certa], porque: q.porque });
        desenhar();
        // acerto passa rápido; erro fica um pouco mais, para dar tempo de ler o porquê
        setTimeout(() => { if (!tr || tr.acabou || tela !== 'treino') return; tr.q = gerarPergunta(); tr.resp = null; desenhar(); }, i === q.certa ? 450 : 2200);
    }

    // ---------- 3. diagnosticar ----------
    function telaDiagnosticar() {
        const d = m.diagnostico; const ordem = ordemFixa(d.opcoes.length, m.id + 'd');
        const acertou = tentouDiag.has(d.certa);
        return `${placar()}<div class="pj-corpo">
            ${faixa('Diagnosticar')}
            <h1 class="pj-titulo">${esc(d.pergunta)}</h1>
            <p class="pj-sub2">Escolha errada custa uma vida e mostra por que não é.</p>
            <div class="pj-hips">${ordem.map((i, k) => {
                const fora = tentouDiag.has(i) && i !== d.certa;
                return `<button type="button" class="pj-hip${fora ? ' fora' : ''}${acertou && i === d.certa ? ' certa' : ''}" data-diag="${i}" ${fora || acertou ? 'disabled' : ''}><span class="pj-hip-n">${k + 1}</span><span>${esc(d.opcoes[i])}</span></button>`;
            }).join('')}</div>
            ${acertou ? `<div class="pj-certo pj-sobe"><p class="pj-certo-tit">${icone('certo')}Diagnóstico certo</p><p>${esc(d.porque)}</p></div>` : ''}
        </div>
        <footer class="pj-rodape">${acertou ? '<button type="button" class="pj-principal ok" data-acao="consertar">Consertar</button>' : '<button type="button" class="pj-sec" data-acao="investigar">Investigar mais (gasta tempo, não vida)</button>'}</footer>`;
    }

    // ---------- 4. consertar ----------
    function telaConsertar() {
        const ordem = ordemFixa(m.consertos.length, m.id + 'c');
        return `${placar()}<div class="pj-corpo">
            ${faixa('Consertar')}
            <h1 class="pj-titulo">Qual conserto você aplica?</h1>
            <p class="pj-sub2">O app aplica e roda o teste: ${esc(descreverCmd(donos, m.teste[0], m.teste[1]))}.</p>
            ${mapa()}
            <div class="pj-hips">${ordem.map((i) => `<button type="button" class="pj-hip${tentouFix.has(i) ? ' fora' : ''}" data-fix="${i}" ${tentouFix.has(i) || animando ? 'disabled' : ''}><span class="pj-hip-n">${icone('lapis')}</span><span>${esc(m.consertos[i].texto)}</span></button>`).join('')}</div>
        </div>`;
    }

    // ---------- tela cheia de erro ----------
    function telaErro() {
        const e = erroTela;
        return `<div class="pj-erro pj-sobe" role="alertdialog" aria-labelledby="pj-erro-tit">
            <div class="pj-erro-topo"><span class="pj-erro-x pj-treme">${icone('fechar')}</span><span class="pj-erro-vida">−1 vida · ${vidas > 0 ? `restam ${vidas}` : 'acabaram as vidas'}</span></div>
            <p class="pj-erro-escolha">Você escolheu: ${esc(e.escolha)}</p>
            <h2 id="pj-erro-tit" class="pj-erro-tit">${esc(e.titulo)}</h2>
            <p class="pj-erro-txt">${esc(e.porque)}</p>
            ${e.serve ? `<div class="pj-erro-pista"><p class="pj-rot">Para que serve essa ação</p><p class="pj-erro-uso">${esc(e.serve)}</p><p class="pj-rot">Quando usar</p><p class="pj-erro-uso">${esc(e.quando)}</p></div>` : ''}
            ${e.pista ? `<div class="pj-erro-pista"><p class="pj-rot">A pista que mostrava isso</p><code>${esc(e.pista)}</code></div>` : ''}
            ${e.teste ? `<pre class="pj-term">${e.teste.map((l) => `<span class="${l.t}">${esc(l.texto)}</span>`).join('\n')}</pre>` : ''}
            <div class="pj-erro-fim"><button type="button" class="pj-principal claro" data-acao="fecharErro">${vidas > 0 ? 'Entendi, pensar de novo' : 'Ver a solução'}</button></div>
        </div>`;
    }

    // ---------- 5. questão da prova + resultado ----------
    function questao() {
        if (ex.questao) return { ...ex.questao };
        const p = base.pergunta;
        return p ? { estilo: 'multipla', texto: p.texto, opcoes: p.opcoes, certa: p.certa, explicacao: p.explicacao } : null;
    }
    function telaFechamento() {
        const q = questao(); const f = fimFase;
        const opcoesQ = !q ? '' : q.estilo === 'ce'
            ? [['C', 'Certo'], ['E', 'Errado']].map(([k, t]) => `<button type="button" class="pj-q${questaoResp ? ((k === 'C') === q.certo ? ' certa' : questaoResp === k ? ' errada' : '') : ''}" data-q="${k}" ${questaoResp ? 'disabled' : ''}>${t}</button>`).join('')
            : q.opcoes.map((t, i) => `<button type="button" class="pj-q larga${questaoResp != null ? (i === q.certa ? ' certa' : String(i) === questaoResp ? ' errada' : '') : ''}" data-q="${i}" ${questaoResp != null ? 'disabled' : ''}>${esc(t)}</button>`).join('');
        const acertouQ = q && questaoResp != null && (q.estilo === 'ce' ? (questaoResp === 'C') === q.certo : Number(questaoResp) === q.certa);
        const est3 = Array.from({ length: 3 }, (_, i) => `<span class="pj-est grande${i < f.estrelas ? ' on' : ''}" style="animation-delay:${0.1 + i * 0.25}s">${ESTRELA}</span>`).join('');
        const lista = MISSOES_BOLSO.filter((x) => x.cap === m.cap); const prox = lista[lista.findIndex((x) => x.id === m.id) + 1];
        return `${placar()}<div class="pj-corpo">
            ${q ? `<section class="pj-cartao"><p class="pj-rot">Antes de fechar · questão da prova${q.estilo === 'ce' ? ' · certo ou errado' : ''}</p>
                <p class="pj-q-txt">${esc(q.texto)}</p><div class="pj-q-ops${q.estilo === 'ce' ? ' ce' : ''}">${opcoesQ}</div>
                ${questaoResp != null ? `<p class="pj-q-exp pj-revela"><b class="${acertouQ ? 'ok' : 'ruim'}">${acertouQ ? 'Acertou.' : 'Errou.'}</b> ${q.estilo === 'ce' ? `Gabarito: ${q.certo ? 'certo' : 'errado'}. ` : ''}${esc(q.explicacao)}</p>` : ''}
            </section>` : ''}
            ${!q || questaoResp != null ? `<section class="pj-cartao pj-sobe">
                <div class="pj-res-topo"><p class="pj-res-tit">${f.escalado ? 'Chamado escalado' : `Chamado #${String(numeroDoChamado(m)).padStart(3, '0')} resolvido`}</p><div class="pj-estrelas">${est3}</div></div>
                <div class="pj-res-nums"><div><b>${investigacoes * MIN_POR_INVESTIGACAO} min</b><small>de plantão</small></div><div><b>${investigacoes}</b><small>investigações</small></div><div><b class="${errosDiag + errosFix ? 'ruim' : ''}">${errosDiag + errosFix}</b><small>erros</small></div></div>
                ${v2() ? htmlReplay() : ''}
                <p class="pj-licao"><b>Para levar:</b> ${esc(m.licao)}</p>
                ${ex.depois ? `<p class="pj-depois">${icone('relogio')}<span><b>Depois:</b> ${esc(ex.depois)}</span></p>` : ''}
                ${f.estrelas < 3 ? `<p class="pj-rev-aviso">${icone('repetir')}Revanche em ${DIAS_REVANCHE} dias: este chamado volta para valer as 3 estrelas.</p>` : ''}
            </section>` : ''}
        </div>
        <footer class="pj-rodape"><button type="button" class="pj-sec" data-acao="campanha">Chamados</button>${!q || questaoResp != null ? (prox ? `<button type="button" class="pj-principal" data-missao="${prox.id}">Próximo chamado</button>` : '<button type="button" class="pj-principal" data-acao="campanha">Fechar capítulo</button>') : ''}</footer>`;
    }

    function desenhar() {
        const html = tela === 'campanha' ? telaCampanha() : tela === 'treino' ? telaTreino() : tela === 'chamado' ? telaChamado() : tela === 'investigar' ? telaInvestigar()
            : tela === 'diagnosticar' ? telaDiagnosticar() : tela === 'consertar' ? telaConsertar() : telaFechamento();
        el.innerHTML = html + (erroTela ? telaErro() : '');
        el.dataset.tela = tela;
    }

    // ---------- animação: os quadros andando pelos cabos ----------
    const corDo = (q) => (q.tipo === 'ARP' ? 'arp' : q.tipo === 'ICMP' ? (q.echo === 'resposta' ? 'volta' : 'ida') : 'outro');
    function passosDe(eventos) {
        const passos = [];
        eventos.forEach((e) => {
            const ult = passos[passos.length - 1];
            if (ult && ult[0].de === e.de && ult[0].quadro.resumo === e.quadro.resumo) ult.push(e); else passos.push([e]);
        });
        return passos.slice(0, 40);
    }
    function animar(eventos) {
        const g = el.querySelector('.pj-pacotes');
        const leg = el.querySelector('.pj-legenda');
        const reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!g || reduzido || !eventos.length) return Promise.resolve();
        const pos = (id) => { const a = M.aparelho(rede, id); return a ? { x: a.x, y: a.y } : null; };
        const NS = 'http://www.w3.org/2000/svg';
        const DUR = 360;
        return passosDe(eventos).reduce((p, passo) => p.then(() => new Promise((ok) => {
            const q = passo[0].quadro;
            if (leg) leg.textContent = q.resumo || '';
            const bolas = passo.map((e) => {
                const A = pos(e.de), B = pos(e.para); if (!A || !B) return null;
                const c = document.createElementNS(NS, 'circle');
                c.setAttribute('r', '9'); c.setAttribute('class', `pj-pacote ${corDo(q)}`);
                c.setAttribute('cx', A.x); c.setAttribute('cy', A.y); g.appendChild(c);
                return { c, A, B };
            }).filter(Boolean);
            const t0 = performance.now();
            const passo1 = (t) => {
                const k = Math.min(1, (t - t0) / DUR); const s = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
                bolas.forEach(({ c, A, B }) => { c.setAttribute('cx', A.x + (B.x - A.x) * s); c.setAttribute('cy', A.y + (B.y - A.y) * s); });
                if (k < 1) requestAnimationFrame(passo1); else { bolas.forEach(({ c }) => c.remove()); ok(); }
            };
            requestAnimationFrame(passo1);
        })), Promise.resolve());
    }

    // Onde o pacote parou: o aparelho citado no "Por quê" do ping (ex.: "Fin1: o gateway não respondeu ao ARP")
    function ondeParou(res, origem) {
        if (res.ok === 1) return null;
        const txt = String(res.explicacao || '').replace(/^O pedido chegou, mas a resposta não voltou: /, '');
        const nome = txt.split(':')[0];
        const a = rede.aparelhos.find((x) => x.nome === nome) || origem;
        return { nome: a.nome, x: a.x, y: a.y, explicacao: res.explicacao };
    }

    async function rodar(de, cmd, contar = true) {
        const a = rede.aparelhos.find((x) => x.nome === de); if (!a) return;
        const k = `${de}|${cmd}`;
        if (contar && !feitos.has(k)) {
            investigacoes++; feitos.add(k);
            eventos.push({ min: (investigacoes - 1) * MIN_POR_INVESTIGACAO, tipo: 'ferramenta', de, cmd, texto: descreverCmd(donos, de, cmd) });
        }
        sel = de;
        if (ehPing(cmd)) {
            const alvo = cmd.split(/\s+/)[1];
            const anim = M.ping(rede, M.novoEstado(), a.id, alvo, 1);
            parada = null; nota = null; legenda = descreverCmd(donos, de, cmd);
            saida = null; animando = true; desenhar();
            await animar((anim.tentativas[0] || { eventos: [] }).eventos);
            animando = false;
            saida = [{ t: 'cmd', texto: `${a.nome}> ${cmd}` }, ...executar(rede, est, a, cmd)];
            parada = ondeParou(anim, a);
            legenda = anim.ok === 1 ? 'Ida e volta: o pacote chegou e a resposta voltou.' : 'O pacote não completou o caminho.';
            desenhar();
            return anim;
        }
        saida = [{ t: 'cmd', texto: `${a.nome}> ${cmd}` }, ...executar(rede, est, a, cmd)];
        desenhar();
        return null;
    }

    function perderVida() { vidas = Math.max(0, vidas - 1); }

    function concluir(escalado = false) {
        const erros = errosDiag + errosFix;
        const estrelas = escalado ? 0 : v2() ? estrelasV2({ erros, investigacoes, curto: (ex.v2.curto || []).length }) : estrelasDe({ erros, investigacoes, comandos: m.comandos.length });
        const prog = lerProg(); const antes = prog[m.id] || {};
        const hoje = diaLocal();
        prog[m.id] = {
            feita: !escalado || !!antes.feita, em: new Date().toISOString(),
            estrelas: Math.max(estrelas, antes.estrelas || 0), ultima: estrelas, erros, investigacoes, vezes: (antes.vezes || 0) + 1,
            revancheEm: estrelas < 3 ? somarDias(hoje, escalado ? 1 : DIAS_REVANCHE) : null
        };
        gravarLocal(CHAVE_JOGO, prog);
        if (!escalado) registrarMissaoFeita(CHAVE_JOGO, m.id);
        fimFase = { estrelas, escalado };
        tela = 'fechamento';
    }

    async function aplicarConserto(i) {
        const c = m.consertos[i];
        const antes = M.serializar(rede);
        c.faz(rede); M.limparTabelas(est);
        const [de, cmd] = m.teste;
        const anim = await rodar(de, cmd, false);
        if (m.resolvido(rede)) { resolvido = true; parada = null; desenhar(); await new Promise((ok) => setTimeout(ok, 2200)); concluir(false); desenhar(); return; }
        errosFix++; tentouFix.add(i); perderVida();
        const teste = saida;
        const volta = M.carregar(antes); rede.aparelhos = volta.aparelhos; rede.cabos = volta.cabos; M.limparTabelas(est);
        parada = anim ? ondeParou(anim, rede.aparelhos.find((x) => x.nome === de)) : null;
        erroTela = { escolha: c.texto, titulo: 'Não resolveu', porque: c.porque || 'O teste continuou falhando. A rede voltou ao estado anterior.', pista: null, teste };
        desenhar();
    }

    el.addEventListener('click', async (ev) => {
        const t = ev.target.closest('[data-acao],[data-missao],[data-no],[data-cmd],[data-diag],[data-fix],[data-q],[data-aba],[data-pingde],[data-agir],[data-tr]');
        if (!t || t.disabled || (animando && !t.dataset.acao)) return;
        const ac = t.dataset.acao;
        if (ac === 'fechar') { fechar(); return; }
        if (ac === 'campanha') { pararTreino(); tela = 'campanha'; erroTela = null; desenhar(); return; }
        if (ac === 'treino') { iniciarTreino(); return; }
        if (t.dataset.tr != null) { responderTreino(Number(t.dataset.tr)); return; }
        if (t.dataset.aba) { aba = t.dataset.aba; nota = null; desenhar(); return; }
        if (t.dataset.pingde) { pingDe = pingDe === t.dataset.pingde ? null : t.dataset.pingde; desenhar(); return; }
        if (t.dataset.agir) {
            const tipo = t.dataset.agir; const campo = el.querySelector(`#pj-v-${tipo}`);
            await aplicarV2({ tipo, aparelho: sel, porta: t.dataset.porta, valor: campo ? campo.value : undefined });
            return;
        }
        if (ac === 'investigar') { tela = 'investigar'; desenhar(); return; }
        if (ac === 'diagnosticar') { tela = 'diagnosticar'; desenhar(); return; }
        if (ac === 'consertar') { tela = 'consertar'; parada = null; legenda = ''; desenhar(); return; }
        if (ac === 'marco' && parada) {
            sel = parada.nome;
            nota = ajudaDa(m) === 'completa' ? `${parada.explicacao} Investigue o ${parada.nome}.` : `O pacote parou no ${parada.nome}. Investigue a partir dele.`;
            desenhar(); return;
        }
        if (ac === 'fecharErro') {
            erroTela = null;
            if (vidas === 0) { concluir(true); }
            desenhar(); return;
        }
        if (t.dataset.missao) { iniciar(MISSOES_BOLSO.find((x) => x.id === t.dataset.missao)); return; }
        if (t.dataset.no) { if (sel !== t.dataset.no) { pingDe = null; nota = null; } sel = t.dataset.no; saida = null; desenhar(); return; }
        if (t.dataset.cmd) { await rodar(t.dataset.de, t.dataset.cmd); return; }
        if (t.dataset.diag) {
            const i = Number(t.dataset.diag); const d = m.diagnostico;
            tentouDiag.add(i);
            if (i !== d.certa) {
                errosDiag++; perderVida();
                erroTela = {
                    escolha: d.opcoes[i], titulo: 'Não é isso',
                    porque: (ex.naoE && ex.naoE[i]) || 'Essa causa não explica o que as pistas mostram. Compare quem funciona com quem não funciona, e siga o caminho do pacote.',
                    pista: (ex.pista && ex.pista[i]) || null
                };
            }
            desenhar(); return;
        }
        if (t.dataset.fix) { await aplicarConserto(Number(t.dataset.fix)); return; }
        if (t.dataset.q != null) { questaoResp = t.dataset.q; desenhar(); }
    });
    el.addEventListener('keydown', (ev) => {
        if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-no]')) { ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
        // v297: Enter no campo do conserto aplica
        if (ev.key === 'Enter' && ev.target.matches('.pj-campo')) { ev.preventDefault(); ev.target.closest('.pj-agir')?.querySelector('[data-agir]')?.click(); }
    });

    const inicial = idInicial && MISSOES_BOLSO.find((x) => x.id === idInicial);
    if (inicial) iniciar(inicial); else desenhar();
}
