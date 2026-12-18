// ============================================================
// js/lab/rlm.js - Laboratório de Raciocínio Lógico: tabela-verdade interativa (FocoPro, v296, 18/12/2026)
// ============================================================
// O aluno preenche a tabela-verdade célula por célula (V/F) e confere; depois responde perguntas no
// jeito do Cebraspe. No fim de cada missão, 2 itens C/E (js/lab/itens-prova.js), como nos outros labs.
// Progresso no aparelho: focopro_lab_rlm_missoes.

import { icone } from '../icones.js';
import { esc } from '../ui.js';
import { irPara, BOTOES_LAB } from './navegar.js';
import { diaLocal, registrarMissaoFeita } from '../lab-feitas.js';
import { lerLocal, gravarLocal } from '../util.js';
import { htmlItensProva } from './itens-prova.js';
import { tabela, VF } from './rlm-logica.js';
import { MISSOES_RLM, RESUMOS } from './rlm-missoes.js';

const CHAVE = 'focopro_lab_rlm_missoes';
const ler = () => lerLocal(CHAVE, {}) || {};
const gravar = (x) => gravarLocal(CHAVE, x);

export function abrirLabRLM() {
    if (document.querySelector('.bancada')) return;
    let m = null, pos = 0, pontos = [], estado = null;
    // estado da etapa: tabela → { t, marcas: [[null|true|false por linha] por coluna], conferido, certo }
    //                  escolha → { resp: null|índice }

    const el = document.createElement('div');
    el.className = 'bancada so es rlm';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Laboratório: raciocínio lógico');
    el.innerHTML = `
        <header class="bc-topo">
            <div class="bc-titulo"><span class="bc-faixa">Laboratório</span></div>
            ${BOTOES_LAB('rlm')}
            <div class="bc-barra"><button type="button" data-acao="missoes" class="bc-destaque">${icone('alvo')}Missões guiadas</button></div>
            <button type="button" class="bc-sair" data-acao="fechar" aria-label="Sair do laboratório">✕</button>
        </header>
        <div class="so-corpo">
            <aside class="so-painel es-resumo"></aside>
            <section class="so-area"><div class="so-palco es-palco rl-palco" aria-live="polite"></div><div class="bc-dialogo" hidden></div></section>
        </div>`;
    document.body.appendChild(el);
    document.body.classList.add('modo-bancada');
    const $ = (s) => el.querySelector(s);

    function painel() {
        const tema = (m && m.tema) || 'con';
        $('.es-resumo').innerHTML = (RESUMOS[tema] || []).map(([t, li]) => `<p class="bc-rot">${esc(t)}</p><ul class="nf-regras">${li.map((x) => `<li>${x}</li>`).join('')}</ul>`).join('');
    }
    function prepararEtapa() {
        const et = m.etapas[pos];
        if (et.tipo === 'tabela') {
            const fixas = et.fixas || [];
            const t = tabela([...fixas, ...et.preencher]);
            estado = { t, nFixas: fixas.length, marcas: et.preencher.map(() => t.linhas.map(() => null)), conferido: false, certo: false };
        } else estado = { resp: null };
    }
    function htmlTabela(et) {
        const { t, nFixas, marcas, conferido } = estado;
        const cab = [...t.vars.map((x) => `<th scope="col">${esc(x)}</th>`),
            ...t.colunas.map((c, j) => `<th scope="col" class="${j < nFixas ? 'rl-fixa' : 'rl-alvo'}">${esc(c.texto)}</th>`)].join('');
        const corpo = t.linhas.map((l, i) => `<tr>${t.vars.map((x) => `<td class="rl-var">${VF(l[x])}</td>`).join('')}${t.colunas.map((c, j) => {
            if (j < nFixas) return `<td class="rl-fixa">${VF(c.valores[i])}</td>`;
            const k = j - nFixas, mk = marcas[k][i], certo = c.valores[i];
            const cls = conferido ? (mk === certo ? ' rl-ok' : ' rl-x') : '';
            const txt = mk === null ? '' : VF(mk);
            const rot = `Linha ${i + 1}, coluna ${c.texto}: ${mk === null ? 'vazio' : txt}${conferido && mk !== certo ? `, o certo é ${VF(certo)}` : ''}`;
            return `<td><button type="button" class="rl-cel${cls}" data-cel="${k}-${i}" aria-label="${esc(rot)}"${conferido ? ' disabled' : ''}><span class="rl-mk">${txt}</span>${conferido && mk !== certo ? `<small>${VF(certo)}</small>` : ''}</button></td>`;
        }).join('')}</tr>`).join('');
        const cheio = marcas.every((col) => col.every((x) => x !== null));
        return `<div class="rl-rolar"><table class="rl-tab"><thead><tr>${cab}</tr></thead><tbody>${corpo}</tbody></table></div>
            ${conferido ? `<p class="bc-nota es-porque">${estado.certo ? '✓ Tabela certa. ' : '✗ Veja as células em vermelho (o valor certo está embaixo). '}${esc(et.porque)}</p>
                <div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="proximo">${pos + 1 < m.etapas.length ? 'Próximo →' : 'Ver resultado'}</button></div>`
        : `<p class="bc-nota rl-dica">Toque nas células da coluna ${esc(t.colunas[nFixas].texto)}${t.colunas.length - nFixas > 1 ? ' e das seguintes' : ''} para marcar V ou F.</p>
                <div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="conferir"${cheio ? '' : ' disabled'}>Conferir</button><button type="button" data-acao="limpar">Limpar</button></div>`}`;
    }
    function htmlEscolha(et) {
        const viu = estado.resp !== null;
        const ops = et.opcoes.map((o, i) => {
            const cls = viu ? (i === et.certa ? ' es-certa' : i === estado.resp ? ' es-errada' : '') : '';
            return `<button type="button" class="bc-missao-item es-op${cls}" data-op="${i}"${viu ? ' disabled' : ''}><span>${viu && i === et.certa ? '✓' : viu && i === estado.resp ? '✗' : '○'}</span><span><b>${esc(o)}</b></span></button>`;
        }).join('');
        return `<p class="es-frase">${esc(et.texto)}</p>${ops}
            ${viu ? `<p class="bc-nota es-porque">${estado.resp === et.certa ? '✓ Certo. ' : '✗ Não é essa. '}${esc(et.porque)}</p><div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="proximo">${pos + 1 < m.etapas.length ? 'Próximo →' : 'Ver resultado'}</button></div>` : ''}`;
    }
    function palco() {
        painel();
        const p = $('.rl-palco');
        if (!m) { p.innerHTML = '<p class="bc-nota">Toque em "Missões guiadas" para começar.</p>'; return; }
        if (pos >= m.etapas.length) {
            const acertos = pontos.filter(Boolean).length;
            const erradas = m.etapas.map((et, i) => ({ et, ok: pontos[i] })).filter((x) => !x.ok);
            const nomeEt = (et) => (et.tipo === 'tabela' ? `Tabela de ${tabela(et.preencher.slice(-1)).colunas[0].texto}` : et.texto);
            p.innerHTML = `<p class="bc-rot">${esc(m.titulo)}</p><p class="es-placar">${acertos} de ${m.etapas.length}</p>
                ${erradas.length ? `<p class="bc-nota">Para rever:</p><ul class="nf-regras">${erradas.map((x) => `<li><b>${esc(nomeEt(x.et))}</b> ${esc(x.et.porque)}</li>`).join('')}</ul>` : '<p class="bc-nota">Sem erros. Conceito firme.</p>'}
                ${htmlItensProva(m.id)}
                <div class="so-ctrl"><button type="button" class="bc-destaque" data-acao="refazer">↺ Refazer</button><button type="button" data-acao="missoes">Outras missões</button></div>`;
            return;
        }
        const et = m.etapas[pos];
        const inicio = pos === 0 && (et.tipo === 'tabela' ? !estado.conferido && estado.marcas.every((c) => c.every((x) => x === null)) : estado.resp === null);
        p.innerHTML = `<p class="bc-rot">${esc(m.titulo)} · ${pos + 1} de ${m.etapas.length}</p>
            ${inicio ? `<p class="bc-nota">${esc(m.historia)}</p>` : ''}
            ${et.tipo === 'tabela' ? htmlTabela(et) : htmlEscolha(et)}`;
    }
    function listaMissoes() {
        const feitas = ler(); let grupo = '';
        const d = $('.bc-dialogo');
        d.innerHTML = `<div class="bc-caixa bc-caixa-larga"><div class="bc-caixa-topo"><p class="bc-rot">Missões · Raciocínio Lógico</p><button type="button" class="bc-x" data-acao="fechar-dialogo" aria-label="Fechar a lista de missões">✕ Fechar</button></div>
            ${MISSOES_RLM.map((x, i) => { const g = x.grupo !== grupo ? `<p class="bc-grupo">${esc((grupo = x.grupo))}</p>` : '';
        const f = feitas[x.id]; const nT = x.etapas.filter((et) => et.tipo === 'tabela').length;
        return `${g}<button type="button" class="bc-missao-item" data-iniciar="${i}"><span>${f ? '✓' : '○'}</span><span><b>${esc(x.titulo)}</b><small>${x.tipo === 'tutorial' ? 'Tutorial · ' : ''}${nT} ${nT === 1 ? 'tabela' : 'tabelas'} e ${x.etapas.length - nT} ${x.etapas.length - nT === 1 ? 'pergunta' : 'perguntas'}${f ? ` · melhor: ${f.melhor}/${x.etapas.length}` : ''}</small></span></button>`; }).join('')}
            <button type="button" data-acao="fechar-dialogo">Fechar</button></div>`;
        d.hidden = false;
    }
    function iniciar(def) { m = def; pos = 0; pontos = []; $('.bc-dialogo').hidden = true; prepararEtapa(); palco(); }
    function terminar() {
        const acertos = pontos.filter(Boolean).length;
        const t = ler(); const antes = t[m.id] ? t[m.id].melhor : 0;
        t[m.id] = { melhor: Math.max(antes, acertos), em: diaLocal() }; gravar(t); registrarMissaoFeita(CHAVE, m.id);
    }
    function fechar() { document.removeEventListener('keydown', tecla); document.body.classList.remove('modo-bancada'); el.remove(); }
    const tecla = (ev) => { if (ev.key === 'Escape') { if (!$('.bc-dialogo').hidden) { $('.bc-dialogo').hidden = true; return; } fechar(); } };
    document.addEventListener('keydown', tecla);

    el.addEventListener('click', (ev) => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.ir) { const d = b.dataset.ir; fechar(); irPara(d); return; }
        if (b.dataset.iniciar !== undefined) return iniciar(MISSOES_RLM[Number(b.dataset.iniciar)]);
        if (b.dataset.cel && estado && !estado.conferido) {
            const [k, i] = b.dataset.cel.split('-').map(Number);
            const atual = estado.marcas[k][i];
            estado.marcas[k][i] = atual === null ? true : !atual;   // vazio → V → F → V...
            palco();
            el.querySelector(`[data-cel="${k}-${i}"]`)?.focus();
            return;
        }
        if (b.dataset.op !== undefined && estado && estado.resp === null) {
            estado.resp = Number(b.dataset.op); pontos[pos] = estado.resp === m.etapas[pos].certa; palco(); return;
        }
        const ac = b.dataset.acao;
        if (ac === 'fechar') return fechar();
        if (ac === 'missoes') return listaMissoes();
        if (ac === 'fechar-dialogo') { $('.bc-dialogo').hidden = true; return; }
        if (ac === 'limpar' && estado && !estado.conferido) { estado.marcas = estado.marcas.map((c) => c.map(() => null)); return palco(); }
        if (ac === 'conferir' && estado && !estado.conferido) {
            const { t, nFixas, marcas } = estado;
            estado.certo = marcas.every((col, k) => col.every((x, i) => x === t.colunas[nFixas + k].valores[i]));
            estado.conferido = true; pontos[pos] = estado.certo; palco(); return;
        }
        if (ac === 'proximo') { pos++; if (pos >= m.etapas.length) terminar(); else prepararEtapa(); palco(); return; }
        if (ac === 'refazer') return iniciar(m);
    });

    if (!Object.keys(ler()).length) iniciar(MISSOES_RLM[0]); else palco();
}
