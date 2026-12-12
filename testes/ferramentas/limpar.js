const acorn=require('acorn'),walk=require('acorn-walk'),fs=require('fs');const f=process.argv[2];let src=fs.readFileSync(f,'utf8');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module'});const usados=new Set();
for(const n of ast.body){if(n.type==='ImportDeclaration')continue;walk.full(n,x=>{if(x.type==='Identifier')usados.add(x.name);});}
for(const n of ast.body) if(n.type==='ExportNamedDeclaration'&&n.specifiers) n.specifiers.forEach(s=>usados.add(s.local.name));
const edits=[];
for(const n of ast.body){ if(n.type!=='ImportDeclaration'||!n.specifiers.length)continue;
  const fica=n.specifiers.filter(s=>usados.has(s.local.name)); if(fica.length===n.specifiers.length)continue;
  const nomes=fica.map(s=>s.type==='ImportDefaultSpecifier'?null:(s.imported.name===s.local.name?s.local.name:`${s.imported.name} as ${s.local.name}`));
  let novo = fica.length ? `import { ${nomes.join(', ')} } from '${n.source.value}';` : `import '${n.source.value}';`;
  if (fica.some(s=>s.type!=='ImportSpecifier')) { console.error('pulado (default/namespace):', n.source.value); continue; }
  edits.push([n.start,n.end,novo]); }
edits.sort((a,b)=>b[0]-a[0]).forEach(([s,e,t])=>{src=src.slice(0,s)+t+src.slice(e);});
fs.writeFileSync(f,src);console.log('declarações mexidas:',edits.length, edits.filter(e=>e[2].startsWith("import '")).map(e=>e[2]).join(' '));
