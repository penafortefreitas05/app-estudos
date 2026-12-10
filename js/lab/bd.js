// ============================================================
// js/lab/bd.js - Laboratório de Banco de Dados: consultas SQL com chamados (FocoPro, 29/11/2026)
// ============================================================
// Tela cheia irmã das bancadas de Redes e de SO. SQL de verdade (SQLite via sql.js, o mesmo motor do
// Laboratório SQL das questões). O banco "Empresa" é recriado a cada execução e os comandos que mudam
// o banco (INSERT, UPDATE, DELETE, BEGIN, COMMIT, ROLLBACK...) ficam num histórico que é refeito antes
// do próximo comando: assim o aluno trabalha como num banco de verdade e pode recomeçar quando quiser.

import { icone } from '../icones.js';
import { esc } from '../ui.js';
import { rodarLab, tabelasLab, traduzirErro } from '../laboratorio-sql.js';
import { MISSOES_BD, MISSOES_TX, MISSOES_NF, PROBLEMAS_NF } from './bd-missoes.js';
import { conferirTudo } from './normalizacao.js';
import * as TX from './transacoes.js';

const TODAS = [...MISSOES_BD, ...MISSOES_TX, ...MISSOES_NF];
const TX_LIVRE = { T1: [{ tipo: 'ler' }, { tipo: 'escrever', delta: 10 }, { tipo: 'commit' }], T2: [{ tipo: 'ler' }, { tipo: 'escrever', delta: 20 }, { tipo: 'commit' }] };
import { irPara, BOTOES_LAB } from './navegar.js';
import { diaLocal, registrarMissaoFeita } from '../lab-feitas.js';

const CHAVE_MISSOES = 'focopro_lab_bd_missoes';
const LIMITE = 60;
const ler = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? padrao : v; } catch (e) { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
const MUDA = /^\s*(insert|update|delete|create|drop|alter|begin|commit|end|rollback|replace|savepoint|release)\b/i;

// Separa comandos por ';' fora de aspas
function comandos(sql) {
    const out = []; let atual = '', aspas = null;
    for (const ch of sql) {
        if (aspas) { atual += ch; if (ch === aspas) aspas = null; continue; }
        if (ch === "'" || ch === '"') { aspas = ch; atual += ch; continue; }
        if (ch === ';') { if (atual.trim()) out.push(atual.trim() + ';'); atual = ''; continue; }
        atual += ch;
    }
    if (atual.trim()) out.push(atual.trim() + ';');
    return out;
}
function numero(v) {
    let t = String(v || '').trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
}

export function abrirLabBD() {
    if (document.querySelector('.bancada')) return;
    let historico = [];
    let missao = null; // { def, execs, acoes, feitos, dicas, resposta, aberta, tabelasVistas }
    let saidaHTML = '', ocupado = false;
    const execsLivres = [];
    // Parte 2 (transações concorrentes)
    let modulo = 'sql', roteiroTx = TX_LIVRE, nivelTx = 'RC', simTx = TX.novaSimulacao(TX_LIVRE, 'RC'), registrouTx = false;
    const reiniciarTx = () => { simTx = TX.novaSimulacao(roteiroTx, nivelTx); registrouTx = false; };
    // Parte 3 (normalização)
    let problemaNf = PROBLEMAS_NF.pedido, tabelasNf = [], resultadoNf = null;
    const reiniciarNf = () => { tabelasNf = [{ nome: problemaNf.nome, attrs: [...problemaNf.attrs], chave: [...problemaNf.chave] }]; resultadoNf = null; };
    reiniciarNf();

    const el = document.createElement('div');
    el.className = 'bancada so bd';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Laboratório: banco de dados');
    el.innerHTML = `
        <header class="bc-topo">
            <div class="bc-titulo"><span class="bc-faixa">Laboratório</span></div>
            ${BOTOES_LAB('bd')}
            <div class="bc-barra"><button type="button" data-acao="missoes" class="bc-destaque">${icone('alvo')}Missões guiadas</button></div>
            <button type="button" class="bc-sair" data-acao="fechar" aria-label="Sair do laboratório">✕</button>
        </header>
        <div class="so-corpo">
            <aside class="so-painel">
                <div class="bc-modo so-modulo" role="group" aria-label="Assunto"><button type="button" data-modulo="sql" title="Consultas SQL">⌨️ SQL</button><button type="button" data-modulo="tx">⇄ Transações</button><button type="button" data-modulo="nf">🧱 Normalização</button></div>
                <div class="bd-painel-nf"></div>
                <div class="bd-painel-tx"></div>
                <div class="bd-painel-sql">
                <p class="bc-rot">Banco: Empresa</p>
                <p class="bc-nota">departamento (id, nome, cidade) · empregado (id, nome, salario, departamento_id, gerente_id, admissao) · projeto (id, nome, departamento_id) · alocacao (empregado_id, projeto_id, horas)</p>
                <button type="button" data-acao="tabelas">▦ Ver tabelas</button>
                <div class="bd-hist"></div>
                <button type="button" data-acao="recomecar">↺ Recomeçar o banco</button>
                <p class="bc-nota">SQLite aqui no aparelho. Termine cada comando com ";". Ctrl+Enter executa.</p>
                </div>
            </aside>
            <section class="so-area">
                <div class="so-palco bd-palco-tx"></div>
                <div class="so-palco bd-palco-nf"></div>
                <div class="so-palco bd-palco-sql">
                    <textarea class="bd-editor" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Comandos SQL"></textarea>
                    <div class="so-ctrl bd-ctrl"><button type="button" class="bc-destaque" data-acao="executar">▶ Executar</button><span class="bc-nota bd-trava" hidden></span></div>
                    <div class="bd-saida" aria-live="polite"></div>
                </div>
                <div class="bc-missao" hidden></div>
                <div class="bc-dialogo" hidden></div>
            </section>
        </div>`;
    document.body.appendChild(el);
    document.body.classList.add('modo-bancada');
    const $ = s => el.querySelector(s);
    const editor = $('.bd-editor');
    editor.value = 'SELECT * FROM empregado;';
    const progresso = () => ler(CHAVE_MISSOES, {});
    const travado = () => !!(missao && missao.def.travar && missao.def.desafios && !missao.def.desafios.every((_, i) => (missao.acoes.desafios || [])[i]));

    function tabelaHTML(r) {
        const linhas = r.values.slice(0, LIMITE);
        return `<div class="so-tab-rolar"><table class="so-tab-res bd-tab"><thead><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
            <tbody>${linhas.map(l => `<tr>${l.map(v => v === null ? '<td class="bd-nulo">NULL</td>' : `<td>${esc(String(typeof v === 'number' ? Math.round(v * 100) / 100 : v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
            <p class="bc-nota">${r.values.length} linha(s)${r.values.length > LIMITE ? ` · mostrando ${LIMITE}` : ''}.</p>`;
    }
    function desenharModulo() {
        el.querySelectorAll('[data-modulo]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modulo === modulo)));
        $('.bd-painel-sql').hidden = $('.bd-palco-sql').hidden = modulo !== 'sql';
        $('.bd-painel-tx').hidden = $('.bd-palco-tx').hidden = modulo !== 'tx';
        $('.bd-painel-nf').hidden = $('.bd-palco-nf').hidden = modulo !== 'nf';
        if (modulo === 'tx') desenharTx();
        if (modulo === 'nf') desenharNf();
    }
    function desenharNf() {
        const p = problemaNf;
        $('.bd-painel-nf').innerHTML = `<p class="bc-rot">Tabela original: ${esc(p.nome)}</p>
            <div class="so-tab-rolar"><table class="so-tab-res bd-tab nf-ex"><thead><tr>${p.attrs.map(a => `<th>${p.chave.includes(a) ? '🔑 ' : ''}${esc(a)}</th>`).join('')}</tr></thead>
            <tbody>${p.exemplo.map(l => `<tr>${l.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
            <p class="bc-rot">Dependências funcionais (quem determina quem)</p>
            <ul class="nf-dfs">${p.dfs.map(d => `<li><b>${esc(d.de.join(', '))}</b> → ${esc(d.para.join(', '))}</li>`).join('')}${(p.multivalorados || []).map(a => `<li><b>${esc(a)}</b>: guarda vários valores (lista)</li>`).join('')}</ul>
            <p class="bc-rot">As regras</p>
            <ul class="nf-regras"><li><b>1FN</b> um valor por célula (sem listas)</li><li><b>2FN</b> nada depende de PARTE da chave</li><li><b>3FN</b> nada depende de quem não é chave</li></ul>`;
        const travaNf = travado();
        const cartao = (t, i) => {
            const r = resultadoNf && resultadoNf.porTabela[i];
            return `<div class="nf-tab">
                <div class="nf-tab-cab"><input data-nf-nome="${i}" value="${esc(t.nome)}" aria-label="Nome da tabela" maxlength="20">${tabelasNf.length > 1 ? `<button type="button" data-nf-tirar="${i}" aria-label="Tirar a tabela">✕</button>` : ''}</div>
                <div class="nf-attrs">${p.attrs.map(a => { const tem = t.attrs.includes(a), ch = t.chave.includes(a);
                    return `<span class="nf-chip${tem ? ' on' : ''}"><button type="button" data-nf-attr="${i}|${a}">${esc(a)}</button>${tem ? `<button type="button" class="nf-key${ch ? ' on' : ''}" data-nf-chave="${i}|${a}" aria-label="Chave: ${esc(a)}">🔑</button>` : ''}</span>`; }).join('')}</div>
                ${r ? `<p class="nf-veredito fn${r.fn}">${r.fn >= 3 && !r.problemas.length ? '✓ 3FN' : `Está na ${r.fn ? r.fn + 'FN' : 'nenhuma forma normal'}`}</p>${r.problemas.map(x => `<p class="bc-nota bc-ruim">${esc(x)}</p>`).join('')}` : ''}
            </div>`;
        };
        const g = resultadoNf;
        $('.bd-palco-nf').innerHTML = `<p class="bc-nota">Toque numa coluna para pôr ou tirar da tabela; toque na 🔑 para marcar a chave primária. Colunas iguais em duas tabelas viram a ligação (chave estrangeira).</p>
            <div class="nf-tabs">${tabelasNf.map(cartao).join('')}</div>
            <div class="so-ctrl"><button type="button" data-acao="nf-nova">+ Nova tabela</button><button type="button" class="bc-destaque" data-acao="nf-conferir"${travaNf ? ' disabled' : ''}>✓ Conferir</button><button type="button" data-acao="nf-recomecar">↺ Começar de novo</button></div>
            ${travaNf ? '<p class="bc-nota">✎ Faça a previsão no cartão primeiro.</p>' : ''}
            ${g ? `<div class="so-agora nf-geral ${g.ok && g.fnMin >= 3 ? 'bom' : 'ruim'}">
                <p>${g.ok && g.fnMin >= 3 ? '✓ <b>Tudo em 3FN</b>, sem perder informação.' : `Forma normal do conjunto: <b>${g.fnMin ? g.fnMin + 'FN' : 'nenhuma'}</b> (vale a pior tabela).`}</p>
                ${g.faltam.length ? `<p class="bc-ruim">Faltam colunas: ${esc(g.faltam.join(', '))}.</p>` : ''}
                ${g.dfsPerdidas.length ? `<p class="bc-ruim">Dependências que ficaram espalhadas (nenhuma tabela tem os dois lados): ${esc(g.dfsPerdidas.join('; '))}.</p>` : ''}
                ${!g.semPerda ? `<p class="bc-ruim">Junção com perda: nenhuma tabela guarda a chave original (${esc(p.chave.join(', '))}). Juntando as tabelas, não dá para voltar à original.</p>` : ''}
            </div>` : ''}`;
    }
    function conferirNf() {
        if (travado()) return;
        resultadoNf = conferirTudo(tabelasNf, problemaNf);
        if (missao) missao.conferencias.push({ r: resultadoNf });
        desenharNf(); desenharMissao();
    }
    function desenharTx() {
        const trava = travado();
        const s = simTx;
        const coluna = t => { const x = s.tx[t]; return `<div class="tx-col"><p class="bc-rot">${t} · <span class="tx-est ${x.estado}">${x.estado === 'ativa' ? (x.esperando ? 'esperando' : 'ativa') : x.estado}</span></p>
            <ol class="tx-ops">${x.ops.map((o, k) => `<li class="${k < x.i ? 'feito' : k === x.i && x.estado === 'ativa' ? 'prox' : ''}">${esc(TX.opTexto(o))}</li>`).join('')}</ol>
            <button type="button" class="bc-destaque" data-tx="${t}"${trava || x.estado !== 'ativa' ? ' disabled' : ''}>▶ Próximo de ${t}</button></div>`; };
        $('.bd-painel-tx').innerHTML = `<p class="bc-rot">Nível de isolamento</p>
            <div class="so-algs">${Object.entries(TX.NIVEIS).map(([k, n]) => `<button type="button" data-nivel="${k}" aria-pressed="${k === nivelTx}"><b>${esc(n.nome)}</b><small>${esc(n.curto)}</small></button>`).join('')}</div>
            <p class="bc-nota">Trocar o nível recomeça a simulação.</p>
            <div class="tx-cols">${coluna('T1')}${coluna('T2')}</div>
            <button type="button" data-acao="tx-recomecar">↺ Recomeçar</button>
            ${trava ? '<p class="bc-nota">✎ Faça a previsão no cartão primeiro.</p>' : ''}`;
        const r = TX.resumo(s);
        const cel = (e, t) => e.t === t ? `<td class="${e.tipo}"><b>${esc(e.op)}</b><br>${esc(e.msg)}</td>` : '<td></td>';
        const info = t => { const x = s.tx[t]; return `<div class="tx-info"><b>${t}</b> leu: <b>${x.lido === null ? '—' : x.lido}</b> · escrita pendente: <b>${x.escreveu === null || x.estado !== 'ativa' ? '—' : x.escreveu}</b>${s.lockX === t ? ' · 🔒 escrita' : ''}${s.lockS.includes(t) ? ' · 🔐 leitura' : ''}</div>`; };
        $('.bd-palco-tx').innerHTML = `
            <div class="tx-topo"><div class="tx-saldo"><small>Saldo confirmado no banco</small><b>${s.confirmado}</b></div><div>${info('T1')}${info('T2')}<p class="bc-nota">Nível: <b>${esc(TX.NIVEIS[s.nivel].nome)}</b></p></div></div>
            <p class="bc-rot">Linha do tempo (o escalonamento)</p>
            ${s.log.length ? `<div class="so-tab-rolar"><table class="so-tab-res tx-linha"><thead><tr><th>#</th><th>T1</th><th>T2</th></tr></thead><tbody>${s.log.map((e, k) => `<tr><td>${k + 1}</td>${cel(e, 'T1')}${cel(e, 'T2')}</tr>`).join('')}</tbody></table></div>` : '<p class="bc-nota">Toque em "Próximo de T1" ou "Próximo de T2" à esquerda. Você escolhe a ordem.</p>'}
            ${r.terminou ? `<div class="so-agora tx-res ${r.perdida ? 'ruim' : 'bom'}"><p>Saldo final <b>${r.final}</b> · esperado pelas transações confirmadas <b>${r.esperado}</b>.</p>
                ${r.perdida ? '<p class="bc-ruim">⚠ Atualização perdida: um depósito confirmado sumiu.</p>' : '<p class="bc-bom">✓ Nenhum depósito confirmado se perdeu.</p>'}
                ${r.leituraSuja ? '<p class="bc-ruim">⚠ Houve leitura suja: alguém leu um valor que não estava confirmado.</p>' : ''}
                ${r.naoRepetivel ? '<p class="bc-ruim">⚠ Leitura não repetível: a mesma transação leu o saldo duas vezes e achou valores diferentes.</p>' : ''}
                ${r.deadlock ? '<p>Houve deadlock: o SGBD desfez a vítima. Na vida real ela seria repetida.</p>' : ''}</div>` : ''}`;
    }
    function passoTx(t) {
        if (travado()) return;
        TX.passo(simTx, t);
        const r = TX.resumo(simTx);
        if (r.terminou && !registrouTx && missao) {
            registrouTx = true;
            const t2 = simTx.tx.T2.leituras;
            missao.sims.push({ nivel: simTx.nivel, r, t2leu: t2.length ? t2[0] : null, houveEspera: simTx.log.some(e => e.tipo === 'espera') });
        }
        desenharTx(); desenharMissao();
    }
    function desenharLado() {
        $('.bd-hist').innerHTML = historico.length
            ? `<p class="bc-rot">Mudanças no banco (refeitas a cada execução)</p><ol class="so-passos bd-lista">${historico.map(c => `<li><code>${esc(c.length > 70 ? c.slice(0, 70) + '…' : c)}</code></li>`).join('')}</ol>`
            : '<p class="bc-nota">Banco original: nenhuma mudança ainda.</p>';
        const trava = travado();
        el.querySelector('[data-acao="executar"]').disabled = trava;
        $('.bd-trava').hidden = !trava;
        $('.bd-trava').textContent = trava ? '✎ Faça a previsão no cartão primeiro.' : '';
    }
    function desenharSaida() { $('.bd-saida').innerHTML = saidaHTML; }

    async function executarSql() {
        if (ocupado || travado()) return;
        const sql = editor.value;
        if (!sql.trim()) return;
        ocupado = true;
        saidaHTML = '<p class="bc-nota">Executando… (na primeira vez o motor SQL demora alguns segundos para carregar)</p>'; desenharSaida();
        const registro = { sql, results: [], erro: null, estado: [] };
        try {
            const r = await rodarLab(historico, sql);
            registro.results = r.results; registro.estado = r.estado;
            historico.push(...comandos(sql).filter(c => MUDA.test(c)));
            const mudou = comandos(sql).some(c => MUDA.test(c));
            saidaHTML = (r.results.length ? r.results.map(tabelaHTML).join('') : '')
                + (mudou ? `<p class="bd-ok">✓ Banco alterado. A mudança ficou no histórico à esquerda.${historico.some(c => /^\s*begin\b/i.test(c)) ? ' (Atenção a transações abertas: sem COMMIT, nada está confirmado.)' : ''}</p>` : '')
                + (!r.results.length && !mudou ? '<p class="bd-ok">✓ Executado, sem linhas de resultado.</p>' : '');
        } catch (e) {
            registro.erro = e.message;
            saidaHTML = `<p class="bd-erro">✕ ${esc(traduzirErro(e.message, sql))}</p>`;
        }
        (missao ? missao.execs : execsLivres).push(registro);
        ocupado = false;
        desenharSaida(); desenharLado(); desenharMissao();
    }
    async function verTabelas() {
        saidaHTML = '<p class="bc-nota">Carregando as tabelas…</p>'; desenharSaida();
        try {
            const ts = await tabelasLab(historico);
            saidaHTML = ts.map(t => `<p class="bc-rot bd-titulo">${esc(t.titulo)}</p>${tabelaHTML(t)}`).join('');
            if (missao) missao.tabelasVistas = true;
        } catch (e) { saidaHTML = `<p class="bd-erro">✕ ${esc(traduzirErro(e.message, ''))}</p>`; }
        desenharSaida(); desenharMissao();
    }

    // ---------- missões ----------
    function ordemOpcoes(d) {
        let h = 0; for (const ch of d.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const idx = d.pergunta.opcoes.map((_, i) => i);
        for (let i = idx.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
        return idx;
    }
    function avaliar() {
        const ctx = { tabelasVistas: missao.tabelasVistas, execs: missao.execs, historico, sims: missao.sims, conferencias: missao.conferencias, tabelas: tabelasNf, desafios: missao.acoes.desafios || [] };
        return missao.def.objetivos.map((o, i) => {
            if (o.fixo && missao.feitos.has(i)) return true;
            let ok = false; try { ok = !!o.ok(ctx); } catch (e) { ok = false; }
            if (ok && o.fixo) missao.feitos.add(i);
            return ok;
        });
    }
    function iniciarMissao(def) {
        missao = { def, execs: [], sims: [], conferencias: [], acoes: {}, feitos: new Set(), dicas: 0, resposta: null, aberta: true, tabelasVistas: false };
        modulo = ['tx', 'nf'].includes(def.modulo) ? def.modulo : 'sql';
        if (modulo === 'nf') { problemaNf = PROBLEMAS_NF[def.problema]; reiniciarNf(); }
        if (modulo === 'tx') { const ini = def.inicio(); roteiroTx = ini.roteiro; nivelTx = ini.nivel; reiniciarTx(); }
        historico = [...(def.historicoInicial || [])];
        editor.value = def.inicial || '';
        saidaHTML = ''; $('.bc-dialogo').hidden = true;
        desenharSaida(); desenharLado(); desenharModulo(); desenharMissao();
    }
    function painelDesafio(d) {
        if (!d.desafios) return '';
        const feitos = missao.acoes.desafios || [];
        const i = d.desafios.findIndex((_, k) => !feitos[k]);
        if (i < 0) return `<p class="bc-bom bc-desafio-ok">✓ Previsão certa.</p>${missao.acoes.msg ? `<p class="bc-nota bc-bom">${esc(missao.acoes.msg)}</p>` : ''}`;
        const ds = d.desafios[i];
        return `<form class="bc-desafio" data-desafio="${i}"><p class="bc-rot">✎ ${esc(ds.titulo)}</p>
            <div class="bc-desafio-campos">${ds.campos.map((c, k) => `<label>${esc(c.rotulo)}<input name="c${k}" autocomplete="off" inputmode="decimal" value="${esc((missao.acoes.rascunho || {})[`${i}-${k}`] || '')}"></label>`).join('')}</div>
            <button>Conferir</button>${missao.acoes.msg ? `<p class="bc-nota ${missao.acoes.msgOk ? 'bc-bom' : 'bc-ruim'}">${esc(missao.acoes.msg)}</p>` : ''}</form>`;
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
        const tipo = m => m.tipo === 'chamado' ? 'Chamado: ache o erro na consulta e conserte' : m.tipo === 'tutorial' ? 'Tutorial: primeiras consultas' : 'Preveja antes de executar';
        const d = $('.bc-dialogo');
        d.innerHTML = `<div class="bc-caixa bc-caixa-larga"><div class="bc-caixa-topo"><p class="bc-rot">Missões · Banco de Dados</p><button type="button" class="bc-x" data-acao="fechar-dialogo" aria-label="Fechar a lista de missões">✕ Fechar</button></div>
            ${TODAS.map((m, i) => { const g = m.grupo !== grupo ? `<p class="bc-grupo">${esc((grupo = m.grupo))}</p>` : '';
                return `${g}<button type="button" class="bc-missao-item" data-iniciar="${i}"><span>${feitas[m.id] ? '✓' : '○'}</span><span><b>${esc(m.titulo)}</b><small>${tipo(m)}</small></span></button>`; }).join('')}
            <p class="bc-nota">Banco de Dados: consultas, transações e normalização.</p>
            <button type="button" data-acao="fechar-dialogo">Fechar</button></div>`;
        d.hidden = false;
    }

    // ---------- eventos ----------
    el.addEventListener('change', (ev) => { const i = ev.target.dataset.nfNome; if (i !== undefined) { tabelasNf[Number(i)].nome = ev.target.value.trim().slice(0, 20) || `Tabela${Number(i) + 1}`; } });
    el.addEventListener('submit', (ev) => {
        const f = ev.target.closest('.bc-desafio'); if (!f || !missao) return;
        ev.preventDefault();
        const i = Number(f.dataset.desafio); const ds = missao.def.desafios[i];
        const ac = missao.acoes; ac.rascunho = ac.rascunho || {};
        const certos = ds.campos.map((c, k) => { const v = f.elements[`c${k}`].value; ac.rascunho[`${i}-${k}`] = v; return Math.abs(numero(v) - numero(c.certo)) < 0.006; });
        if (certos.every(Boolean)) { ac.desafios = ac.desafios || []; ac.desafios[i] = true; ac.msg = ds.msg || 'Certo!'; ac.msgOk = true; }
        else { ac.msg = `Ainda não: ${certos.filter(x => !x).length} de ${certos.length} campo(s) errado(s). Olhe as tabelas e refaça.`; ac.msgOk = false; }
        desenharLado(); if (modulo === 'tx') desenharTx(); if (modulo === 'nf') desenharNf(); desenharMissao();
    });
    el.addEventListener('click', (ev) => {
        const b = ev.target.closest('button'); if (!b || b.closest('.bc-desafio')) return;
        if (b.dataset.iniciar !== undefined) { iniciarMissao(TODAS[Number(b.dataset.iniciar)]); return; }
        if (b.dataset.modulo) { modulo = b.dataset.modulo; desenharModulo(); return; }
        if (b.dataset.nivel) { nivelTx = b.dataset.nivel; reiniciarTx(); desenharTx(); desenharMissao(); return; }
        if (b.dataset.tx) { passoTx(b.dataset.tx); return; }
        if (b.dataset.nfAttr) { const [i, a] = b.dataset.nfAttr.split('|'); const t = tabelasNf[Number(i)]; if (t.attrs.includes(a)) { t.attrs = t.attrs.filter(x => x !== a); t.chave = t.chave.filter(x => x !== a); } else t.attrs = problemaNf.attrs.filter(x => x === a || t.attrs.includes(x)); resultadoNf = null; desenharNf(); return; }
        if (b.dataset.nfChave) { const [i, a] = b.dataset.nfChave.split('|'); const t = tabelasNf[Number(i)]; t.chave = t.chave.includes(a) ? t.chave.filter(x => x !== a) : problemaNf.attrs.filter(x => x === a || t.chave.includes(x)); resultadoNf = null; desenharNf(); return; }
        if (b.dataset.nfTirar !== undefined) { tabelasNf.splice(Number(b.dataset.nfTirar), 1); resultadoNf = null; desenharNf(); return; }
        if (b.dataset.ir) { const destino = b.dataset.ir; fechar(); irPara(destino); return; }
        if (b.closest('.bc-missao') && missao) {
            const k = b.dataset.missao;
            if (b.dataset.acao === 'missoes') { listaMissoes(); return; }
            if (k === 'dica') missao.dicas++;
            if (k === 'recolher') missao.aberta = false;
            if (k === 'abrir') missao.aberta = true;
            if (k === 'sair') { missao = null; desenharLado(); desenharMissao(); return; }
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
        if (ac === 'executar') return executarSql();
        if (ac === 'tabelas') return verTabelas();
        if (ac === 'tx-recomecar') { reiniciarTx(); desenharTx(); return; }
        if (ac === 'nf-nova') { if (tabelasNf.length < 6) tabelasNf.push({ nome: `Tabela${tabelasNf.length + 1}`, attrs: [], chave: [] }); resultadoNf = null; desenharNf(); return; }
        if (ac === 'nf-conferir') return conferirNf();
        if (ac === 'nf-recomecar') { reiniciarNf(); desenharNf(); return; }
        if (ac === 'recomecar') { historico = missao ? [...(missao.def.historicoInicial || [])] : []; saidaHTML = '<p class="bc-nota">Banco de volta ao começo.</p>'; desenharSaida(); desenharLado(); desenharMissao(); }
    });
    editor.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); executarSql(); } });
    const tecla = (ev) => { if (ev.key === 'Escape') { if (!$('.bc-dialogo').hidden) { $('.bc-dialogo').hidden = true; return; } fechar(); } };
    document.addEventListener('keydown', tecla);
    function fechar() { document.removeEventListener('keydown', tecla); document.body.classList.remove('modo-bancada'); el.remove(); }

    if (!Object.keys(progresso()).length) iniciarMissao(MISSOES_BD[0]); // primeira visita: tutorial
    else { desenharLado(); desenharSaida(); desenharModulo(); }
}
