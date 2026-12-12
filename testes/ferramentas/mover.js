// Move um trecho de topo do app.js (linhas a..b) para js/<arquivo>, sem reescrever o código.
// node mover.js a b arquivo.js "Comentário do cabeçalho"
const acorn = require('acorn'), walk = require('acorn-walk'), fs = require('fs');
const APP = '/home/claude/app-estudos/js/app.js';
const [a, b] = process.argv.slice(2, 4).map(Number), arq = process.argv[4], titulo = process.argv[5] || '';
let src = fs.readFileSync(APP, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const linhas = src.split('\n');
// declarações de topo e imports
const top = new Map(), imp = new Map(); // nome -> {no, linha}
for (const n of ast.body) {
  if (n.type === 'ImportDeclaration') { n.specifiers.forEach(s => imp.set(s.local.name, { fonte: n.source.value, nome: s.imported ? s.imported.name : 'default' })); continue; }
  const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n; if (!d) continue;
  const reg = (nome) => top.set(nome, { stmt: n, exportado: n.type === 'ExportNamedDeclaration' });
  if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') reg(d.id.name);
  if (d.type === 'VariableDeclaration') d.declarations.forEach(v => v.id.type === 'Identifier' && reg(v.id.name));
}
// os statements do trecho precisam caber inteiros
const doTrecho = ast.body.filter(n => n.loc.start.line >= a && n.loc.end.line <= b);
for (const n of ast.body) if (n.loc.start.line < a && n.loc.end.line >= a || n.loc.start.line <= b && n.loc.end.line > b) { console.error('statement cruza a borda:', n.loc.start.line, n.loc.end.line); process.exit(1); }
const dentro = new Set([...top].filter(([k, v]) => v.stmt.loc.start.line >= a && v.stmt.loc.end.line <= b).map(([k]) => k));
function refs(nodes) {
  const r = new Set();
  for (const n of nodes) walk.ancestor(n, { Identifier(node, anc) {
    const p = anc[anc.length - 2];
    if (p && p.type === 'MemberExpression' && p.property === node && !p.computed) return;
    if (p && p.type === 'Property' && p.key === node && !p.computed && !p.shorthand) return;
    if (p && p.type === 'MethodDefinition' && p.key === node) return;
    r.add(node.name);
  } });
  return r;
}
const usadosDentro = refs(doTrecho);
const fora = ast.body.filter(n => n.type !== 'ImportDeclaration' && !(n.loc.start.line >= a && n.loc.end.line <= b));
const usadosFora = refs(fora);
const daApp = [...usadosDentro].filter(n => top.has(n) && !dentro.has(n)).sort();
const deImports = [...usadosDentro].filter(n => imp.has(n) && !top.has(n) && !dentro.has(n));
const exportar = [...dentro].filter(n => usadosFora.has(n)).sort();
// imports do módulo novo, agrupados por fonte
const porFonte = new Map();
for (const n of deImports) { const i = imp.get(n); const f = i.fonte; if (!porFonte.has(f)) porFonte.set(f, []); porFonte.get(f).push(i.nome === n ? n : `${i.nome} as ${n}`); }
let cab = `// ============================================================\n// js/${arq} - ${titulo}\n// ============================================================\n// Saiu do app.js na refatoração parte 3 (12/2026), sem reescrever o código.\n`;
for (const [f, ns] of porFonte) cab += `import { ${ns.sort().join(', ')} } from '${f}';\n`;
if (daApp.length) cab += `import { ${daApp.join(', ')} } from './app.js';\n`;
// corpo: linhas a..b, com export nas declarações usadas fora
const trechoLinhas = linhas.slice(a - 1, b);
const marcar = new Set();
for (const n of exportar) { const st = top.get(n).stmt; if (!top.get(n).exportado) marcar.add(st.loc.start.line); }
const corpo = trechoLinhas.map((l, i) => marcar.has(a + i) ? l.replace(/^(\s*)(async function|function|const|let|class)\b/, '$1export $2') : l).join('\n');
fs.writeFileSync('/home/claude/app-estudos/js/' + arq, cab + '\n' + corpo.replace(/^\n+/, '') + '\n');
// app.js: tira o trecho, exporta o que o módulo usa, importa o que o módulo exporta
const exportarApp = new Set(daApp.filter(n => !top.get(n).exportado).map(n => top.get(n).stmt.loc.start.line));
const novas = [];
linhas.forEach((l, i) => {
  const ln = i + 1;
  if (ln >= a && ln <= b) { if (ln === a) novas.push(`// (${titulo}: agora em js/${arq})`); return; }
  novas.push(exportarApp.has(ln) ? l.replace(/^(\s*)(async function|function|const|let|class)\b/, '$1export $2') : l);
});
// import do módulo novo logo depois do último import de topo
const ultimoImport = Math.max(...ast.body.filter(n => n.type === 'ImportDeclaration').map(n => n.loc.end.line));
{ // sempre importa (mesmo sem nomes, o módulo precisa carregar)
  if (!exportar.length) { novas.splice(ultimoImport, 0, `import './${arq}';`); } else
  // ajusta o índice: linhas removidas estão depois dos imports
  novas.splice(ultimoImport, 0, `import { ${exportar.join(', ')} } from './${arq}';`);
}
fs.writeFileSync(APP, novas.join('\n'));
console.log(JSON.stringify({ arq, linhas: b - a + 1, daApp, deImports: [...porFonte.keys()], exportar }));
