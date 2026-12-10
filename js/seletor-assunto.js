// ============================================================
// js/seletor-assunto.js - Seletor de assunto com busca (FocoPro)
// ============================================================
// O <select> de assunto fica escondido e continua sendo a fonte da verdade (o resto do app lê e grava
// nele). No lugar aparece um botão que abre uma lista com busca, agrupada por matéria; assuntos com
// poucas questões ficam recolhidos em "Mostrar mais". Escolher um item grava no <select> e dispara "change".

import { esc } from './ui.js';
import { icone } from './icones.js';

export const LIMITE_ASSUNTO_PEQUENO = 3; // assuntos com até 3 questões vão para "Mostrar mais"

const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Lê as opções do <select> como grupos: [{ rotulo, itens: [{ valor, n }] }]
export function lerGrupos(select) {
    const itemDe = o => ({ valor: o.value, n: Number(o.dataset.n) || 0 });
    const grupos = [];
    const soltos = [];
    [...select.children].forEach(no => {
        if (no.tagName === 'OPTGROUP') grupos.push({ rotulo: no.label, itens: [...no.children].map(itemDe) });
        else if (no.tagName === 'OPTION' && no.value) soltos.push(itemDe(no));
    });
    return soltos.length ? [{ rotulo: '', itens: soltos }, ...grupos] : grupos;
}

// Separa os itens de um grupo em principais e pequenos; com busca, tudo que casar aparece junto
export function filtrarGrupos(grupos, busca, expandido = false) {
    const termo = semAcento(busca).trim();
    return grupos.map(g => {
        const casam = g.itens.filter(i => !termo || semAcento(i.valor).includes(termo));
        if (termo || expandido) return { rotulo: g.rotulo, principais: casam, pequenos: [] };
        return {
            rotulo: g.rotulo,
            principais: casam.filter(i => i.n > LIMITE_ASSUNTO_PEQUENO || !i.n),
            pequenos: casam.filter(i => i.n && i.n <= LIMITE_ASSUNTO_PEQUENO)
        };
    }).filter(g => g.principais.length || g.pequenos.length);
}
