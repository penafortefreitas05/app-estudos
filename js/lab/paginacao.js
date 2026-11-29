// ============================================================
// js/lab/paginacao.js - Laboratório de SO, parte 2: substituição de páginas (FocoPro, 29/11/2026)
// ============================================================
// Puro (sem tela). Recebe a sequência de páginas pedidas e o número de quadros (molduras) da memória.
// Cada passo diz se foi acerto ou falta de página e, quando a memória está cheia, quem sai e por quê.
// Regras fixas: a página nova ocupa o quadro de quem saiu (as linhas da tabela ficam estáveis);
// quadros livres são usados de cima para baixo; no Ótimo, se várias nunca mais serão usadas,
// sai a que entrou primeiro.

export const ALGS_PAG = {
    FIFO: { nome: 'FIFO', longo: 'Sai a que entrou há mais tempo' },
    LRU: { nome: 'LRU', longo: 'Sai a usada há mais tempo (menos recentemente usada)' },
    OPT: { nome: 'Ótimo', longo: 'Sai a que vai demorar mais para ser usada de novo (precisa saber o futuro)' }
};

export function lerSequencia(txt) {
    return String(txt || '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean).map(s => (/^\d+$/.test(s) ? String(Number(s)) : s.slice(0, 3)));
}

export function paginar(seq, nQuadros, alg) {
    const n = Math.max(1, Math.min(8, Number(nQuadros) || 1));
    const quadros = Array(n).fill(null);
    const entrou = {}, usou = {};
    const passos = [];
    seq.forEach((pag, k) => {
        let motivo, sai = null, falta = false, slot = quadros.indexOf(pag);
        if (slot >= 0) {
            motivo = `A página ${pag} já está na memória (quadro ${slot + 1}): acerto.`;
        } else {
            falta = true;
            const livre = quadros.indexOf(null);
            if (livre >= 0) { slot = livre; motivo = `Falta de página: ${pag} não está na memória. Há quadro livre: entra no quadro ${slot + 1}.`; }
            else {
                const presentes = quadros.map((p, i) => ({ p, i }));
                let vit;
                if (alg === 'FIFO') {
                    vit = presentes.sort((a, b) => entrou[a.p] - entrou[b.p])[0];
                    motivo = `Falta de página: memória cheia. FIFO tira quem entrou há mais tempo: ${vit.p} (entrou no passo ${entrou[vit.p] + 1}).`;
                } else if (alg === 'LRU') {
                    vit = presentes.sort((a, b) => usou[a.p] - usou[b.p])[0];
                    motivo = `Falta de página: memória cheia. LRU tira a usada há mais tempo: ${vit.p} (último uso no passo ${usou[vit.p] + 1}).`;
                } else {
                    const prox = p => { const j = seq.indexOf(p, k + 1); return j < 0 ? Infinity : j; };
                    vit = presentes.sort((a, b) => (prox(b.p) - prox(a.p)) || (entrou[a.p] - entrou[b.p]))[0];
                    const j = prox(vit.p);
                    motivo = `Falta de página: memória cheia. O Ótimo olha o futuro e tira ${vit.p}: ${j === Infinity ? 'não será mais usada' : `só volta a ser usada no passo ${j + 1}`}.`;
                }
                slot = vit.i; sai = vit.p;
            }
            quadros[slot] = pag; entrou[pag] = k;
        }
        usou[pag] = k;
        passos.push({ k, pag, falta, sai, slot, quadros: [...quadros], motivo });
    });
    const faltas = passos.filter(p => p.falta).length;
    return { passos, faltas, acertos: seq.length - faltas, taxa: seq.length ? faltas / seq.length : 0, quadros: n };
}
