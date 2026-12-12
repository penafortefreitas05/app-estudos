const acorn = require('acorn'), walk = require('acorn-walk'), fs = require('fs');
const src = fs.readFileSync('/home/claude/app-estudos/js/app.js', 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const top = new Map(); // nome -> {linha, tipo}
const imports = new Set();
for (const n of ast.body) {
  const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
  if (!d) continue;
  if (n.type === 'ImportDeclaration') { n.specifiers.forEach(s => imports.add(s.local.name)); continue; }
  if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') top.set(d.id.name, { linha: d.loc.start.line, tipo: 'function' });
  if (d.type === 'VariableDeclaration') d.declarations.forEach(v => { if (v.id.type === 'Identifier') top.set(v.id.name, { linha: v.loc.start.line, tipo: d.kind }); });
}
// referências e escritas por statement de topo
const stmts = ast.body.filter(n => n.type !== 'ImportDeclaration').map(n => {
  const refs = new Set(), writes = new Set();
  walk.ancestor(n, {
    Identifier(node, anc) {
      const p = anc[anc.length - 2];
      if (p && p.type === 'MemberExpression' && p.property === node && !p.computed) return;
      if (p && (p.type === 'Property') && p.key === node && !p.computed && !p.shorthand) return;
      if (top.has(node.name)) refs.add(node.name);
    },
    AssignmentExpression(node) { if (node.left.type === 'Identifier') writes.add(node.left.name); },
    UpdateExpression(node) { if (node.argument.type === 'Identifier') writes.add(node.argument.name); },
  });
  return { ini: n.loc.start.line, fim: n.loc.end.line, refs, writes };
});
module.exports = { top, stmts, imports };
if (require.main === module) {
  const [a, b] = process.argv.slice(2).map(Number);
  const dentro = new Set([...top].filter(([k, v]) => v.linha >= a && v.linha <= b).map(([k]) => k));
  const usaDeFora = new Set(), escreveFora = new Set(), usadoFora = new Set();
  for (const s of stmts) {
    const inside = s.ini >= a && s.fim <= b;
    for (const r of s.refs) { if (inside && !dentro.has(r)) usaDeFora.add(r); if (!inside && dentro.has(r)) usadoFora.add(r); }
    for (const w of s.writes) { if (inside && top.has(w) && !dentro.has(w)) escreveFora.add(w); if (!inside && dentro.has(w)) escreveFora.add('(fora escreve) ' + w); }
  }
  console.log('declara:', dentro.size, '| usa de fora:', [...usaDeFora].join(', '));
  console.log('usado fora:', [...usadoFora].join(', '));
  console.log('escritas cruzadas:', [...escreveFora].join(', '));
}
