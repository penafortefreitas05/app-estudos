// Checagens de js/abertura-assunto.js (v286: Aprender 4.0, abertura do assunto) (node testes/e2e/abertura.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const fs = await import('node:fs');
const A = await import(new URL('../../js/abertura-assunto.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const cartoes = JSON.parse(fs.readFileSync(new URL('../../data/aprender-cartoes.json', import.meta.url)));
const resumos = JSON.parse(fs.readFileSync(new URL('../../data/resumos-assunto.json', import.meta.url)));
const proprio = JSON.parse(fs.readFileSync(new URL('../../data/aprender-assuntos.json', import.meta.url)));
const doAssunto = (m, a) => ({ materia: m, assunto: a, cartoes: cartoes.filter(c => c.materia === m && c.assunto === a) });

t('frase central sem o exemplo', A.fraseCentral('Decisão da Administração. Exemplo: alvará.'), 'Decisão da Administração.');
t('frase central com Ex.:', A.fraseCentral('O programa que gerencia. Ex.: PostgreSQL.'), 'O programa que gerencia.');

// 1. Dir. Adm.: conteúdo próprio (minuto + esquema + confusões)
const da = doAssunto('Direito Administrativo', 'Conceito, requisitos e atributos');
const cDa = { ...proprio.assuntos[0] };
const mem1 = { 'card-dad-n1-001': { n: 1 }, 'card-dad-n1-004': { n: 3 } };
const d1 = A.montarAbertura(da, cDa, { numeros: { total: 7, feitas: 3, respostas: 14, certas: 13 }, memoria: mem1 });
t('5 cartões', d1.cartoes.length, 5);
t('estados pela memória', d1.cartoes.map(x => x.estado), ['aprendendo', 'novo', 'novo', 'firme', 'novo']);
t('1 firme', d1.firmes, 1);
t('minuto próprio', d1.minuto.startsWith('Ato administrativo é uma decisão'), true);
t('esquema com 2 partes de blocos e a ligação', d1.esquema.partes.map(p => p.ligacao || (p.blocos || []).length), [5, 'o ato fica pronto', 4]);
t('com esquema não repete a lista de conceitos', d1.conceitos.length, 0);
t('4 confusões escritas', d1.confusoes.map(x => x.a), ['Requisito', 'Motivo', 'Desvio de finalidade', 'Anular']);

// 2. Assunto com resumo (resumos-assunto.json) e sem conteúdo próprio
const r = resumos.find(x => x.assunto === 'Conceitos de SGBD');
const sg = doAssunto(r.materia, r.assunto);
const d2 = A.montarAbertura(sg, { resumo: r.resumo, naoConfundir: r.nao_confundir, palavras: r.palavras_chave, pegadinha: r.pegadinha });
t('minuto = resumo do assunto', d2.minuto, r.resumo);
t('sem esquema: conceitos em uma linha', d2.conceitos.length, sg.cartoes.length);
t('confusões do resumo (conceito: o que faz)', d2.confusoes[0], { a: r.nao_confundir[0].conceito, b: '', dif: r.nao_confundir[0].faz });
t('palavras e pegadinha', [Boolean(d2.palavras), Boolean(d2.pegadinha)], [true, true]);

// 3. Sem conteúdo nenhum: só os cartões
const d3 = A.montarAbertura(da, undefined);
t('sem conteúdo: minuto vazio', d3.minuto, '');
t('sem conteúdo: conceitos dos cartões', d3.conceitos[0], { id: 'card-dad-n1-001', conceito: 'Ato administrativo', linha: 'Decisão da Administração, com poder público, que cria, muda ou extingue direitos.', estado: 'novo' });
t('confusões dos cartões, sem par repetido (Requisitos × Atributos uma vez só)', d3.confusoes.map(x => `${x.a} × ${x.b}`), ['Ato administrativo × Ato material', 'Requisitos: COM-FI-FOR-M-OB × Atributos', 'Motivo do ato × Motivação', 'Atributos: PATI × Requisitos']);
t('no máximo 4 confusões', d3.confusoes.length <= 4, true);

// 4. HTML: botões e avisos
const h1 = A.htmlAbertura(d1, { podePraticar: true });
t('botão começar com o número de cartões', h1.includes('Começar os 5 cartões'), true);
t('botão das questões', h1.includes('Já sei: ir direto às questões'), true);
t('aviso de repetição (14 respostas em 3 de 7)', h1.includes('Só 3 de 7 questões'), true);
t('4 nunca feitas', h1.includes('4 que você nunca fez'), true);
const h3 = A.htmlAbertura(d3, { podePraticar: false });
t('sem praticar, sem o botão de questões', h3.includes('ir direto às questões'), false);
t('sem esquema mostra os conceitos', h3.includes('Os conceitos em uma linha'), true);
t('texto escapado', A.htmlAbertura({ ...d3, assunto: '<b>x</b>' }).includes('&lt;b&gt;x&lt;/b&gt;'), true);

// 5. Cobertura real: quantos assuntos com cartões ganham "em 1 minuto"
const chaves = new Set(cartoes.map(c => `${c.materia}|${c.assunto}`));
const comResumo = [...chaves].filter(k => resumos.some(x => `${x.materia}|${x.assunto}` === k) || proprio.assuntos.some(x => `${x.materia}|${x.assunto}` === k)).length;
console.log(`cobertura: ${comResumo} de ${chaves.size} assuntos com "em 1 minuto"`);
console.log(`abertura.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
