// js/lab/navegar.js - troca entre os laboratórios (Redes, Sistemas Operacionais, Banco de Dados).
// Cada tela fecha a si mesma e chama irPara(destino); a outra é carregada só quando pedida.
export function irPara(destino) {
    if (destino === 'redes') return import('./bancada.js').then(m => m.abrirBancada());
    if (destino === 'so') return import('./so.js').then(m => m.abrirLabSO());
    if (destino === 'bd') return import('./bd.js').then(m => m.abrirLabBD());
}
export const BOTOES_LAB = atual => `<div class="bc-modo bc-lab-tipo" role="group" aria-label="Qual laboratório">${[['redes', '📡 Redes'], ['so', '🧠 Sist. Operacionais'], ['bd', '🗄️ Banco de Dados']].map(([k, t]) => `<button type="button"${k === atual ? ' aria-pressed="true"' : ` data-ir="${k}"`}>${t}</button>`).join('')}</div>`;
