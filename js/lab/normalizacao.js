// ============================================================
// js/lab/normalizacao.js - Laboratório de BD, parte 3: normalização (FocoPro, 29/11/2026)
// ============================================================
// Puro (sem tela). Confere tabelas montadas pelo aluno contra as dependências funcionais (DF) do problema.
//   1FN: atributo multivalorado (lista) só pode ficar numa tabela em que ele faz parte da chave.
//   2FN: nenhum atributo fora da chave depende de PARTE da chave (dependência parcial).
//   3FN: nenhum atributo fora da chave depende de outro atributo que não é chave (dependência transitiva).
// E a decomposição: todos os atributos aparecem, cada DF fica inteira numa tabela (preservação)
// e alguma tabela guarda a chave original (junção sem perda).
// As DF valem para o problema todo: dentro de uma tabela, usa-se o fecho dos atributos dela.

export function fecho(attrs, dfs) {
    const f = new Set(attrs); let mudou = true;
    while (mudou) { mudou = false; for (const d of dfs) if (d.de.every(a => f.has(a)) && d.para.some(a => !f.has(a))) { d.para.forEach(a => f.add(a)); mudou = true; } }
    return f;
}
const subconjuntos = xs => xs.reduce((acc, x) => acc.concat(acc.map(s => [...s, x])), [[]]);
const contem = (grande, peq) => peq.every(a => grande.includes(a));

// Confere uma tabela { nome, attrs, chave }. Devolve { fn (0 a 3), problemas: [texto], chaveOk }
export function conferirTabela(t, problema) {
    const { dfs, multivalorados = [] } = problema;
    const attrs = t.attrs, chave = t.chave.filter(a => attrs.includes(a));
    const problemas = [];
    if (!attrs.length) return { fn: 0, problemas: ['Tabela vazia: marque as colunas.'], chaveOk: false };
    if (!chave.length) return { fn: 0, problemas: ['Falta a chave primária: marque 🔑 em pelo menos uma coluna.'], chaveOk: false };
    const fc = fecho(chave, dfs);
    const mvT = multivalorados.filter(a => attrs.includes(a) && !chave.includes(a));
    const chaveOk = attrs.every(a => fc.has(a) || mvT.includes(a));
    if (!chaveOk) problemas.push(`A chave (${chave.join(', ')}) não determina ${attrs.filter(a => !fc.has(a) && !mvT.includes(a)).join(', ')}: com ela não dá para achar uma linha só.`);
    // chave mínima?
    const menor = chave.length > 1 ? subconjuntos(chave).find(s => s.length && s.length < chave.length && attrs.every(a => fecho(s, dfs).has(a))) : null;
    if (chaveOk && menor) problemas.push(`A chave tem coluna sobrando: ${menor.join(', ')} já basta.`);
    // 1FN
    const mv = mvT;
    if (mv.length) { problemas.push(`1FN: "${mv.join(', ')}" guarda uma lista de valores na mesma célula. Leve para uma tabela em que ele faça parte da chave (uma linha por valor).`); return { fn: 0, problemas, chaveOk }; }
    if (!chaveOk || menor) return { fn: 1, problemas, chaveOk };
    const fora = attrs.filter(a => !chave.includes(a));
    // 2FN: atributo fora da chave determinado por parte da chave
    for (const s of subconjuntos(chave).filter(s => s.length && s.length < chave.length)) {
        const dep = fora.filter(a => fecho(s, dfs).has(a));
        if (dep.length) { problemas.push(`2FN: ${dep.join(', ')} ${dep.length > 1 ? 'dependem' : 'depende'} só de ${s.join(', ')}, que é PARTE da chave (dependência parcial).`); return { fn: 1, problemas, chaveOk }; }
    }
    // 3FN: atributo fora da chave determinado por atributos que não são superchave (e não é a própria chave)
    for (const x of subconjuntos(attrs).filter(s => s.length && s.length < attrs.length)) {
        if (contem(x, chave)) continue; // contém a chave: superchave
        const fx = fecho(x, dfs);
        if (attrs.every(a => fx.has(a))) continue; // superchave
        const dep = fora.filter(a => !x.includes(a) && fx.has(a));
        if (dep.length && x.some(a => fora.includes(a))) { problemas.push(`3FN: ${dep.join(', ')} ${dep.length > 1 ? 'dependem' : 'depende'} de ${x.join(', ')}, que não é chave (dependência transitiva).`); return { fn: 2, problemas, chaveOk }; }
    }
    return { fn: 3, problemas, chaveOk };
}

// Confere a decomposição inteira
export function conferirTudo(tabelas, problema) {
    const todos = problema.attrs;
    const usados = new Set(tabelas.flatMap(t => t.attrs));
    const faltam = todos.filter(a => !usados.has(a));
    const dfsPerdidas = [];
    for (const d of problema.dfs) for (const a of d.para) if (!tabelas.some(t => contem(t.attrs, [...d.de, a]))) dfsPerdidas.push(`${d.de.join(', ')} → ${a}`);
    const semPerda = tabelas.some(t => contem(t.attrs, problema.chave));
    const porTabela = tabelas.map(t => ({ nome: t.nome, ...conferirTabela(t, problema) }));
    const fnMin = porTabela.length ? Math.min(...porTabela.map(t => t.fn)) : 0;
    return { porTabela, faltam, dfsPerdidas, semPerda, fnMin, ok: !faltam.length && !dfsPerdidas.length && semPerda && porTabela.every(t => t.chaveOk) };
}
