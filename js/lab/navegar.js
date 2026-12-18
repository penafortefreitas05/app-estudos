import { icone } from '../icones.js';
// js/lab/navegar.js - troca entre os laboratórios (Redes, Sistemas Operacionais, Banco de Dados, Engenharia de Software, Português, Raciocínio Lógico).
// Cada tela fecha a si mesma e chama irPara(destino); a outra é carregada só quando pedida.
export function irPara(destino) {
    if (destino === 'redes') return import('./bancada.js').then(m => m.abrirBancada());
    if (destino === 'so') return import('./so.js').then(m => m.abrirLabSO());
    if (destino === 'bd') return import('./bd.js').then(m => m.abrirLabBD());
    if (destino === 'es') return import('./es.js').then(m => m.abrirLabES());
    if (destino === 'pt') return import('./pt.js').then(m => m.abrirLabPT());
    if (destino === 'rlm') return import('./rlm.js').then(m => m.abrirLabRLM());
}
export const BOTOES_LAB = atual => `<div class="bc-modo bc-lab-tipo" role="group" aria-label="Qual laboratório">${[['redes', 'rede', 'Redes'], ['so', 'chip', 'Sist. Operacionais'], ['bd', 'banco', 'Banco de Dados'], ['es', 'pilha', 'Eng. Software'], ['pt', 'livro', 'Português'], ['rlm', 'calculo', 'Raciocínio Lógico']].map(([k, ic, t]) => `<button type="button"${k === atual ? ' aria-pressed="true"' : ` data-ir="${k}"`}>${icone(ic)}${t}</button>`).join('')}</div>`;
