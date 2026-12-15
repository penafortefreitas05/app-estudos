// ============================================================
// js/painel-prova.js - "Na prova" e "Mapa do assunto" da tela dos cartões (v292, Aprender parte 2 / D2)
// ============================================================
// Puro: recebe os dados da abertura do assunto (montarAbertura, js/abertura-assunto.js) e devolve HTML.
// Só dado real: peso da prova e equilíbrio (js/equilibrio.js), números do assunto no banco e no histórico,
// palavras e pegadinha do resumo do assunto. Nada inventado ("como a banca cobra" só quando houver dado).
import { esc, plural } from './util.js';
import { razaoTexto } from './equilibrio.js';

const FAIXA = { atrasada: ['lv-atrasada', 'atrasada'], ritmo: ['lv-ritmo', 'no ritmo'], adiantada: ['lv-adiantada', 'adiantada'] };
export const ESTADOS_MAPA = { novo: 'ainda não lido', aprendendo: 'aprendendo', firme: 'firme (lembrou 3 vezes)' };

/** Números do assunto para o painel: { pct, respostas, feitas, total, nunca, repete } ou null. */
export function numerosDoPainel(n) {
    if (!n || !n.total) return null;
    const nunca = Math.max(0, n.total - n.feitas);
    const pct = n.respostas ? Math.round((n.certas * 100) / n.respostas) : null;
    const repete = n.respostas >= 8 && n.feitas < n.total && n.respostas >= n.feitas * 2;
    return { pct, respostas: n.respostas, feitas: n.feitas, total: n.total, nunca, repete };
}

/** HTML do painel "Na prova". d: dados da abertura; podePraticar: mostra o botão das questões. */
export function htmlNaProva(d, { podePraticar = false } = {}) {
    if (!d) return '';
    const partes = [];
    if (d.eq) {
        const f = FAIXA[d.eq.faixa] || ['', ''];
        partes.push(`<div class="lv-p-item"><span class="lv-p-rot">Peso no Bacen TI</span>
            <span class="lv-p-val"><b>${Math.round(d.eq.peso * 100)}%</b> da prova${d.eq.semBase ? '' : ` · <span class="${f[0]}">${f[1]} (${esc(razaoTexto(d.eq.razao))})</span>`}</span></div>`);
    }
    const n = numerosDoPainel(d.numeros);
    if (n) {
        partes.push(`<div class="lv-p-item"><span class="lv-p-rot">Você neste assunto</span>
            <span class="lv-p-val">${n.pct === null ? 'Ainda sem respostas' : `<b>${n.pct}%</b> em ${plural(n.respostas, 'resposta', 'respostas')}`}</span>
            <span class="lv-p-sub">${n.feitas} de ${plural(n.total, 'questão', 'questões')} do banco feitas${n.nunca ? ` · <b>${n.nunca}</b> ${n.nunca === 1 ? 'nunca feita' : 'nunca feitas'}` : ''}</span>
            ${n.repete ? '<span class="lv-p-aviso">Parte do acerto vem de repetir as mesmas questões.</span>' : ''}</div>`);
    }
    if (d.palavras) partes.push(`<div class="lv-p-item"><span class="lv-p-rot">Palavras que dão a resposta</span><span class="lv-p-txt">${esc(d.palavras)}</span></div>`);
    if (d.pegadinha) partes.push(`<div class="lv-p-item lv-p-peg"><span class="lv-p-rot">Pegadinha de prova</span><span class="lv-p-txt">${esc(d.pegadinha)}</span></div>`);
    if (!partes.length) partes.push('<p class="lv-p-txt">Sem dados de prova para este assunto ainda.</p>');
    const botao = podePraticar && n ? `<button type="button" class="lv-p-btn" data-acao="praticar-ja">${n.nunca ? `Fazer as ${n.nunca} ${n.nunca === 1 ? 'questão nunca feita' : 'questões nunca feitas'}` : 'Praticar as questões'}</button>` : '';
    return `<h3 class="lv-lado-h">Na prova</h3>${partes.join('')}${botao}`;
}

/**
 * Mapa do assunto: os cartões com o estado de memória, o atual em destaque. Toque leva ao cartão.
 * itens: [{ id, conceito, estado }] na ordem da leitura; tipo 'comparar' entra como "Agora compare".
 */
export function htmlMapa(itens, atual) {
    return `<h3 class="lv-lado-h">Mapa do assunto</h3>
        <ol class="lv-mapa-lista">${itens.map((x, i) => `<li><button type="button" class="lv-mapa-item${i === atual ? ' atual' : ''}" data-acao="ir" data-i="${i}"${i === atual ? ' aria-current="step"' : ''}>
            <span class="lv-dot lv-dot-${x.estado}" aria-hidden="true"></span><span class="lv-mapa-nome">${esc(x.conceito)}</span><span class="lv-sr">${esc(ESTADOS_MAPA[x.estado] || '')}</span></button></li>`).join('')}</ol>
        <p class="lv-mapa-leg"><span><i class="lv-dot lv-dot-aprendendo"></i>aprendendo</span><span><i class="lv-dot lv-dot-firme"></i>firme</span><span><i class="lv-dot lv-dot-novo"></i>ainda não lido</span></p>`;
}

/** Faixa "No esquema": as partes do esquema, com a do cartão atual em destaque (só quando o assunto tem esquema). */
export function htmlFaixaEsquema(esquema, idCartao) {
    if (!esquema || !Array.isArray(esquema.partes)) return '';
    const partes = esquema.partes.filter((p) => p && !p.ligacao && (p.blocos || []).length);
    if (partes.length < 2 && !(partes[0] && (partes[0].cartoes || []).includes(idCartao))) return '';
    return `<div class="lv-faixa-esq" aria-label="Onde este cartão fica no esquema"><span class="lv-faixa-rot">No esquema:</span>${partes.map((p, i) => {
        const aqui = (p.cartoes || []).includes(idCartao);
        return `${i ? '<span class="lv-faixa-seta" aria-hidden="true">→</span>' : ''}<span class="lv-faixa-parte${aqui ? ' aqui' : ''}">${esc(p.sigla || p.titulo || '')}</span>`;
    }).join('')}</div>`;
}
