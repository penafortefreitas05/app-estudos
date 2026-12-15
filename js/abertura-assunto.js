// ============================================================
// js/abertura-assunto.js - Aprender 4.0, parte 1: a abertura do assunto (v286, 15/12/2026)
// ============================================================
// Pedido do Nathan (14/12): "transformar o Aprender realmente no ambiente de aprender". Os cartões sozinhos
// eram pouco informativos para quem pega o assunto do zero. Modelo escolhido no canvas: D1 (mistura B + A).
// Antes dos cartões, uma tela com: o assunto em 1 minuto, o esquema (quando o assunto tem), as confusões que a
// banca usa, os cartões com o estado de cada um e os números dele (questões feitas, acerto, peso na prova).
//
// De onde vem o conteúdo, do mais rico ao mais simples:
//   data/aprender-assuntos.json  minuto + esquema + confusões, escritos para o assunto (o primeiro: Dir. Adm.)
//   data/resumos-assunto.json    resumo, não confundir, palavras-chave e pegadinha (105 assuntos; não tinha tela)
//   os próprios cartões          a lista de conceitos em uma linha e as confusões do "não confundir"
// Funciona offline (os dois arquivos estão no pré-cache). O código monta; nada aqui é escrito por IA.
import { icone } from './icones.js';
import { esc, plural } from './util.js';
import { estadoDoCartao, lerMemoria } from './memoria-cartoes.js';
import { lerCache, montarDias } from './relatorios.js';
import { lerRetratos } from './retrato.js';
import { calcularEquilibrio, razaoTexto } from './equilibrio.js';
import { MODELOS } from './modelo-prova.js';
import { marcarEstudado, abrirEstudo } from './assuntos-estudados.js';

const chave = (m, a) => `${m}|${a}`;
let conteudo = null;

async function lerJson(url) {
    try { const r = await fetch(url, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}

/** Mapa "materia|assunto" -> { minuto, esquema, confusoes, resumo, naoConfundir, palavras, pegadinha } */
export async function carregarConteudoAssuntos() {
    if (conteudo) return conteudo;
    const [proprio, resumos] = await Promise.all([lerJson('./data/aprender-assuntos.json'), lerJson('./data/resumos-assunto.json')]);
    const mapa = new Map();
    (Array.isArray(resumos) ? resumos : []).forEach((r) => {
        if (!r || !r.materia || !r.assunto) return;
        mapa.set(chave(r.materia, r.assunto), { resumo: r.resumo || '', naoConfundir: r.nao_confundir || [], palavras: r.palavras_chave || '', pegadinha: r.pegadinha || '' });
    });
    ((proprio && proprio.assuntos) || []).forEach((x) => {
        if (!x || !x.materia || !x.assunto) return;
        const k = chave(x.materia, x.assunto);
        mapa.set(k, { ...(mapa.get(k) || {}), minuto: x.minuto || '', esquema: x.esquema || null, confusoes: x.confusoes || [] });
    });
    if (proprio || resumos) conteudo = mapa;   // sem nenhum dos dois (offline na primeira vez): tenta de novo depois
    return mapa;
}

// A frase central do resumo do cartão (sem o "Exemplo: ...")
export function fraseCentral(texto) {
    const t = String(texto || '');
    const m = t.match(/\s(Exemplo:|Ex\.:)/);
    return (m ? t.slice(0, m.index) : t).trim();
}

/**
 * Monta os dados da abertura (puro). a: { materia, assunto, cartoes }; c: conteúdo do assunto (pode ser undefined);
 * numeros: { total, feitas, respostas, certas } | null; eq: item do equilíbrio da matéria | null.
 */
export function montarAbertura(a, c = {}, { numeros = null, eq = null, memoria = {} } = {}) {
    c = c || {};
    const cartoes = (a.cartoes || []).filter((x) => x && x.id && x.tipo !== 'comparar');
    const lista = cartoes.map((x) => ({ id: x.id, conceito: x.conceito, linha: fraseCentral(x.resumo), estado: estadoDoCartao(x.id, memoria) }));
    // confusões: as escritas para o assunto; senão as do resumo do assunto; senão as dos cartões (sem repetir par)
    let confusoes = (c.confusoes || []).map((x) => ({ a: x.a, b: x.b, dif: x.dif }));
    if (!confusoes.length && (c.naoConfundir || []).length) {
        confusoes = c.naoConfundir.map((x) => ({ a: x.conceito, b: '', dif: x.faz || x.diferenca || '' }));
    }
    if (!confusoes.length) {
        const vistos = new Set();
        cartoes.forEach((x) => (x.nao_confundir || []).forEach((n) => {
            const par = [x.conceito, n.conceito].map((s) => String(s).toLowerCase()).sort().join('|');
            if (vistos.has(par)) return;
            vistos.add(par);
            confusoes.push({ a: x.conceito, b: n.conceito, dif: n.diferenca || '' });
        }));
    }
    const esquema = c.esquema && Array.isArray(c.esquema.partes) && c.esquema.partes.some((p) => p && (p.blocos || []).length) ? c.esquema : null;
    const firmes = lista.filter((x) => x.estado === 'firme').length;
    return {
        materia: a.materia, assunto: a.assunto,
        minuto: c.minuto || c.resumo || '',
        esquema,
        conceitos: esquema ? [] : lista,   // sem esquema, a lista de conceitos em uma linha faz o papel do mapa
        confusoes: confusoes.slice(0, 4),
        palavras: c.palavras || '', pegadinha: c.pegadinha || '',
        cartoes: lista, firmes, numeros, eq,
    };
}

const COR = { indigo: 'ab-cor-indigo', verde: 'ab-cor-verde', ambar: 'ab-cor-ambar' };
const ESTADO = { novo: ['ab-dot-novo', 'ainda não lido'], aprendendo: ['ab-dot-aprendendo', 'aprendendo'], firme: ['ab-dot-firme', 'firme'] };

function htmlEsquema(e) {
    return `<section class="ab-sec ab-esquema" aria-label="Esquema do assunto">${e.partes.map((p) => {
        if (p.ligacao) return `<p class="ab-ligacao"><span></span>${esc(p.ligacao)} ↓<span></span></p>`;
        const blocos = (p.blocos || []).slice(0, 6);
        return `<div class="ab-parte ${COR[p.cor] || COR.indigo}">
            <div class="ab-parte-cab"><h3 class="ab-h">${esc(p.titulo || '')}${p.sigla ? ` <span class="ab-sigla">${esc(p.sigla)}</span>` : ''}</h3>${p.fonte ? `<span class="ab-fonte">${esc(p.fonte)}</span>` : ''}</div>
            <div class="ab-blocos" style="--n:${blocos.length}">${blocos.map((b) => `<div class="ab-bloco">${b.sigla ? `<b>${esc(b.sigla)}</b>` : ''}<span class="ab-bloco-nome">${esc(b.nome || '')}</span>${b.dica ? `<span class="ab-bloco-dica">${esc(b.dica)}</span>` : ''}</div>`).join('')}</div>
            ${p.nota ? `<p class="ab-nota">${esc(p.nota)}</p>` : ''}
        </div>`;
    }).join('')}</section>`;
}

function htmlNumeros(d) {
    const n = d.numeros, linhas = [];
    if (n && n.total) {
        const nunca = Math.max(0, n.total - n.feitas);
        linhas.push(`<li><b>${plural(n.total, 'questão', 'questões')}</b> no banco · ${nunca ? `<span class="ab-aviso">${nunca} que você nunca fez</span>` : 'você já fez todas'}</li>`);
        if (n.respostas) {
            const pct = Math.round((n.certas * 100) / n.respostas);
            const repete = n.respostas >= 8 && n.feitas < n.total && n.respostas >= n.feitas * 2;
            linhas.push(`<li><b>${pct}%</b> em ${plural(n.respostas, 'resposta', 'respostas')}${repete ? `<br><span class="ab-aviso">Só ${n.feitas} de ${n.total} questões: parte do acerto vem de repetir.</span>` : ''}</li>`);
        }
    } else linhas.push('<li>Ainda sem questões deste assunto no banco.</li>');
    if (d.eq) {
        const f = { atrasada: ['ab-atrasada', 'atrasada'], ritmo: ['ab-ritmo', 'no ritmo'], adiantada: ['ab-adiantada', 'adiantada'] }[d.eq.faixa] || ['', ''];
        linhas.push(`<li>Peso na prova: <b>${Math.round(d.eq.peso * 100)}%</b>${d.eq.semBase ? '' : ` · <span class="${f[0]}">${f[1]} (${razaoTexto(d.eq.razao)})</span>`}</li>`);
    }
    return `<ul class="ab-lista">${linhas.join('')}</ul>`;
}

export function htmlAbertura(d, { podePraticar = false, video = null, trilha = false } = {}) {
    const conceitos = d.conceitos.length ? `<section class="ab-sec" aria-labelledby="ab-h-conc">
        <h3 id="ab-h-conc" class="ab-h">Os conceitos em uma linha</h3>
        <ol class="ab-conceitos">${d.conceitos.map((x) => `<li><b>${esc(x.conceito)}</b><span>${esc(x.linha)}</span></li>`).join('')}</ol></section>` : '';
    const confusoes = d.confusoes.length ? `<section class="ab-sec" aria-labelledby="ab-h-conf">
        <h3 id="ab-h-conf" class="ab-h">${d.confusoes.length === 1 ? 'A confusão' : `As ${d.confusoes.length} confusões`} que a banca usa</h3>
        <div class="ab-confusoes" style="--n:${d.confusoes.length === 4 ? 2 : d.confusoes.length}">${d.confusoes.map((x) => `<p><b>${esc(x.a)}${x.b ? ` × ${esc(x.b)}` : ''}:</b> ${esc(x.dif)}</p>`).join('')}</div></section>` : '';
    const prova = d.palavras || d.pegadinha ? `<section class="ab-sec" aria-labelledby="ab-h-prova">
        <h3 id="ab-h-prova" class="ab-h">Na prova</h3>
        ${d.palavras ? `<p class="ab-txt"><b>Palavras que dão a resposta:</b> ${esc(d.palavras)}</p>` : ''}
        ${d.pegadinha ? `<p class="ab-txt ab-peg"><b>Pegadinha:</b> ${esc(d.pegadinha)}</p>` : ''}</section>` : '';
    const n = d.cartoes.length;
    return `
        <header class="ab-topo">
            <div>${trilha
                ? `<nav class="ab-trilha" aria-label="Você está em"><button type="button" class="ab-trilha-btn" data-ab="trilha" data-nivel="inicio">Aprender</button><span aria-hidden="true">›</span><button type="button" class="ab-trilha-btn" data-ab="trilha" data-nivel="materia">${esc(d.materia)}</button></nav>`
                : `<p class="ab-olho">${icone('livro')}Aprender · ${esc(d.materia)}</p>`}<h2 id="ab-titulo" class="ab-titulo">${esc(d.assunto)}</h2></div>
            <button type="button" class="ab-fechar" data-ab="fechar" aria-label="Fechar">${icone('fechar')}</button>
        </header>
        <div class="ab-corpo">
            <main class="ab-principal">
                ${d.minuto ? `<section class="ab-sec" aria-labelledby="ab-h-min"><h3 id="ab-h-min" class="ab-h ab-h-acento">Em 1 minuto</h3><p class="ab-minuto">${esc(d.minuto)}</p></section>` : ''}
                ${d.esquema ? htmlEsquema(d.esquema) : conceitos}
                ${confusoes}
                ${prova}
            </main>
            <aside class="ab-lado">
                <section class="ab-sec" aria-labelledby="ab-h-cart">
                    <h3 id="ab-h-cart" class="ab-h">${n === 1 ? 'O cartão' : `Os ${n} cartões`}</h3>
                    <ul class="ab-cartoes">${d.cartoes.map((x) => `<li><span class="ab-dot ${ESTADO[x.estado][0]}" aria-hidden="true"></span><span>${esc(x.conceito)}</span><span class="ab-sr">${ESTADO[x.estado][1]}</span></li>`).join('')}</ul>
                    <p class="ab-legenda">${d.firmes ? `${d.firmes} de ${n} firmes · ` : ''}<span class="ab-dot ab-dot-aprendendo" aria-hidden="true"></span> aprendendo · <span class="ab-dot ab-dot-firme" aria-hidden="true"></span> firme</p>
                </section>
                <section class="ab-sec" aria-labelledby="ab-h-num"><h3 id="ab-h-num" class="ab-h">Neste assunto</h3>${htmlNumeros(d)}</section>
                <div class="ab-acoes">
                    <button type="button" class="ab-btn ab-btn-principal" data-ab="cartoes">${video ? 'Ver o vídeo e os cartões' : `Começar ${n === 1 ? 'o cartão' : `os ${n} cartões`}`}</button>
                    ${podePraticar ? '<button type="button" class="ab-btn" data-ab="questoes">Já sei: ir direto às questões</button>' : ''}
                </div>
            </aside>
        </div>`;
}

function equilibrioDa(materia) {
    try {
        const eq = calcularEquilibrio({ dias: montarDias(lerCache(null), lerRetratos()), pesos: MODELOS.ti.pesos });
        const m = eq.materias.find((x) => x.materia === materia);
        return m ? { ...m, semBase: eq.semBase } : null;
    } catch (e) { return null; }
}

/**
 * Abre a abertura por cima do Aprender. a: { materia, assunto, cartoes }.
 * op: { numeros, podePraticar, video, aoCartoes(dados), aoQuestoes(), aoFechar(), aoTrilha('inicio'|'materia') }
 */
export async function abrirAbertura(a, op = {}) {
    if (document.querySelector('.ab-tela')) return;
    const mapa = await carregarConteudoAssuntos();
    const d = montarAbertura(a, mapa.get(chave(a.materia, a.assunto)), { numeros: op.numeros || null, eq: equilibrioDa(a.materia), memoria: lerMemoria() });
    const focoAntes = document.activeElement;
    const el = document.createElement('div');
    el.className = 'ab-tela';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'ab-titulo');
    el.innerHTML = htmlAbertura(d, { podePraticar: Boolean(op.podePraticar), video: op.video || null, trilha: typeof op.aoTrilha === 'function' });
    let fechada = false;
    const fechar = (depois) => {
        if (fechada) return;
        fechada = true;
        document.removeEventListener('keydown', aoTeclar, true);
        el.remove();
        if (typeof depois === 'function') depois();
        else { if (typeof op.aoFechar === 'function') op.aoFechar(); if (focoAntes && focoAntes.focus && document.contains(focoAntes)) focoAntes.focus({ preventScroll: true }); }
    };
    const aoTeclar = (e) => { if (e.key === 'Escape' && document.querySelector('.ab-tela') === el && !document.querySelector('.leitura')) { e.preventDefault(); e.stopPropagation(); fechar(); } };
    el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ab]');
        if (!b) return;
        if (b.dataset.ab === 'fechar') return fechar();
        // v290 (pedido dele): ABRIR os cartões não conta como estudado; fica aberto e o Bloco pergunta no fim.
        // "Já sei: ir direto às questões" é ele dizendo que já estudou: conta na hora.
        if (b.dataset.ab === 'cartoes') { abrirEstudo(a.materia, a.assunto); return fechar(() => { if (typeof op.aoCartoes === 'function') op.aoCartoes(d); }); }
        // v292: trilha "Aprender › Matéria › Assunto" (voltar a um nível do Aprender)
        if (b.dataset.ab === 'trilha' && typeof op.aoTrilha === 'function') return fechar(() => op.aoTrilha(b.dataset.nivel));
        if (b.dataset.ab === 'questoes') { marcarEstudado(a.materia, a.assunto, true); return fechar(op.aoQuestoes); }
    });
    document.addEventListener('keydown', aoTeclar, true);
    document.body.appendChild(el);
    const btn = el.querySelector('[data-ab="cartoes"]');
    if (btn) btn.focus({ preventScroll: true });
    return el;
}
