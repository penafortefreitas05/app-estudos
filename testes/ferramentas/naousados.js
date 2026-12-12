const acorn=require('acorn'),walk=require('acorn-walk'),fs=require('fs');const f=process.argv[2];const src=fs.readFileSync(f,'utf8');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module',locations:true});const usados=new Set();
for(const n of ast.body){if(n.type==='ImportDeclaration')continue;walk.full(n,x=>{if(x.type==='Identifier')usados.add(x.name);});}
// também nomes reexportados
for(const n of ast.body) if(n.type==='ExportNamedDeclaration'&&n.specifiers) n.specifiers.forEach(s=>usados.add(s.local.name));
const sobra=[];for(const n of ast.body)if(n.type==='ImportDeclaration')n.specifiers.forEach(s=>{if(!usados.has(s.local.name))sobra.push(s.local.name+' ('+n.source.value+')');});
console.log(sobra.join(', ')||'nenhum');
