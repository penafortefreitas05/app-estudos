const acorn=require('acorn'),fs=require('fs');const src=fs.readFileSync('/home/claude/app-estudos/js/app.js','utf8');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module',locations:true});const [a,b]=process.argv.slice(2).map(Number);
for(const n of ast.body){if(n.loc.start.line<a||n.loc.end.line>b)continue;const d=n.type==='ExportNamedDeclaration'?n.declaration:n;
 if(d&&d.type==='FunctionDeclaration')continue;
 let t=d?d.type:n.type; if(d&&d.type==='VariableDeclaration'){const i=d.declarations.map(x=>x.init?x.init.type:'-');t+=' '+d.declarations.map(x=>x.id.name).join(',')+' = '+i.join(',');}
 console.log(n.loc.start.line+'-'+n.loc.end.line, t, src.split('\n')[n.loc.start.line-1].trim().slice(0,90));}
