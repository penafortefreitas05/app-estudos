// ============================================================
// js/chamado-erro.js - Tela do "chamado" depois de um erro (Protocolo FocoPro, Regra 1, 12/2026)
// ============================================================
// Aparece no fim do resultado da questão errada: "Por que errou?" com 4 botões. A escolha grava a causa
// (js/causas-erro.js), refaz a agenda da questão e mostra o conserto. Dá para trocar a causa no mesmo dia.
import { esc, diaLocal } from './util.js';
import { icone } from './icones.js';
import { CAUSAS, ORDEM_CAUSAS, causaDe, registrarCausa } from './causas-erro.js';

function html(id, confianca, marcada) {
    const alta = confianca === 'certeza';
    const botoes = ORDEM_CAUSAS.map((k) => `<button type="button" class="ch-causa${marcada === k ? ' ativa' : ''}" data-causa="${k}" aria-pressed="${marcada === k}">${esc(CAUSAS[k].rotulo)}</button>`).join('');
    const res = marcada ? `<p class="ch-conserto" role="status">${icone('certo')}<span>${esc(CAUSAS[marcada].conserto)}</span></p>` : '';
    return `<div class="ch-topo"><span class="ch-tag${alta ? ' alta' : ''}">${icone('alerta')}Chamado${alta ? ' · prioridade alta' : ''}</span><p class="ch-perg">Por que você errou?</p></div>
        ${alta ? '<p class="ch-sub">Você tinha certeza: no Cebraspe, cada erro ainda anula um acerto.</p>' : ''}
        <div class="ch-causas" role="group" aria-label="Causa do erro">${botoes}</div>${res}
        ${marcada ? '' : '<p class="ch-sub">Leia o comentário primeiro. A causa decide quando a questão volta.</p>'}`;
}

/**
 * Mostra o chamado no card. aoMarcar(id, causa) é chamado depois de gravar (o app refaz a agenda e salva).
 */
export function mostrarChamado(card, id, confianca, aoMarcar) {
    if (!card) return;
    const fb = card.querySelector('.feedback-container');
    if (!fb) return;
    let box = fb.querySelector('.ch-chamado');
    if (!box) {
        box = document.createElement('section');
        box.className = 'ch-chamado';
        fb.appendChild(box);
    }
    const hoje = diaLocal();
    const atual = causaDe(id);
    box.innerHTML = html(id, confianca, atual && atual.dia === hoje ? atual.causa : null);
    box.onclick = (e) => {
        const b = e.target.closest('[data-causa]');
        if (!b) return;
        e.stopPropagation();
        const causa = b.dataset.causa;
        if (!registrarCausa(id, causa)) return;
        box.innerHTML = html(id, confianca, causa);
        if (typeof aoMarcar === 'function') aoMarcar(id, causa);
    };
}
