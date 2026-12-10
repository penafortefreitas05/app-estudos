// ============================================================
// js/lab/so.js - Laboratório de Sistemas Operacionais: escalonador da CPU (FocoPro, 29/11/2026)
// ============================================================
// Tela cheia irmã da bancada de redes (mesmo visual .bancada / .bc-*). O aluno monta a tabela de
// processos, escolhe o algoritmo e vê o gráfico de Gantt nascer passo a passo, com o motivo de cada
// escolha. Missões em js/lab/so-missoes.js; motor em js/lab/escalonador.js.

import { icone } from '../icones.js';
import { esc } from '../ui.js';
import { irPara, BOTOES_LAB } from './navegar.js';
import { escalonar, ALGORITMOS, fmt } from './escalonador.js';
import { MISSOES_SO, MISSOES_MEM, MISSOES_DL } from './so-missoes.js';
import * as DL from './deadlock.js';
import { paginar, lerSequencia, ALGS_PAG } from './paginacao.js';
import { diaLocal, registrarMissaoFeita } from '../lab-feitas.js';

const TODAS = [...MISSOES_SO, ...MISSOES_MEM, ...MISSOES_DL];
const DL_LIVRE = { procs: ['P1', 'P2', 'P3'], recs: ['R1', 'R2', 'R3'] };

const CHAVE_MISSOES = 'focopro_lab_so_missoes';
const CHAVE_ATUAL = 'focopro_lab_so_atual';
const CORES = ['#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444', '#a3e635'];
const MAX_PROCS = 6;
const ler = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? padrao : v; } catch (e) { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue */ } };
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clonar = ps => ps.map(p => ({ ...p }));

function normalizar(v, tipo) {
    if (tipo === 'ordem') return String(v || '').split(/[\s,;>→\-]+/).map(semAcento).filter(Boolean).join(',');
    const n = Number(String(v || '').trim().replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
}
function confere(v, c) {
    if (c.tipo === 'ordem') return normalizar(v, 'ordem') === normalizar(c.certo, 'ordem');
    const a = normalizar(v, 'decimal'), b = normalizar(c.certo, 'decimal');
    return Number.isFinite(a) && Math.abs(a - b) < 0.006;
}

export function abrirLabSO() {
    if (document.querySelector('.bancada')) return;
    const salvo = ler(CHAVE_ATUAL, null);
    let procs = salvo && Array.isArray(salvo.procs) && salvo.procs.length ? salvo.procs : clonar(MISSOES_SO[0].inicio().procs);
    let alg = salvo && ALGORITMOS[salvo.alg] ? salvo.alg : 'FCFS';
    let quantum = salvo && salvo.quantum ? salvo.quantum : 2;
    let run = null; // { res, alg, quantum, procs, mostrados, passoAPasso, registrado }
    // Parte 2 (memória): sequência de páginas, quadros e algoritmo de substituição
    let modulo = salvo && ['mem', 'dl'].includes(salvo.modulo) ? salvo.modulo : 'cpu';
    let seqTxt = salvo && salvo.seq ? salvo.seq : '7 0 1 2 0 3 0 4 2 3 0 3 2';
    let nQuadros = salvo && salvo.quadros ? salvo.quadros : 3;
    let algPag = salvo && ALGS_PAG[salvo.algPag] ? salvo.algPag : 'FIFO';
    let runMem = null; // { res, alg, quadros, seq, mostrados, passoAPasso, registrado }
    const historicoMem = []; // execuções vistas até o fim nesta visita: comparar algoritmos e quadros
    // Parte 3 (deadlock): grafo de alocação de recursos
    let dlIni = DL_LIVRE, sis = null, logDl = [], deadlockVisto = false, completos = [], selP = '', selR = '', ordemLivre = false;
    function montarSistema(ini) {
        dlIni = ini;
        sis = DL.novoSistema(ini.procs, ini.recs, { ordem: !!ini.ordem || (!missao && ordemLivre) });
        (ini.acoes || []).forEach(([tipo, p, r]) => DL.agir(sis, { tipo, p, r }));
        logDl = []; completos = []; deadlockVisto = DL.cicloDeEspera(sis).length > 0;
        selP = ini.procs[0]; selR = ini.recs[0];
    }
    let missao = null; // { def, execs, acoes, dicas, resposta, aberta, feitos }
    montarSistema(DL_LIVRE);

    const el = document.createElement('div');
    el.className = 'bancada so';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Laboratório: sistemas operacionais');
    el.innerHTML = `
        <header class="bc-topo">
            <div class="bc-titulo"><span class="bc-faixa">Laboratório</span></div>
            ${BOTOES_LAB('so')}
            <div class="bc-barra"><button type="button" data-acao="missoes" class="bc-destaque">${icone('alvo')}Missões guiadas</button></div>
            <button type="button" class="bc-sair" data-acao="fechar" aria-label="Sair do laboratório">✕</button>
        </header>
        <div class="so-corpo">
            <aside class="so-painel">
                <div class="bc-modo so-modulo" role="group" aria-label="Assunto"><button type="button" data-modulo="cpu" title="Escalonador da CPU">${icone('chip')}CPU</button><button type="button" data-modulo="mem">${icone('pilha')}Memória</button><button type="button" data-modulo="dl">${icone('cadeado')}Deadlock</button></div>
                <div class="so-painel-cpu">
                <p class="bc-rot">Processos <small>(chegada e duração em unidades de tempo)</small></p>
                <div class="so-procs"></div>
                <p class="bc-rot">Algoritmo</p>
                <div class="so-algs"></div>
                <div class="so-quantum"></div>
                </div>
                <div class="so-painel-mem"></div>
                <div class="so-painel-dl"></div>
                <button type="button" class="bc-destaque so-executar" data-acao="executar">▶ Executar</button>
                <p class="bc-nota so-trava" hidden></p>
            </aside>
            <section class="so-area">
                <div class="so-palco"></div>
                <div class="bc-missao" hidden></div>
                <div class="bc-dialogo" hidden></div>
            </section>
        </div>`;
    document.body.appendChild(el);
    document.body.classList.add('modo-bancada');
    const $ = s => el.querySelector(s);

    const cor = nome => CORES[Math.max(0, procs.findIndex(p => p.nome === nome)) % CORES.length];
    const salvarAtual = () => { if (!missao) gravar(CHAVE_ATUAL, { procs, alg, quantum, modulo, seq: seqTxt, quadros: nQuadros, algPag }); };
    const progresso = () => ler(CHAVE_MISSOES, {});
    const travado = () => !!(missao && missao.def.travar && missao.def.desafios && !missao.def.desafios.every((_, i) => (missao.acoes.desafios || [])[i]));

    // ---------- painel da esquerda ----------
    function desenharPainel() {
        el.querySelectorAll('[data-modulo]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modulo === modulo)));
        $('.so-painel-cpu').hidden = modulo !== 'cpu';
        $('.so-painel-mem').hidden = modulo !== 'mem';
        $('.so-painel-dl').hidden = modulo !== 'dl';
        $('.so-executar').hidden = modulo === 'dl';
        if (modulo === 'dl') {
            const trava = travado();
            const opP = sis.procs.map(p => `<option${p.nome === selP ? ' selected' : ''}${p.encerrado ? ' disabled' : ''}>${esc(p.nome)}</option>`).join('');
            const opR = sis.recs.map(r => `<option${r.nome === selR ? ' selected' : ''}>${esc(r.nome)}</option>`).join('');
            const dis = trava ? ' disabled' : '';
            $('.so-painel-dl').innerHTML = `<p class="bc-rot">Ação de um processo</p>
                <label class="so-q">Processo <select data-sel="p">${opP}</select></label>
                <label class="so-q">Recurso <select data-sel="r">${opR}</select></label>
                <div class="so-dl-botoes"><button type="button" class="bc-destaque" data-dl="pedir"${dis}>Pedir</button><button type="button" data-dl="liberar"${dis}>Liberar</button></div>
                <p class="bc-rot">Prevenção</p>
                <label class="so-chave"><input type="checkbox" data-dl-ordem ${sis.ordem ? 'checked' : ''} ${missao ? 'disabled' : ''}> Ordem fixa de recursos (pedir só nesta ordem: ${sis.recs.map(r => esc(r.nome)).join(' → ')})</label>
                <p class="bc-rot">Recuperação (o SO intervém)</p>
                <div class="so-dl-botoes"><button type="button" data-dl="encerrar"${dis}>✕ Encerrar processo</button><button type="button" data-dl="tomar"${dis}>⇄ Tomar recurso</button></div>
                <p class="bc-nota">"Encerrar" usa o processo escolhido acima; "Tomar" usa o recurso escolhido (preempção).</p>
                <button type="button" data-acao="dl-recomecar">↺ Recomeçar</button>`;
            $('.so-trava').hidden = !trava;
            $('.so-trava').textContent = trava ? '✎ Faça a previsão no cartão da missão primeiro. As ações liberam quando a resposta estiver certa.' : '';
            return;
        }
        if (modulo === 'mem') {
            $('.so-painel-mem').innerHTML = `<p class="bc-rot">Páginas pedidas <small>(na ordem, separadas por espaço)</small></p>
                <input class="so-seq" data-campo="seq" value="${esc(seqTxt)}" aria-label="Sequência de páginas" spellcheck="false">
                <label class="so-q">Quadros na memória (RAM) <input data-campo="quadros" value="${nQuadros}" inputmode="numeric" aria-label="Quadros"></label>
                <p class="bc-rot">Algoritmo de substituição</p>
                <div class="so-algs">${Object.entries(ALGS_PAG).map(([k, a]) => `<button type="button" data-algp="${k}" aria-pressed="${k === algPag}"><b>${esc(a.nome)}</b><small>${esc(a.longo)}</small></button>`).join('')}</div>`;
            const trava = travado();
            $('.so-executar').disabled = trava;
            $('.so-trava').hidden = !trava;
            $('.so-trava').textContent = trava ? '✎ Faça a previsão no cartão da missão primeiro. O botão Executar libera quando a conta estiver certa.' : '';
            return;
        }
        const usaPrio = !!(alg && ALGORITMOS[alg].usaPrio);
        $('.so-procs').innerHTML = `<table class="so-tab-procs"><thead><tr><th>Nome</th><th>Chegada</th><th>Duração</th>${usaPrio ? '<th>Prior.</th>' : ''}<th></th></tr></thead><tbody>
            ${procs.map((p, i) => `<tr><td><span class="so-bola" style="background:${CORES[i % CORES.length]}"></span><input data-i="${i}" data-campo="nome" value="${esc(p.nome)}" maxlength="10" aria-label="Nome do processo ${i + 1}"></td>
                <td><input data-i="${i}" data-campo="cheg" value="${p.cheg}" inputmode="numeric" aria-label="Chegada de ${esc(p.nome)}"></td>
                <td><input data-i="${i}" data-campo="dur" value="${p.dur}" inputmode="numeric" aria-label="Duração de ${esc(p.nome)}"></td>
                ${usaPrio ? `<td><input data-i="${i}" data-campo="prio" value="${p.prio || 1}" inputmode="numeric" aria-label="Prioridade de ${esc(p.nome)}"></td>` : ''}
                <td><button type="button" data-tirar="${i}" aria-label="Tirar ${esc(p.nome)}"${procs.length <= 1 ? ' disabled' : ''}>✕</button></td></tr>`).join('')}
            </tbody></table>
            ${procs.length < MAX_PROCS ? '<button type="button" data-acao="por-proc">+ Processo</button>' : ''}`;
        $('.so-algs').innerHTML = Object.entries(ALGORITMOS).map(([k, a]) => `<button type="button" data-alg="${k}" aria-pressed="${k === alg}" title="${esc(a.longo)}"><b>${esc(a.nome)}</b><small>${esc(a.longo)}</small></button>`).join('');
        $('.so-quantum').innerHTML = alg && ALGORITMOS[alg].usaQuantum ? `<label class="so-q">Quantum (fatia de tempo) <input data-campo="quantum" value="${quantum}" inputmode="numeric" aria-label="Quantum"></label>` : '';
        const trava = travado();
        $('.so-executar').disabled = trava || !alg;
        $('.so-trava').hidden = !trava;
        $('.so-trava').textContent = trava ? '✎ Faça a previsão no cartão da missão primeiro. O botão Executar libera quando a conta estiver certa.' : '';
    }

    // ---------- palco: Gantt, passo atual, lista e tabela ----------
    function desenharPalco() {
        const palco = $('.so-palco');
        if (modulo === 'mem') return desenharPalcoMem(palco);
        if (modulo === 'dl') return desenharPalcoDl(palco);
        if (!run) {
            palco.innerHTML = `<div class="so-vazio"><p class="bc-missao-tit">Gráfico de Gantt</p><p class="bc-nota">É a linha do tempo da CPU: cada bloco mostra qual processo usou a CPU e de quando até quando.</p><p class="bc-nota">Monte os processos à esquerda, escolha o algoritmo e toque em <b>▶ Executar</b>.</p></div>`;
            return;
        }
        const { res, mostrados } = run;
        const segs = res.segmentos.slice(0, mostrados);
        const total = res.total;
        const larg = 100 / total;
        const fimVisto = mostrados >= res.segmentos.length;
        const atual = segs[segs.length - 1];
        palco.innerHTML = `
            <div class="so-cab"><p class="bc-missao-tit">${esc(ALGORITMOS[run.alg].nome)}${ALGORITMOS[run.alg].usaQuantum ? ` · quantum ${run.quantum}` : ''}</p>
                <div class="so-ctrl"><button type="button" data-acao="passo"${fimVisto ? ' disabled' : ''}>Próximo ▶</button><button type="button" data-acao="tudo"${fimVisto ? ' disabled' : ''}>Ver tudo</button><button type="button" data-acao="recomecar">↺ Recomeçar</button></div></div>
            <div class="so-gantt" role="img" aria-label="Gráfico de Gantt">
                ${segs.map((s, k) => `<div class="so-bloco${s.p ? '' : ' ocioso'}${k === segs.length - 1 && !fimVisto ? ' novo' : ''}" style="left:${s.ini * larg}%;width:${(s.fim - s.ini) * larg}%;${s.p ? `background:${cor(s.p)}` : ''}" title="${esc(s.p || 'ociosa')} ${s.ini}–${s.fim}"><span>${esc(s.p || '—')}</span></div>`).join('')}
            </div>
            <div class="so-eixo">${Array.from({ length: total + 1 }, (_, k) => `<span style="left:${k * larg}%">${k}</span>`).join('')}</div>
            ${atual ? `<div class="so-agora"><p><b>t = ${atual.ini}:</b> ${esc(atual.motivo)}</p>
                ${atual.troca ? `<p class="so-troca">⇄ Troca de contexto: ${atual.troca.salva ? `salva o estado de ${esc(atual.troca.de)} (registradores e contador de programa) no PCB dele e ` : ''}carrega o de ${esc(atual.troca.para)}.</p>` : ''}
                ${atual.terminou ? `<p class="so-fim-p">✓ ${esc(atual.p)} terminou em ${atual.fim}.</p>` : ''}</div>` : ''}
            <ol class="so-passos">${segs.map((s, k) => `<li class="${k === segs.length - 1 ? 'atual' : ''}"><b>${s.ini}–${s.fim} ${esc(s.p || 'CPU ociosa')}</b> ${esc(s.motivo)}${s.troca ? ' <span class="so-troca-tag">troca de contexto</span>' : ''}</li>`).join('')}</ol>
            ${fimVisto ? tabelaHTML(res) : `<p class="bc-nota">A tabela de tempos aparece quando o gráfico terminar (${mostrados} de ${res.segmentos.length} blocos).</p>`}`;
        const ag = palco.querySelector('.so-passos li.atual'); if (ag) ag.scrollIntoView({ block: 'nearest' });
    }
    function desenharPalcoMem(palco) {
        if (!runMem) {
            palco.innerHTML = `<div class="so-vazio"><p class="bc-missao-tit">Tabela de páginas e quadros</p><p class="bc-nota">Cada coluna é um pedido do programa. Os quadros mostram quais páginas estão na RAM depois do pedido. <b>F</b> = falta de página (teve de buscar no disco); <b>✓</b> = acerto (já estava na RAM).</p><p class="bc-nota">Escreva a sequência à esquerda, escolha quadros e algoritmo e toque em <b>▶ Executar</b>.</p></div>`;
            return;
        }
        const { res, mostrados } = runMem;
        const vistos = res.passos.slice(0, mostrados);
        const fimVisto = mostrados >= res.passos.length;
        const atual = vistos[vistos.length - 1];
        const faltas = vistos.filter(p => p.falta).length;
        palco.innerHTML = `
            <div class="so-cab"><p class="bc-missao-tit">${esc(ALGS_PAG[runMem.alg].nome)} · ${runMem.quadros} quadros</p>
                <div class="so-ctrl"><button type="button" data-acao="passo"${fimVisto ? ' disabled' : ''}>Próximo ▶</button><button type="button" data-acao="tudo"${fimVisto ? ' disabled' : ''}>Ver tudo</button><button type="button" data-acao="recomecar">↺ Recomeçar</button></div></div>
            <div class="so-tab-rolar"><table class="so-pag">
                <thead><tr><th>Passo</th>${res.passos.map((p, k) => `<th class="${k === mostrados - 1 ? 'atual' : ''}">${k + 1}</th>`).join('')}</tr>
                <tr class="so-pag-ped"><th>Pedido</th>${res.passos.map((p, k) => `<td class="${k < mostrados ? '' : 'futuro'}${k === mostrados - 1 ? ' atual' : ''}">${esc(p.pag)}</td>`).join('')}</tr></thead>
                <tbody>${Array.from({ length: runMem.quadros }, (_, q) => `<tr><th>Quadro ${q + 1}</th>${res.passos.map((p, k) => k < mostrados
                    ? `<td class="${p.slot === q ? (p.falta ? 'entrou' : 'usou') : ''}${k === mostrados - 1 ? ' atual' : ''}">${p.quadros[q] == null ? '' : esc(p.quadros[q])}</td>`
                    : '<td class="futuro"></td>').join('')}</tr>`).join('')}
                <tr class="so-pag-res"><th>Resultado</th>${res.passos.map((p, k) => k < mostrados ? `<td class="${p.falta ? 'falta' : 'acerto'}">${p.falta ? 'F' : '✓'}</td>` : '<td class="futuro"></td>').join('')}</tr></tbody>
            </table></div>
            ${atual ? `<div class="so-agora"><p><b>Passo ${atual.k + 1} (página ${esc(atual.pag)}):</b> ${esc(atual.motivo)}</p>${atual.sai != null ? `<p class="so-troca">↘ Sai a página ${esc(atual.sai)} (volta para o disco); entra a ${esc(atual.pag)} no quadro ${atual.slot + 1}.</p>` : ''}</div>` : ''}
            <p class="so-placar">Até aqui: <b class="so-f">${faltas} ${faltas === 1 ? 'falta' : 'faltas'}</b> · <b class="so-a">${vistos.length - faltas} ${vistos.length - faltas === 1 ? 'acerto' : 'acertos'}</b>${fimVisto ? ` · taxa de faltas <b>${Math.round(res.taxa * 100)}%</b> (${res.faltas} de ${res.passos.length})` : ''}</p>
            ${historicoMem.length > 1 ? `<div class="so-hist"><p class="bc-rot">Para comparar: últimas execuções</p><table class="so-tab-res"><thead><tr><th>Algoritmo</th><th>Quadros</th><th>Faltas</th><th>Sequência</th></tr></thead><tbody>${historicoMem.map(h => `<tr><td>${esc(ALGS_PAG[h.alg].nome)}</td><td>${h.quadros}</td><td><b>${h.faltas}</b> de ${h.total}</td><td class="so-hist-seq">${esc(h.seq)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    }
    function grafoSVG() {
        const W = 520, Hh = 290, yP = 62, yR = 228;
        const xs = (n, i) => (W / (n + 1)) * (i + 1);
        const ciclo = DL.cicloDeEspera(sis);
        const posP = {}, posR = {};
        sis.procs.forEach((p, i) => { posP[p.nome] = xs(sis.procs.length, i); });
        sis.recs.forEach((r, i) => { posR[r.nome] = xs(sis.recs.length, i); });
        const linhas = [];
        sis.recs.forEach(r => {
            if (r.dono) { const vermelho = ciclo.includes(r.dono) && r.fila.some(n => ciclo.includes(n));
                linhas.push(`<line x1="${posR[r.nome] + 7}" y1="${yR - 22}" x2="${posP[r.dono] + 7}" y2="${yP + 33}" class="so-dl-atrib${vermelho ? ' ciclo' : ''}" marker-end="url(#so-m-${vermelho ? 'v' : 'a'})"/>`); }
        });
        sis.procs.forEach(p => {
            if (p.esperando) { const vermelho = ciclo.includes(p.nome);
                linhas.push(`<line x1="${posP[p.nome] - 7}" y1="${yP + 30}" x2="${posR[p.esperando] - 7}" y2="${yR - 25}" class="so-dl-pedido${vermelho ? ' ciclo' : ''}" marker-end="url(#so-m-${vermelho ? 'v' : 'l'})"/>`); }
        });
        const seta = (id, cor) => `<marker id="so-m-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${cor}"/></marker>`;
        return `<svg class="so-dl-svg" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Grafo de alocação de recursos">
            <defs>${seta('a', '#60a5fa')}${seta('l', '#f59e0b')}${seta('v', '#ef4444')}</defs>
            ${linhas.join('')}
            ${sis.procs.map(p => `<g class="so-dl-p${p.encerrado ? ' fora' : ''}${ciclo.includes(p.nome) ? ' ciclo' : ''}${p.esperando ? ' espera' : ''}"><circle cx="${posP[p.nome]}" cy="${yP}" r="30"/><text x="${posP[p.nome]}" y="${yP + 6}">${esc(p.nome)}</text>${p.encerrado ? `<text x="${posP[p.nome]}" y="${yP - 36}" class="so-dl-tag">encerrado</text>` : p.esperando ? `<text x="${posP[p.nome]}" y="${yP - 36}" class="so-dl-tag">bloqueado</text>` : ''}</g>`).join('')}
            ${sis.recs.map(r => `<g class="so-dl-r"><rect x="${posR[r.nome] - 62}" y="${yR - 22}" width="124" height="44" rx="6"/><circle cx="${posR[r.nome]}" cy="${yR + 13}" r="3"/><text x="${posR[r.nome]}" y="${yR + 2}">${esc(r.nome)}</text></g>`).join('')}
        </svg>`;
    }
    function desenharPalcoDl(palco) {
        const c = DL.condicoes(sis);
        const item = (ok, nome, txt) => `<li class="${ok ? 'sim' : 'nao'}"><span>${ok ? '●' : '○'}</span><b>${nome}</b> ${txt}</li>`;
        const ult = logDl[logDl.length - 1];
        palco.innerHTML = `
            <div class="so-dl-estado ${c.ciclo.length ? 'ruim' : 'bom'}">${c.ciclo.length ? `⚠ <b>Deadlock:</b> ${c.ciclo.map(esc).join(' → ')} → ${esc(c.ciclo[0])}. Cada um espera um recurso que está com o próximo.` : '✓ Sem deadlock: nenhum ciclo de espera.'}</div>
            <div class="so-dl-grade">
                <div>${grafoSVG()}<p class="so-dl-legenda"><span class="l-a">━▶ recurso é do processo</span> <span class="l-l">┅▶ processo espera o recurso</span> <span class="l-v">vermelho = ciclo</span></p></div>
                <div><p class="bc-rot">As 4 condições (Coffman)</p><ul class="so-dl-cond">
                    ${item(c.exclusao, 'Exclusão mútua', '— cada recurso serve um processo por vez')}
                    ${item(c.posseEspera, 'Posse e espera', '— alguém segura um recurso e espera outro')}
                    ${item(c.naoPreempcao, 'Não preempção', '— o SO não tira recurso à força (só se você mandar)')}
                    ${item(c.esperaCircular, 'Espera circular', '— há um ciclo de espera')}
                </ul><p class="bc-nota">${c.ciclo.length ? 'As 4 estão presentes: deadlock.' : 'Basta UMA faltar para não haver deadlock.'}${sis.ordem ? ' Ordem fixa ligada (prevenção).' : ''}</p></div>
            </div>
            ${ult ? `<div class="so-agora"><p class="${ult.ok ? '' : 'bc-ruim'}">${esc(ult.msg)}</p></div>` : '<p class="bc-nota">Escolha um processo e um recurso à esquerda e toque em "Pedir".</p>'}
            ${logDl.length ? `<ol class="so-passos">${logDl.map((e, k) => `<li class="${k === logDl.length - 1 ? 'atual' : ''}${e.ok ? '' : ' recusado'}"><b>${esc(e.p || '')}${e.tipo === 'tomar' ? 'SO' : ''} ${({ pedir: 'pede', liberar: 'libera', encerrar: 'encerrado', tomar: 'toma' })[e.tipo]} ${esc(e.r || '')}</b> ${esc(e.msg)}</li>`).join('')}</ol>` : ''}`;
        const ag = palco.querySelector('.so-passos li.atual'); if (ag) ag.scrollIntoView({ block: 'nearest' });
    }
    function agirDl(tipo) {
        if (travado()) return;
        const r = DL.agir(sis, { tipo, p: selP, r: selR });
        logDl.push({ tipo, p: tipo === 'tomar' ? '' : selP, r: tipo === 'encerrar' ? '' : selR, ok: r.ok, recusado: !!r.recusado, msg: r.msg });
        if (DL.cicloDeEspera(sis).length) deadlockVisto = true;
        sis.procs.forEach(p => { if (!p.encerrado && sis.recs.every(x => x.dono === p.nome) && !completos.includes(p.nome)) completos.push(p.nome); });
        const ativo = sis.procs.find(p => p.nome === selP); if (ativo && ativo.encerrado) { const outro = sis.procs.find(p => !p.encerrado); if (outro) selP = outro.nome; }
        desenharTudo();
    }
    function tabelaHTML(res) {
        return `<div class="so-tab-rolar"><table class="so-tab-res"><thead><tr><th>Processo</th><th>Chegada</th><th>Duração</th><th>Término</th><th>Retorno</th><th>Espera</th><th>Resposta</th></tr></thead><tbody>
            ${res.tabela.map(t => `<tr><td><span class="so-bola" style="background:${cor(t.nome)}"></span>${esc(t.nome)}</td><td>${t.cheg}</td><td>${t.dur}</td><td>${t.termino}</td><td>${t.retorno}</td><td><b>${t.espera}</b></td><td>${t.resposta}</td></tr>`).join('')}
            <tr class="so-media"><td colspan="4">Média</td><td>${fmt(res.medias.retorno)}</td><td><b>${fmt(res.medias.espera)}</b></td><td>${fmt(res.medias.resposta)}</td></tr></tbody></table></div>
            <p class="bc-nota">Trocas de contexto: <b>${res.trocas}</b> · Retorno = término − chegada · Espera = retorno − duração · Resposta = 1ª vez na CPU − chegada.</p>`;
    }

    function avancar(tudo) {
        if (modulo === 'mem') return avancarMem(tudo);
        if (!run) return;
        if (tudo) { run.mostrados = run.res.segmentos.length; run.passoAPasso = false; }
        else run.mostrados = Math.min(run.mostrados + 1, run.res.segmentos.length);
        if (run.mostrados >= run.res.segmentos.length && !run.registrado) {
            run.registrado = true;
            if (missao) missao.execs.push({ alg: run.alg, quantum: run.quantum, procs: clonar(run.procs), res: run.res, passoAPasso: run.passoAPasso });
        }
        desenharPalco(); desenharMissao();
    }
    function avancarMem(tudo) {
        if (!runMem) return;
        const n = runMem.res.passos.length;
        if (tudo) { runMem.mostrados = n; runMem.passoAPasso = false; } else runMem.mostrados = Math.min(runMem.mostrados + 1, n);
        if (runMem.mostrados >= n && !runMem.registrado) {
            runMem.registrado = true;
            historicoMem.unshift({ alg: runMem.alg, quadros: runMem.quadros, seq: runMem.seq, faltas: runMem.res.faltas, total: runMem.res.passos.length });
            historicoMem.splice(6);
            if (missao) missao.execsMem.push({ alg: runMem.alg, quadros: runMem.quadros, seq: runMem.seq, res: runMem.res, passoAPasso: runMem.passoAPasso });
        }
        desenharPalco(); desenharMissao();
    }
    function executar() {
        if (modulo === 'mem') {
            if (travado()) return;
            const seq = lerSequencia(seqTxt);
            if (!seq.length) return;
            runMem = { res: paginar(seq, nQuadros, algPag), alg: algPag, quadros: nQuadros, seq: seq.join(' '), mostrados: 0, passoAPasso: true, registrado: false };
            return avancarMem(false);
        }
        if (travado() || !alg) return;
        run = { res: escalonar(procs, alg, { quantum }), alg, quantum, procs: clonar(procs), mostrados: 0, passoAPasso: true, registrado: false };
        avancar(false);
    }

    // ---------- missões ----------
    function ordemOpcoes(d) {
        let h = 0; for (const ch of d.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const idx = d.pergunta.opcoes.map((_, i) => i);
        for (let i = idx.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
        return idx;
    }
    function ctx() { return { procs, alg, quantum, execs: missao.execs, execsMem: missao.execsMem, seq: seqTxt, quadros: nQuadros, algPag, sis, logDl, deadlockVisto, completos, ciclo: DL.cicloDeEspera(sis), desafios: missao.acoes.desafios || [] }; }
    function avaliar() {
        const c = ctx();
        return missao.def.objetivos.map((o, i) => {
            if (o.fixo && missao.feitos.has(i)) return true;
            let ok = false; try { ok = !!o.ok(c); } catch (e) { ok = false; }
            if (ok && o.fixo) missao.feitos.add(i);
            return ok;
        });
    }
    function iniciarMissao(def) {
        const ini = def.inicio();
        modulo = ['mem', 'dl'].includes(def.modulo) ? def.modulo : 'cpu';
        missao = { def };
        if (modulo === 'dl') montarSistema(ini);
        else if (modulo === 'mem') { seqTxt = ini.seq; nQuadros = ini.quadros; algPag = ini.alg; runMem = null; }
        else { procs = clonar(ini.procs); alg = ini.alg; quantum = ini.quantum || 2; run = null; }
        missao = { def, execs: [], execsMem: [], acoes: {}, feitos: new Set(), dicas: 0, resposta: null, aberta: true };
        $('.bc-dialogo').hidden = true;
        desenharTudo();
    }
    function painelDesafio(d) {
        if (!d.desafios) return '';
        const feitos = missao.acoes.desafios || [];
        const i = d.desafios.findIndex((_, k) => !feitos[k]);
        if (i < 0) return `<p class="bc-bom bc-desafio-ok">✓ Previsão certa.</p>${missao.acoes.msg ? `<p class="bc-nota bc-bom">${esc(missao.acoes.msg)}</p>` : ''}`;
        const ds = d.desafios[i]; const erros = (missao.acoes.erros || [])[i] || 0;
        return `<form class="bc-desafio" data-desafio="${i}"><p class="bc-rot">✎ ${esc(ds.titulo)}</p>
            <div class="bc-desafio-campos">${ds.campos.map((c, k) => `<label>${esc(c.rotulo)}<input name="c${k}" autocomplete="off" ${c.tipo === 'decimal' ? 'inputmode="decimal"' : ''} value="${esc((missao.acoes.rascunho || {})[`${i}-${k}`] || '')}"></label>`).join('')}</div>
            <button>Conferir</button>${missao.acoes.msg ? `<p class="bc-nota ${missao.acoes.msgOk ? 'bc-bom' : 'bc-ruim'}">${esc(missao.acoes.msg)}</p>` : ''}
            ${erros >= 2 ? '<p class="bc-nota">Método: desenhe a linha do tempo no papel. Espera de cada um = término − chegada − duração; some e divida pelo número de processos. Use as dicas 💡 se travar.</p>' : ''}</form>`;
    }
    function desenharMissao() {
        const box = $('.bc-missao');
        if (!missao) { box.hidden = true; return; }
        box.hidden = false;
        const d = missao.def;
        const res = avaliar();
        const proximo = res.indexOf(false);
        const tudo = res.every(Boolean);
        if (!missao.aberta) { box.innerHTML = `<button type="button" class="bc-missao-mini" data-missao="abrir">${icone('alvo')}${res.filter(Boolean).length}/${res.length} · ${esc(d.titulo)}</button>`; return; }
        const pergunta = tudo ? `<div class="bc-pergunta"><p><b>${esc(d.pergunta.texto)}</b></p>
            ${ordemOpcoes(d).map(i => `<button type="button" data-resp="${i}" class="${missao.resposta === null ? '' : i === d.pergunta.certa ? 'certa' : i === missao.resposta ? 'errada' : ''}" ${missao.resposta !== null ? 'disabled' : ''}>${esc(d.pergunta.opcoes[i])}</button>`).join('')}
            ${missao.resposta !== null ? `<p class="bc-nota">${missao.resposta === d.pergunta.certa ? '<b class="bc-bom">Isso.</b> ' : '<b class="bc-ruim">Não foi isso.</b> '}${esc(d.pergunta.explicacao)}</p><p class="bc-bom"><b>Missão concluída ✓</b></p><button type="button" data-acao="missoes">Próxima missão</button>` : ''}</div>` : '';
        box.innerHTML = `<div class="bc-missao-cab"><p class="bc-rot">${icone('alvo')}${esc(d.grupo)}</p><button type="button" data-missao="recolher" aria-label="Recolher a missão">–</button></div>
            <p class="bc-missao-tit">${esc(d.titulo)}</p><p class="bc-nota">${esc(d.historia)}</p>
            <ul class="bc-objetivos">${d.objetivos.map((o, i) => `<li class="${res[i] ? 'ok' : ''} ${i === proximo && o.como ? 'agora' : ''}"><span aria-hidden="true">${res[i] ? '✓' : '○'}</span> ${esc(o.texto)}<span class="sr-only">${res[i] ? ' (feito)' : ' (falta)'}</span></li>`).join('')}</ul>
            ${proximo >= 0 && d.objetivos[proximo].como ? `<p class="bc-agora"><b>Agora:</b> ${esc(d.objetivos[proximo].como)}</p>` : ''}
            ${painelDesafio(d)}
            ${d.dicas.slice(0, missao.dicas).map(t => `<p class="bc-dica-m">💡 ${esc(t)}</p>`).join('')}
            ${!tudo && missao.dicas < d.dicas.length ? `<button type="button" data-missao="dica">${icone('lampada')}Dica ${missao.dicas + 1} de ${d.dicas.length}</button>` : ''}
            ${pergunta}
            <button type="button" class="bc-link" data-missao="sair">Sair da missão</button>`;
    }
    function listaMissoes() {
        const feitas = progresso(); let grupo = '';
        const d = $('.bc-dialogo');
        const tipo = m => m.tipo === 'chamado' ? 'Chamado de suporte: ache a causa e resolva' : m.tipo === 'tutorial' ? 'Tutorial: aprenda a mexer no escalonador' : m.tipo === 'contas' ? 'Preveja antes de ver' : 'Ver por dentro, passo a passo';
        d.innerHTML = `<div class="bc-caixa bc-caixa-larga"><div class="bc-caixa-topo"><p class="bc-rot">Missões · Sistemas Operacionais</p><button type="button" class="bc-x" data-acao="fechar-dialogo" aria-label="Fechar a lista de missões">✕ Fechar</button></div>
            ${TODAS.map((m, i) => { const g = m.grupo !== grupo ? `<p class="bc-grupo">${esc((grupo = m.grupo))}</p>` : '';
                return `${g}<button type="button" class="bc-missao-item" data-iniciar="${i}"><span>${feitas[m.id] ? '✓' : '○'}</span><span><b>${esc(m.titulo)}</b><small>${tipo(m)}</small></span></button>`; }).join('')}
            <p class="bc-nota">Missões de SO: escalonador, memória e deadlock.</p>
            <button type="button" data-acao="fechar-dialogo">Fechar</button></div>`;
        d.hidden = false;
    }

    function desenharTudo() { desenharPainel(); desenharPalco(); desenharMissao(); salvarAtual(); }

    // ---------- eventos ----------
    el.addEventListener('change', (ev) => {
        if (ev.target.dataset.sel === 'p') { selP = ev.target.value; return; }
        if (ev.target.dataset.sel === 'r') { selR = ev.target.value; return; }
        if (ev.target.hasAttribute('data-dl-ordem')) { ordemLivre = ev.target.checked; montarSistema(DL_LIVRE); desenharTudo(); return; }
        const i = ev.target.dataset.i, campo = ev.target.dataset.campo;
        if (!campo) return;
        const v = ev.target.value.trim();
        if (campo === 'seq') { seqTxt = lerSequencia(v).slice(0, 24).join(' ') || seqTxt; runMem = null; desenharTudo(); return; }
        if (campo === 'quadros') { nQuadros = Math.min(8, Math.max(1, parseInt(v, 10) || 1)); runMem = null; desenharTudo(); return; }
        if (campo === 'quantum') { quantum = Math.min(20, Math.max(1, parseInt(v, 10) || 1)); }
        else if (i !== undefined) {
            const p = procs[Number(i)];
            if (campo === 'nome') { const nome = v.replace(/[<>]/g, '').slice(0, 10) || `P${Number(i) + 1}`; p.nome = procs.some((x, k) => k !== Number(i) && x.nome === nome) ? `${nome}${Number(i) + 1}` : nome; }
            if (campo === 'cheg') p.cheg = Math.min(50, Math.max(0, parseInt(v, 10) || 0));
            if (campo === 'dur') p.dur = Math.min(20, Math.max(1, parseInt(v, 10) || 1));
            if (campo === 'prio') p.prio = Math.min(9, Math.max(1, parseInt(v, 10) || 1));
        }
        run = null; desenharTudo();
    });
    el.addEventListener('submit', (ev) => {
        const f = ev.target.closest('.bc-desafio'); if (!f || !missao) return;
        ev.preventDefault();
        const i = Number(f.dataset.desafio); const ds = missao.def.desafios[i];
        const ac = missao.acoes; ac.rascunho = ac.rascunho || {};
        const certos = ds.campos.map((c, k) => { const v = f.elements[`c${k}`].value; ac.rascunho[`${i}-${k}`] = v; return confere(v, c); });
        if (certos.every(Boolean)) { ac.desafios = ac.desafios || []; ac.desafios[i] = true; ac.msg = ds.msg || 'Certo!'; ac.msgOk = true; }
        else { ac.erros = ac.erros || []; ac.erros[i] = (ac.erros[i] || 0) + 1; ac.msg = `Ainda não: ${certos.filter(x => !x).length} de ${certos.length} campo(s) errado(s). Refaça a conta no papel.`; ac.msgOk = false; }
        desenharPainel(); desenharMissao();
    });
    el.addEventListener('click', (ev) => {
        const b = ev.target.closest('button'); if (!b || b.closest('.bc-desafio')) return;
        if (b.dataset.alg) { alg = b.dataset.alg; run = null; desenharTudo(); return; }
        if (b.dataset.tirar !== undefined) { procs.splice(Number(b.dataset.tirar), 1); run = null; desenharTudo(); return; }
        if (b.dataset.iniciar !== undefined) { iniciarMissao(TODAS[Number(b.dataset.iniciar)]); return; }
        if (b.dataset.ir) { const destino = b.dataset.ir; fechar(); irPara(destino); return; }
        if (b.dataset.modulo) { modulo = b.dataset.modulo; desenharTudo(); return; }
        if (b.dataset.dl) { agirDl(b.dataset.dl); return; }
        if (b.dataset.algp) { algPag = b.dataset.algp; runMem = null; desenharTudo(); return; }
        if (b.closest('.bc-missao') && missao) {
            const k = b.dataset.missao;
            if (b.dataset.acao === 'missoes') { listaMissoes(); return; }
            if (k === 'dica') missao.dicas++;
            if (k === 'recolher') missao.aberta = false;
            if (k === 'abrir') missao.aberta = true;
            if (k === 'sair') { missao = null; desenharTudo(); return; }
            if (b.dataset.resp !== undefined && missao.resposta === null) {
                missao.resposta = Number(b.dataset.resp);
                const t = progresso(); const acertou = missao.resposta === missao.def.pergunta.certa;
                t[missao.def.id] = { feita: true, acertou: (t[missao.def.id] && t[missao.def.id].acertou) || acertou, em: diaLocal() }; registrarMissaoFeita(CHAVE_MISSOES, missao.def.id);
                gravar(CHAVE_MISSOES, t);
            }
            desenharMissao(); return;
        }
        const ac = b.dataset.acao;
        if (ac === 'fechar') return fechar();

        if (ac === 'missoes') return listaMissoes();
        if (ac === 'fechar-dialogo') { $('.bc-dialogo').hidden = true; return; }
        if (ac === 'por-proc') { const n = procs.length + 1; let nome = `P${n}`; while (procs.some(p => p.nome === nome)) nome += "'"; procs.push({ nome, cheg: 0, dur: 2, prio: 1 }); run = null; desenharTudo(); return; }
        if (ac === 'executar') return executar();
        if (ac === 'passo') return avancar(false);
        if (ac === 'tudo') return avancar(true);
        if (ac === 'dl-recomecar') { montarSistema(missao && missao.def.modulo === 'dl' ? missao.def.inicio() : DL_LIVRE); desenharTudo(); return; }
        if (ac === 'recomecar' && modulo === 'mem') { if (runMem) { runMem = { ...runMem, mostrados: 0, passoAPasso: true, registrado: false }; avancarMem(false); } return; }
        if (ac === 'recomecar') { if (run) { run = { ...run, mostrados: 0, passoAPasso: true, registrado: false }; avancar(false); } return; }
    });
    const tecla = (ev) => {
        if (ev.key === 'Escape') { if (!$('.bc-dialogo').hidden) { $('.bc-dialogo').hidden = true; return; } fechar(); return; }
        if (ev.key === 'ArrowRight' && (modulo === 'mem' ? runMem : run) && !ev.target.closest('input')) { ev.preventDefault(); avancar(false); }
    };
    document.addEventListener('keydown', tecla);
    function fechar() { salvarAtual(); document.removeEventListener('keydown', tecla); document.body.classList.remove('modo-bancada'); el.remove(); }

    if (!Object.keys(progresso()).length && !salvo) iniciarMissao(MISSOES_SO[0]); // primeira visita: tutorial
    else desenharTudo();
}
