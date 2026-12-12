// Para um trecho: quais nomes do app.js são lidos JÁ na carga (fora de funções)?
const acorn = require('acorn'), walk = require('acorn-walk'), fs = require('fs');
const { top } = require('./an.js');
const src = fs.readFileSync('/home/claude/app-estudos/js/app.js', 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const [a, b] = process.argv.slice(2).map(Number);
const dentro = new Set([...top].filter(([k, v]) => v.linha >= a && v.linha <= b).map(([k]) => k));
const imediato = new Set();
for (const n of ast.body) {
  if (n.loc.start.line < a || n.loc.end.line > b) continue;
  if (n.type === 'FunctionDeclaration' || (n.type === 'ExportNamedDeclaration' && n.declaration && n.declaration.type === 'FunctionDeclaration')) continue;
  walk.ancestor(n, { Identifier(node, anc) {
    if (anc.some(x => /Function/.test(x.type))) return;
    const p = anc[anc.length - 2];
    if (p && p.type === 'MemberExpression' && p.property === node && !p.computed) return;
    if (p && p.type === 'Property' && p.key === node && !p.computed && !p.shorthand) return;
    if (top.has(node.name) && !dentro.has(node.name)) imediato.add(node.name + '@' + node.loc.start.line);
  } });
}
console.log('lido na carga:', [...imediato].join(', ') || 'nada');
