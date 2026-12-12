const acorn=require('acorn'),fs=require('fs');const f=process.argv[2];const src=fs.readFileSync(f,'utf8');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module',locations:true});
for(const n of ast.body){const d=n.type==='ExportNamedDeclaration'?n.declaration:n;if(n.type==='ImportDeclaration')continue;
 if(d&&d.type==='FunctionDeclaration')continue;console.log(n.loc.start.line, src.split('\n')[n.loc.start.line-1].trim().slice(0,110));}
