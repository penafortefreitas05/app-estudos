// ============================================================
// js/lab/casos.js - Laboratório de casos guiados (casco comum; v295, 17/12/2026)
// ============================================================
// Veio do js/lab/es.js (29/11): o aluno escolhe ANTES de ver a resposta e o app explica cada escolha.
// Agora serve a Engenharia de Software (es.js) e a Português (pt.js). Cada um passa as suas missões,
// os resumos do painel e a chave do progresso no aparelho.
// Item: { texto, opcoes, certa, porque } e, na reescrita (Português), { reescrita } = a frase nova.

import { icone } from '../icones.js';
import { esc } from '../ui.js';
import { irPara, BOTOES_LAB } from './navegar.js';
import { diaLocal, registrarMissaoFeita } from '../lab-feitas.js';
import { lerLocal, gravarLocal } from '../util.js';
import { htmlItensProva } from './itens-prova.js';

/**
 * cfg: { area, classe, aria, nome, missoes, resumos, chave, temaPadrao, tipoDe(missao) → rótulo }
 */
export function abrirLabCasos(cfg) {
    if (document.querySelector('.bancada')) return;
    const { area, classe, aria, nome, missoes, resumos, chave, temaPadrao } = cfg;
    const ler = () => lerLocal(chave, {}) || {};
    const gravar = v => gravarLocal(chave, v);
    let m = null, pos = 0, resp = [], viu = false; // viu: já escolheu no item atual

    const el = document.createElement('div');
    el.className = `bancada so ${classe}`;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', aria);
    el.innerHTML = `
        <header class="bc-topo">
            <div class="bc-titulo"><span class="bc-faixa">Laboratório</span></div>
            ${BOTOES_LAB(area)}
            <div class="bc-barra"><button type="button" data-acao="missoes" class="bc-destaque">${icone('alvo')}Missões guiadas</button></div>
            <button type="button" class="bc-sair" data-acao="fechar" aria-label="Sair do laboratório">✕</button>
        </header>
        <div class="so-corpo">
            <aside class="so-painel es-resumo"></aside>
            <section class="so-area"><div class="so-palco es-palco"></div><div class="bc-dialogo" hidden></div></section>
        </div>`;
    document.body.appendChild(el);
    document.body.classList.add('modo-bancada');
    const $ = s => el.querySelector(s);

    function painel() {
        const tema = (m && m.tema) || temaPadrao;
        $('.es-resumo').innerHTML = (resumos[tema] || []).map(([t, li]) => `<p class="bc-rot">${esc(t)}</p><ul class="nf-regras">${li.map(x => `<li>${x}</li>`).join('')}</ul>`).join('');
    }
    // A frase do item: uma só, ou original + reescrita (Português)
    function frase(it) {
        if (!it.reescrita) return `<p class="es-frase">“${esc(it.texto)}”</p>`;
        return `<div class="es-reescrita"><p class="es-rot-frase">Original</p><p class="es-frase">${esc(it.texto)}</p>
            <p class="es-rot-frase">Reescrita</p><p class="es-frase es-frase-nova">${esc(it.reescrita)}</p></div>`;
    }
    function palco() {
        painel();
        const p = $('.es-palco');
        if (!m) { p.innerHTML = '<p class="bc-nota">Toque em "Missões guiadas" para começar.</p>'; return; }
        if (pos >= m.itens.length) {
            const acertos = resp.filter((r, i) => r === m.itens[i].certa).length;
            const erradas = m.itens.map((it, i) => ({ it, r: resp[i] })).filter(x => x.r !== x.it.certa);
            p.innerHTML = `<p class="bc-rot">${esc(m.titulo)}</p><p class="es-placar">${acertos} de ${m.itens.length}</p>
                ${erradas.length ? `<p class="bc-nota">Para rever:</p><ul class="nf-regras">${erradas.map(x => `<li><b>${esc(x.it.reescrita || x.it.texto)}</b> ${esc(x.it.porque)}</li>`).join('')}</ul>` : '<p class="bc-nota">Sem erros. Conceito firme.</p>'}
                ${htmlItensProva(m.id)}
                <div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="refazer">↺ Refazer</button><button type="button" data-acao="missoes">Outras missões</button></div>`;
            return;
        }
        const it = m.itens[pos];
        const opcoes = it.opcoes.map((o, i) => {
            let cls = '';
            if (viu) cls = i === it.certa ? ' es-certa' : (i === resp[pos] ? ' es-errada' : '');
            return `<button type="button" class="bc-missao-item es-op${cls}" data-op="${i}"${viu ? ' disabled' : ''}><span>${viu && i === it.certa ? '✓' : viu && i === resp[pos] ? '✗' : '○'}</span><span><b>${esc(o)}</b></span></button>`;
        }).join('');
        p.innerHTML = `<p class="bc-rot">${esc(m.titulo)} · ${pos + 1} de ${m.itens.length}</p>
            ${pos === 0 && !viu ? `<p class="bc-nota">${esc(m.historia)}</p>` : ''}
            ${frase(it)}${opcoes}
            ${viu ? `<p class="bc-nota es-porque">${resp[pos] === it.certa ? '✓ Certo. ' : '✗ Não é essa. '}${esc(it.porque)}</p><div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="proximo">${pos + 1 < m.itens.length ? 'Próximo →' : 'Ver resultado'}</button></div>` : ''}`;
    }
    function listaMissoes() {
        const feitas = ler(); let grupo = '';
        const d = $('.bc-dialogo');
        d.innerHTML = `<div class="bc-caixa bc-caixa-larga"><div class="bc-caixa-topo"><p class="bc-rot">Missões · ${esc(nome)}</p><button type="button" class="bc-x" data-acao="fechar-dialogo" aria-label="Fechar a lista de missões">✕ Fechar</button></div>
            ${missoes.map((x, i) => { const g = x.grupo !== grupo ? `<p class="bc-grupo">${esc((grupo = x.grupo))}</p>` : '';
                const f = feitas[x.id]; return `${g}<button type="button" class="bc-missao-item" data-iniciar="${i}"><span>${f ? '✓' : '○'}</span><span><b>${esc(x.titulo)}</b><small>${esc(cfg.tipoDe(x))}${f ? ` · melhor: ${f.melhor}/${x.itens.length}` : ''}</small></span></button>`; }).join('')}
            <button type="button" data-acao="fechar-dialogo">Fechar</button></div>`;
        d.hidden = false;
    }
    function iniciar(def) { m = def; pos = 0; resp = []; viu = false; $('.bc-dialogo').hidden = true; palco(); }
    function terminar() {
        const acertos = resp.filter((r, i) => r === m.itens[i].certa).length;
        const t = ler(); const antes = t[m.id] ? t[m.id].melhor : 0;
        t[m.id] = { melhor: Math.max(antes, acertos), em: diaLocal() }; gravar(t); registrarMissaoFeita(chave, m.id);
    }
    function fechar() { document.removeEventListener('keydown', tecla); document.body.classList.remove('modo-bancada'); el.remove(); }
    const tecla = ev => { if (ev.key === 'Escape') { if (!$('.bc-dialogo').hidden) { $('.bc-dialogo').hidden = true; return; } fechar(); } };
    document.addEventListener('keydown', tecla);

    el.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.ir) { const d = b.dataset.ir; fechar(); irPara(d); return; }
        if (b.dataset.iniciar !== undefined) return iniciar(missoes[Number(b.dataset.iniciar)]);
        if (b.dataset.op !== undefined && m && !viu) { resp[pos] = Number(b.dataset.op); viu = true; palco(); return; }
        const ac = b.dataset.acao;
        if (ac === 'fechar') return fechar();
        if (ac === 'missoes') return listaMissoes();
        if (ac === 'fechar-dialogo') { $('.bc-dialogo').hidden = true; return; }
        if (ac === 'proximo') { pos++; viu = false; if (pos >= m.itens.length) terminar(); palco(); return; }
        if (ac === 'refazer') return iniciar(m);
    });

    if (!Object.keys(ler()).length) iniciar(missoes[0]); else palco();
}
