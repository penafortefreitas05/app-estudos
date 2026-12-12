// Para cada módulo, confere se os nomes importados de outro módulo do app existem lá como exportação
const acorn=require('acorn'),fs=require('fs'),path=require('path');const R='/home/claude/app-estudos/js/';
const exp={};const parse=f=>acorn.parse(fs.readFileSync(f,'utf8'),{ecmaVersion:'latest',sourceType:'module'});
const arqs=[...fs.readdirSync(R).filter(f=>f.endsWith('.js')).map(f=>R+f),...fs.readdirSync(R+'lab').filter(f=>f.endsWith('.js')).map(f=>R+'lab/'+f)];
for(const f of arqs){const s=new Set();for(const n of parse(f).body){if(n.type==='ExportNamedDeclaration'){const d=n.declaration;if(d){if(d.id)s.add(d.id.name);if(d.declarations)d.declarations.forEach(x=>s.add(x.id.name));}(n.specifiers||[]).forEach(x=>s.add(x.exported.name));}}exp[f]=s;}
let falta=0;for(const f of arqs){for(const n of parse(f).body){if(n.type!=='ImportDeclaration'||!n.source.value.startsWith('.'))continue;const alvo=path.resolve(path.dirname(f),n.source.value);if(!exp[alvo])continue;
 for(const s of n.specifiers){if(s.type!=='ImportSpecifier')continue;if(!exp[alvo].has(s.imported.name)){falta++;const onde=Object.keys(exp).filter(k=>exp[k].has(s.imported.name)).map(k=>path.relative(R,k));console.log(path.relative(R,f),'importa',s.imported.name,'de',n.source.value,'→ está em',onde.join(','));}}}}
console.log('faltando:',falta);
