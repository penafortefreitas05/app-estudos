// ============================================================
// js/lab/rlm-logica.js - motor da tabela-verdade (FocoPro, v296, 18/12/2026)
// ============================================================
// Puro: monta proposições, escreve com os símbolos do Cebraspe e calcula cada linha.
// Ordem das linhas igual à dos livros e da banca: começa em V (P: V V F F; Q: V F V F).

export const v = (nome) => ({ op: 'var', nome });
export const nao = (a) => ({ op: 'nao', a });
export const e = (a, b) => ({ op: 'e', a, b });
export const ou = (a, b) => ({ op: 'ou', a, b });
export const se = (a, b) => ({ op: 'se', a, b });
export const sse = (a, b) => ({ op: 'sse', a, b });
export const oux = (a, b) => ({ op: 'oux', a, b });

export const SIMBOLO = { e: '∧', ou: '∨', se: '→', sse: '↔', oux: '⊻' };

/** Texto da proposição. Parênteses só onde precisa (subfórmula binária dentro de outra). */
export function texto(f, dentro = false) {
    if (f.op === 'var') return f.nome;
    if (f.op === 'nao') return `¬${texto(f.a, true)}`;
    const t = `${texto(f.a, true)} ${SIMBOLO[f.op]} ${texto(f.b, true)}`;
    return dentro ? `(${t})` : t;
}

/** Valor da proposição numa linha ({ P: true, Q: false }). */
export function valor(f, linha) {
    switch (f.op) {
    case 'var': return Boolean(linha[f.nome]);
    case 'nao': return !valor(f.a, linha);
    case 'e': return valor(f.a, linha) && valor(f.b, linha);
    case 'ou': return valor(f.a, linha) || valor(f.b, linha);
    case 'se': return !valor(f.a, linha) || valor(f.b, linha);
    case 'sse': return valor(f.a, linha) === valor(f.b, linha);
    case 'oux': return valor(f.a, linha) !== valor(f.b, linha);
    default: throw new Error(`operador desconhecido: ${f.op}`);
    }
}

/** Proposições simples, na ordem em que aparecem (P, Q, R...). */
export function variaveis(...fs) {
    const vistas = [];
    const andar = (f) => { if (f.op === 'var') { if (!vistas.includes(f.nome)) vistas.push(f.nome); return; } andar(f.a); if (f.b) andar(f.b); };
    fs.forEach(andar);
    return vistas.sort();
}

/** As 2^n linhas, começando em tudo V. */
export function linhas(vars) {
    const n = vars.length, saida = [];
    for (let i = 0; i < 2 ** n; i++) {
        const l = {};
        vars.forEach((nome, j) => { l[nome] = ((i >> (n - 1 - j)) & 1) === 0; });
        saida.push(l);
    }
    return saida;
}

/** Tabela: { vars, linhas, colunas: [{ texto, valores }] } das colunas pedidas (na ordem dada). */
export function tabela(colunas) {
    const vars = variaveis(...colunas);
    const ls = linhas(vars);
    return { vars, linhas: ls, colunas: colunas.map((f) => ({ texto: texto(f), valores: ls.map((l) => valor(f, l)) })) };
}

/** Tautologia (sempre V), contradição (sempre F) ou contingência. */
export function classe(f) {
    const vs = linhas(variaveis(f)).map((l) => valor(f, l));
    return vs.every(Boolean) ? 'tautologia' : vs.some(Boolean) ? 'contingência' : 'contradição';
}

/** Duas proposições são equivalentes se dão o mesmo valor em todas as linhas. */
export function equivalentes(f, g) {
    return linhas(variaveis(f, g)).every((l) => valor(f, l) === valor(g, l));
}

export const VF = (b) => (b ? 'V' : 'F');
