// ============================================================
// js/lab/pt.js - Laboratório de Português Cebraspe (FocoPro, v295, 17/12/2026)
// ============================================================
// Pedido do Nathan (17/12): o próximo laboratório é o de Português (pesa 25% da prova e estava em 0,1×).
// Mesmo casco do Lab de Engenharia de Software (js/lab/casos.js); progresso em focopro_lab_pt_missoes.

import { MISSOES_PT, RESUMOS } from './pt-missoes.js';
import { abrirLabCasos } from './casos.js';

export function abrirLabPT() {
    abrirLabCasos({
        area: 'pt', classe: 'es pt', aria: 'Laboratório: português', nome: 'Português',
        missoes: MISSOES_PT, resumos: RESUMOS, chave: 'focopro_lab_pt_missoes', temaPadrao: 'reesc',
        tipoDe: x => x.tipo === 'tutorial' ? 'Tutorial' : x.tipo === 'classificar' ? 'Qual é o valor' : 'Julgue a reescrita'
    });
}
