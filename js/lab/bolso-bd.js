// ============================================================
// js/lab/bolso-bd.js - Missões de bolso de Banco de Dados (celular, só toques, offline) - FocoPro, 30/11/2026
// ============================================================
// Mesmo fluxo das missões de Redes: 1) Investigar (botões que rodam SQL de verdade no SQLite do aparelho)
// 2) Causa 3) Consertar (o app roda a consulta corrigida e COMPARA o resultado com o esperado) 4) Explicar em 3 linhas.
// Usado por js/lab/bolso.js (mesma tela, mesmas classes bo-*). Progresso: focopro_lab_bolso_bd_missoes (entra no backup).

import { esc } from '../ui.js';
import { rodarBase, traduzirErro } from '../laboratorio-sql.js';
import { BASE_MERCADINHO, CAPITULO_BD, MISSOES_BD } from './bolso-bd-missoes.js';
import { registrarMissaoFeita } from '../lab-feitas.js';

const CHAVE = 'focopro_lab_bolso_bd_missoes';
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } };
const gravar = v => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) { /* sem espaço */ } };

function ordemFixa(n, semente) {
    let h = 0; for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
}
const celula = v => v === null || v === undefined ? '<i>NULL</i>' : esc(String(v));
function tabela(r) {
    if (!r) return '';
    if (r.erro) return `<p class="bo-aviso">${esc(r.erro)}</p>`;
    if (!r.columns) return '<p class="bo-vazio">A consulta não devolveu linhas (resultado vazio).</p>';
    return `<div class="bo-tab-rolar"><table class="bo-tab"><thead><tr>${r.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.values.map(l => `<tr>${l.map(v => `<td>${celula(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="bo-cap-sub">${r.values.length} linha(s)</p>`;
}
async function consultar(sql) {
    try { const res = await rodarBase(BASE_MERCADINHO, sql); return res[0] ? { columns: res[0].columns, values: res[0].values } : { vazio: true }; }
    catch (e) { return { erro: traduzirErro(e && e.message, sql) }; }
}
const igual = (r, esperado) => !!r && !r.erro && JSON.stringify(r.values || []) === JSON.stringify(esperado);

export function criarBD() {
    let m = null, fase = 'investigar', passos = 0, errosDiag = 0, errosFix = 0, tentouDiag = new Set(), tentouFix = new Set(), saida = null, ultimo = null, msgFix = null, ocupado = false;

    const progresso = () => ler();
    const feitas = () => MISSOES_BD.filter(x => ler()[x.id]).length;
    function iniciar(id) {
        m = MISSOES_BD.find(x => x.id === id); fase = 'investigar'; passos = 0; errosDiag = 0; errosFix = 0; tentouDiag = new Set(); tentouFix = new Set(); saida = null; ultimo = null; msgFix = null; ocupado = false;
    }
    function secaoMapa() {
        const prog = ler(); const lista = MISSOES_BD;
        return `<section class="bo-cap"><h3>${esc(CAPITULO_BD.titulo)}</h3><p class="bo-cap-sub">${esc(CAPITULO_BD.sub)}</p>
        ${lista.map((x, i) => {
            const p = prog[x.id]; const liberada = i === 0 || prog[lista[i - 1].id] || p;
            return `<button type="button" class="bo-item${p ? ' feita' : ''}" data-bd="abrir" data-id="${x.id}" ${liberada ? '' : 'disabled'}>
                <span class="bo-item-ic">${p ? '✓' : liberada ? '▶' : '🔒'}</span><span class="bo-item-txt">${esc(x.titulo)}${p ? `<small>${p.errosDiag + p.errosFix === 0 ? 'de primeira' : `${p.errosDiag + p.errosFix} erro(s)`} · ${p.passos} consulta(s)</small>` : ''}</span></button>`;
        }).join('')}</section>`;
    }
    function cabecalho() {
        const etapas = [['investigar', 'Investigar'], ['diagnosticar', 'Causa'], ['consertar', 'Consertar'], ['fim', 'Explicar']];
        const i = etapas.findIndex(([k]) => k === fase);
        return `<header class="bo-topo"><button type="button" class="bo-voltar" data-bd="mapa" aria-label="Voltar às missões">‹</button>
            <div class="bo-tit"><p class="bo-faixa">Banco de dados · Cap. 1</p><p class="bo-nome-m">${esc(m.titulo)}</p></div>
            <button type="button" class="bo-x" data-bd="fechar" aria-label="Fechar">✕</button></header>
            <ol class="bo-etapas">${etapas.map(([k, t], j) => `<li class="${j < i ? 'ok' : j === i ? 'agora' : ''}">${t}</li>`).join('')}</ol>`;
    }
    function telaInvestigar() {
        const botoes = [...m.investigar, ['Rodar a consulta do chamado (com defeito)', m.defeito]];
        return `${cabecalho()}<div class="bo-corpo">
            <p class="bo-chamado">📞 ${esc(m.chamado)}</p>
            <p class="bo-rot">🗄️ Mercadinho: o que rodar?</p>
            <div class="bo-cmds">${botoes.map(([rot, sql], i) => `<button type="button" class="bo-cmd" data-bd="rodar" data-i="${i}"><span class="bo-cmd-t">${esc(rot)}</span><code>${esc(sql)}</code></button>`).join('')}</div>
            ${ocupado ? '<p class="bo-cap-sub">Rodando…</p>' : saida ? `<p class="bo-cap-sub"><b>${esc(saida.rot)}</b></p>${tabela(saida.r)}` : ''}
        </div>
        <footer class="bo-rodape"><button type="button" class="bo-principal" data-bd="diagnosticar" ${passos ? '' : 'disabled'}>Já sei a causa →</button></footer>`;
    }
    function telaDiagnosticar() {
        const d = m.diagnostico; const ordem = ordemFixa(d.opcoes.length, m.id + 'd'); const acertou = tentouDiag.has(d.certa);
        return `${cabecalho()}<div class="bo-corpo">
            <p class="bo-pergunta">${esc(d.pergunta)}</p>
            <div class="bo-ops">${ordem.map(i => { const t = tentouDiag.has(i); const cls = t ? (i === d.certa ? ' certa' : ' errada') : '';
                return `<button type="button" class="bo-op${cls}" data-bd="diag" data-i="${i}" ${acertou || t ? 'disabled' : ''}>${esc(d.opcoes[i])}</button>`; }).join('')}</div>
            ${acertou ? `<p class="bo-porque">✓ ${esc(d.porque)}</p>` : tentouDiag.size ? '<p class="bo-aviso">Não é isso. Escolha outra ou volte a investigar: as pistas continuam lá.</p>' : ''}
        </div>
        <footer class="bo-rodape">${acertou ? '<button type="button" class="bo-principal" data-bd="consertar">Consertar →</button>' : '<button type="button" class="bo-sec" data-bd="investigar">‹ Investigar mais</button>'}</footer>`;
    }
    function telaConsertar() {
        const ordem = ordemFixa(m.consertos.length, m.id + 'c');
        return `${cabecalho()}<div class="bo-corpo">
            <p class="bo-pergunta">Qual conserto você aplica? O app roda a consulta corrigida e confere se o resultado é o pedido pelo cliente.</p>
            <div class="bo-ops">${ordem.map(i => `<button type="button" class="bo-op${tentouFix.has(i) ? ' errada' : ''}" data-bd="fix" data-i="${i}" ${tentouFix.has(i) || ocupado ? 'disabled' : ''}>${esc(m.consertos[i].texto)}</button>`).join('')}</div>
            ${ocupado ? '<p class="bo-cap-sub">Testando…</p>' : ''}
            ${msgFix ? `<p class="bo-aviso">✕ Não resolve o chamado. ${esc(msgFix)} O banco voltou ao estado original.</p>${tabela(ultimo)}` : ''}
        </div>`;
    }
    function telaFim() {
        const p = ler()[m.id] || {}; const total = errosDiag + errosFix; const prox = MISSOES_BD[MISSOES_BD.findIndex(x => x.id === m.id) + 1];
        return `${cabecalho()}<div class="bo-corpo">
            <p class="bo-ok">✓ Resolvido! O resultado bateu com o pedido.</p>
            ${tabela(ultimo)}
            <p class="bo-placar">${total === 0 ? '🎯 De primeira' : `${total} erro(s) até acertar`} · ${passos} consulta(s) de investigação</p>
            <p class="bo-licao"><b>Para levar:</b> ${esc(m.licao)}</p>
            <label class="bo-rot" for="bd-explica">Explique com suas palavras (3 linhas: o que viu, a causa, como provou)</label>
            <textarea id="bd-explica" class="bo-explica" rows="4" placeholder="Ex.: a consulta devolvia... a causa era...">${esc(p.explicacao || '')}</textarea>
        </div>
        <footer class="bo-rodape"><button type="button" class="bo-sec" data-bd="mapa">Missões</button>${prox ? `<button type="button" class="bo-principal" data-bd="abrir" data-id="${prox.id}">Próxima →</button>` : ''}</footer>`;
    }
    const html = () => fase === 'investigar' ? telaInvestigar() : fase === 'diagnosticar' ? telaDiagnosticar() : fase === 'consertar' ? telaConsertar() : telaFim();

    function salvarExplicacao(el) {
        const ta = el && el.querySelector('#bd-explica'); if (!ta || !m) return;
        const prog = ler(); if (prog[m.id]) { prog[m.id].explicacao = ta.value.slice(0, 1200); gravar(prog); }
    }
    // Devolve 'mapa' | 'fechar' | 'ok' (quem chama redesenha). Retorna Promise porque rodar SQL é assíncrono.
    async function clique(t, redesenhar) {
        const a = t.dataset.bd;
        if (a === 'mapa' || a === 'fechar') return a;
        if (a === 'abrir') { iniciar(t.dataset.id); return 'ok'; }
        if (a === 'investigar' || a === 'diagnosticar' || a === 'consertar') { fase = a; return 'ok'; }
        if (a === 'diag') { const i = Number(t.dataset.i); tentouDiag.add(i); if (i !== m.diagnostico.certa) errosDiag++; return 'ok'; }
        if (ocupado) return 'ok';
        if (a === 'rodar') {
            const [rot, sql] = [...m.investigar, ['Consulta do chamado (com defeito)', m.defeito]][Number(t.dataset.i)];
            ocupado = true; redesenhar();
            const r = await consultar(sql); ocupado = false; passos++; saida = { rot, r }; return 'ok';
        }
        if (a === 'fix') {
            const i = Number(t.dataset.i); const c = m.consertos[i];
            ocupado = true; redesenhar();
            const r = await consultar(c.sql); ocupado = false; ultimo = r;
            if (igual(r, m.esperado)) { msgFix = null; fase = 'fim'; const prog = ler(); prog[m.id] = { feita: true, em: new Date().toISOString(), passos, errosDiag, errosFix, explicacao: (prog[m.id] && prog[m.id].explicacao) || '' }; gravar(prog); registrarMissaoFeita(CHAVE, m.id); }
            else { errosFix++; tentouFix.add(i); msgFix = c.porque || (r && r.erro) || 'O resultado não é o pedido.'; }
            return 'ok';
        }
        return 'ok';
    }
    return { secaoMapa, html, clique, iniciar, salvarExplicacao, feitas, total: MISSOES_BD.length, progresso };
}
