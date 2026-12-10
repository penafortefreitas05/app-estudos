// ============================================================
// js/lab/es.js - Laboratório de Engenharia de Software: casos guiados (FocoPro, 29/11/2026)
// ============================================================
// Mesmo "casco" dos outros laboratórios. Aqui o aluno decide ANTES de ver a resposta, e o app explica
// cada escolha. O resultado fica salvo no aparelho (focopro_lab_es_missoes).

import { icone } from '../icones.js';
import { esc } from '../ui.js';
import { MISSOES_ES, RESUMOS } from './es-missoes.js';
import { irPara, BOTOES_LAB } from './navegar.js';
import { diaLocal, registrarMissaoFeita } from '../lab-feitas.js';

const CHAVE = 'focopro_lab_es_missoes';
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } };
const gravar = v => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };

export function abrirLabES() {
    if (document.querySelector('.bancada')) return;
    let m = null, pos = 0, resp = [], viu = false; // viu: já escolheu no item atual

    const el = document.createElement('div');
    el.className = 'bancada so es';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Laboratório: engenharia de software');
    el.innerHTML = `
        <header class="bc-topo">
            <div class="bc-titulo"><span class="bc-faixa">Laboratório</span></div>
            ${BOTOES_LAB('es')}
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
        const tema = (m && m.tema) || 'req';
        $('.es-resumo').innerHTML = RESUMOS[tema].map(([t, li]) => `<p class="bc-rot">${esc(t)}</p><ul class="nf-regras">${li.map(x => `<li>${x}</li>`).join('')}</ul>`).join('');
    }
    function palco() {
        painel();
        const p = $('.es-palco');
        if (!m) { p.innerHTML = '<p class="bc-nota">Toque em "Missões guiadas" para começar.</p>'; return; }
        if (pos >= m.itens.length) {
            const acertos = resp.filter((r, i) => r === m.itens[i].certa).length;
            const erradas = m.itens.map((it, i) => ({ it, r: resp[i] })).filter(x => x.r !== x.it.certa);
            p.innerHTML = `<p class="bc-rot">${esc(m.titulo)}</p><p class="es-placar">${acertos} de ${m.itens.length}</p>
                ${erradas.length ? `<p class="bc-nota">Para rever:</p><ul class="nf-regras">${erradas.map(x => `<li><b>${esc(x.it.texto)}</b> ${esc(x.it.porque)}</li>`).join('')}</ul>` : '<p class="bc-nota">Sem erros. Conceito firme.</p>'}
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
            <p class="es-frase">“${esc(it.texto)}”</p>${opcoes}
            ${viu ? `<p class="bc-nota es-porque">${resp[pos] === it.certa ? '✓ Certo. ' : '✗ Não é essa. '}${esc(it.porque)}</p><div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="proximo">${pos + 1 < m.itens.length ? 'Próximo →' : 'Ver resultado'}</button></div>` : ''}`;
    }
    function listaMissoes() {
        const feitas = ler(); let grupo = '';
        const tipo = x => x.tipo === 'tutorial' ? 'Tutorial' : x.tipo === 'defeito' ? 'Ache o defeito' : x.tema === 'pad' ? 'Escolha o padrão' : 'Escolha a melhor opção';
        const d = $('.bc-dialogo');
        d.innerHTML = `<div class="bc-caixa bc-caixa-larga"><div class="bc-caixa-topo"><p class="bc-rot">Missões · Engenharia de Software</p><button type="button" class="bc-x" data-acao="fechar-dialogo" aria-label="Fechar a lista de missões">✕ Fechar</button></div>
            ${MISSOES_ES.map((x, i) => { const g = x.grupo !== grupo ? `<p class="bc-grupo">${esc((grupo = x.grupo))}</p>` : '';
                const f = feitas[x.id]; return `${g}<button type="button" class="bc-missao-item" data-iniciar="${i}"><span>${f ? '✓' : '○'}</span><span><b>${esc(x.titulo)}</b><small>${tipo(x)}${f ? ` · melhor: ${f.melhor}/${x.itens.length}` : ''}</small></span></button>`; }).join('')}
            <button type="button" data-acao="fechar-dialogo">Fechar</button></div>`;
        d.hidden = false;
    }
    function iniciar(def) { m = def; pos = 0; resp = []; viu = false; $('.bc-dialogo').hidden = true; palco(); }
    function terminar() {
        const acertos = resp.filter((r, i) => r === m.itens[i].certa).length;
        const t = ler(); const antes = t[m.id] ? t[m.id].melhor : 0;
        t[m.id] = { melhor: Math.max(antes, acertos), em: diaLocal() }; gravar(t); registrarMissaoFeita(CHAVE, m.id);
    }
    function fechar() { document.removeEventListener('keydown', tecla); document.body.classList.remove('modo-bancada'); el.remove(); }
    const tecla = ev => { if (ev.key === 'Escape') { if (!$('.bc-dialogo').hidden) { $('.bc-dialogo').hidden = true; return; } fechar(); } };
    document.addEventListener('keydown', tecla);

    el.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.ir) { const d = b.dataset.ir; fechar(); irPara(d); return; }
        if (b.dataset.iniciar !== undefined) return iniciar(MISSOES_ES[Number(b.dataset.iniciar)]);
        if (b.dataset.op !== undefined && m && !viu) { resp[pos] = Number(b.dataset.op); viu = true; palco(); return; }
        const ac = b.dataset.acao;
        if (ac === 'fechar') return fechar();
        if (ac === 'missoes') return listaMissoes();
        if (ac === 'fechar-dialogo') { $('.bc-dialogo').hidden = true; return; }
        if (ac === 'proximo') { pos++; viu = false; if (pos >= m.itens.length) terminar(); palco(); return; }
        if (ac === 'refazer') return iniciar(m);
    });

    if (!Object.keys(ler()).length) iniciar(MISSOES_ES[0]); else palco();
}
