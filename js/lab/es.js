// ============================================================
// js/lab/es.js - Laboratório de Engenharia de Software: casos guiados (FocoPro, 29/11/2026)
// ============================================================
// O aluno decide ANTES de ver a resposta, e o app explica cada escolha. O resultado fica salvo no
// aparelho (focopro_lab_es_missoes). v295: o casco virou js/lab/casos.js (também usado pelo Lab de Português).

import { MISSOES_ES, RESUMOS } from './es-missoes.js';
import { abrirLabCasos } from './casos.js';

export function abrirLabES() {
    abrirLabCasos({
        area: 'es', classe: 'es', aria: 'Laboratório: engenharia de software', nome: 'Engenharia de Software',
        missoes: MISSOES_ES, resumos: RESUMOS, chave: 'focopro_lab_es_missoes', temaPadrao: 'req',
        tipoDe: x => x.tipo === 'tutorial' ? 'Tutorial' : x.tipo === 'defeito' ? 'Ache o defeito' : x.tema === 'pad' ? 'Escolha o padrão' : 'Escolha a melhor opção'
    });
}
