// js/lab/navegar.js - troca entre os laboratórios (Redes, Sistemas Operacionais, Banco de Dados, Engenharia de Software).
// Cada tela fecha a si mesma e chama irPara(destino); a outra é carregada só quando pedida.
export function irPara(destino) {
    if (destino === 'redes') return import('./bancada.js').then(m => m.abrirBancada());
    if (destino === 'so') return import('./so.js').then(m => m.abrirLabSO());
    if (destino === 'bd') return import('./bd.js').then(m => m.abrirLabBD());
    if (destino === 'es') return import('./es.js').then(m => m.abrirLabES());
}
export const BOTOES_LAB = atual => `<div class="bc-modo bc-lab-tipo" role="group" aria-label="Qual laboratório">${[['redes', '📡 Redes'], ['so', '🧠 Sist. Operacionais'], ['bd', '🗄️ Banco de Dados'], ['es', '🧩 Eng. Software']].map(([k, t]) => `<button type="button"${k === atual ? ' aria-pressed="true"' : ` data-ir="${k}"`}>${t}</button>`).join('')}</div>`;
