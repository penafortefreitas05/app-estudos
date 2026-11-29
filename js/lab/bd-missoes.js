// ============================================================
// js/lab/bd-missoes.js - Laboratório de Banco de Dados, parte 1: consultas SQL (FocoPro, 29/11/2026)
// ============================================================
// Banco: "Empresa" (o mesmo do Laboratório SQL das questões). Respostas conferidas no SQLite.
// ctx = { tabelasVistas, execs: [{ sql, results, erro, estado }], historico, desafios }
//   results: [{ columns, values }] do SQL do aluno; estado: linhas [id, nome, salario, departamento_id] de empregado.

const num = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const chave = linha => JSON.stringify(linha.map(v => (v === null ? null : String(num(v)))));
// O último resultado de alguma execução bate com as linhas esperadas (sem olhar a ordem)? colunas: quais comparar.
export function bate(res, esperado, { colunas = null } = {}) {
    if (!res) return false;
    const corta = l => (colunas ? colunas.map(i => l[i]) : l);
    if (!colunas && res.columns.length !== esperado[0].length) return false;
    const a = res.values.map(l => chave(corta(l))).sort(), b = esperado.map(l => chave(l)).sort();
    return a.length === b.length && a.every((x, i) => x === b[i]);
}
const algum = (ctx, teste) => ctx.execs.some(e => !e.erro && e.results.some(teste));
const G = 'BD · Parte 1 · Consultas SQL';
const transacaoAberta = h => { let n = 0; h.forEach(c => { if (/^\s*begin\b/i.test(c)) n++; if (/^\s*(commit|end|rollback)\b/i.test(c)) n = 0; }); return n > 0; };

export const MISSOES_BD = [
    {
        id: 'bd-0', grupo: G, titulo: 'Primeiros passos: olhar e filtrar', tipo: 'tutorial',
        historia: 'Este é o banco da empresa da Ana: departamentos, empregados, projetos e quem trabalha em quê. Tudo roda de verdade aqui no aparelho (SQLite). Vamos olhar as tabelas e fazer as primeiras consultas.',
        inicial: '',
        objetivos: [
            { texto: 'Veja as tabelas do banco', como: 'Toque em "Ver tabelas" (à esquerda). Repare: cada tabela tem colunas; cada linha é um registro.', ok: ctx => ctx.tabelasVistas },
            { texto: 'Liste todos os empregados', como: 'No editor, escreva SELECT * FROM empregado; e toque em "▶ Executar" (ou Ctrl+Enter). O * quer dizer "todas as colunas".', ok: ctx => algum(ctx, r => r.values.length === 8 && r.columns.includes('salario')) },
            { texto: 'Só nome e salário de quem é do departamento 1', como: 'SELECT nome, salario FROM empregado WHERE departamento_id = 1;  O WHERE filtra as linhas; a lista depois do SELECT escolhe as colunas.', ok: ctx => algum(ctx, r => bate(r, [['Ana', 15000], ['Bruno', 9000], ['Carla', 9000]])) }
        ],
        dicas: ['Termine cada comando com ponto e vírgula.', 'Se der erro, a mensagem diz o que faltou: leia e corrija.'],
        pergunta: { texto: 'No SELECT, o que o WHERE faz?', opcoes: ['Filtra as LINHAS que entram no resultado', 'Escolhe as COLUNAS que aparecem', 'Ordena o resultado'], certa: 0,
            explicacao: 'SELECT escolhe colunas (projeção); WHERE escolhe linhas (seleção/restrição); ORDER BY ordena. Na álgebra relacional: projeção (π) e seleção (σ). Pegadinha clássica: "seleção" na álgebra é o WHERE, não o SELECT.' }
    },
    {
        id: 'bd-1', grupo: G, titulo: 'Prever antes de ver: o NULL', tipo: 'contas', travar: true,
        historia: 'A empresa tem 8 empregados. Quantas linhas esta consulta devolve? SELECT nome FROM empregado WHERE salario > 8000 OR salario <= 8000;  Parece que "pega todo mundo"... Olhe a tabela antes de responder.',
        inicial: 'SELECT nome FROM empregado WHERE salario > 8000 OR salario <= 8000;',
        desafios: [{ titulo: 'Quantas linhas a consulta devolve?', campos: [{ rotulo: 'Linhas', certo: '7', tipo: 'numero' }], msg: 'Isso: 7, não 8. Execute e veja quem ficou de fora.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Execute a consulta e ache quem sumiu', ok: ctx => algum(ctx, r => r.values.length === 7 && r.columns.length === 1) }
        ],
        dicas: ['Em "Ver tabelas", olhe a coluna salario da Eduarda.', 'NULL comparado com qualquer coisa não dá verdadeiro nem falso: dá "desconhecido". O WHERE só deixa passar verdadeiro.'],
        pergunta: { texto: 'Como achar quem está SEM salário?', opcoes: ['WHERE salario IS NULL', 'WHERE salario = NULL', 'WHERE salario = 0'], certa: 0,
            explicacao: 'NULL não é zero nem vazio: é "sem valor". Qualquer comparação com NULL (=, >, <=) dá desconhecido, e a linha some. Por isso a Eduarda (salário NULL) ficou de fora. Para testar NULL, só IS NULL ou IS NOT NULL. "= NULL" nunca é verdadeiro.' }
    },
    {
        id: 'bd-2', grupo: G, titulo: 'Chamado: "o relatório tem 32 linhas"', tipo: 'chamado',
        historia: 'O relatório de "empregado e o nome do departamento dele" deveria ter uma linha por empregado com departamento, mas saiu com 32 linhas e todo mundo aparece em todo departamento. A consulta já está no editor. Conserte.',
        inicial: 'SELECT e.nome, d.nome\nFROM empregado e, departamento d;',
        objetivos: [
            { texto: 'Execute a consulta original e veja o problema', ok: ctx => algum(ctx, r => r.values.length === 32) },
            { texto: 'Relatório certo: 7 linhas, cada empregado com o seu departamento', ok: ctx => algum(ctx, r => bate(r, [['Ana', 'Tecnologia'], ['Bruno', 'Tecnologia'], ['Carla', 'Tecnologia'], ['Diego', 'Financeiro'], ['Eduarda', 'Financeiro'], ['Fábio', 'Jurídico'], ['Bruno', 'Jurídico']])) }
        ],
        dicas: ['8 empregados × 4 departamentos = 32: cada linha de uma tabela casou com todas da outra.', 'Falta dizer QUAL departamento é de qual empregado: a ligação é e.departamento_id = d.id.', 'SELECT e.nome, d.nome FROM empregado e JOIN departamento d ON e.departamento_id = d.id;'],
        pergunta: { texto: 'Como se chama o que a consulta original fez?', opcoes: ['Produto cartesiano: todas as combinações de linhas das duas tabelas', 'Junção natural', 'União (UNION)'], certa: 0,
            explicacao: 'Sem a condição de junção, o banco combina cada linha de uma tabela com cada linha da outra (8 × 4 = 32). Isso é o produto cartesiano (CROSS JOIN). O JOIN com ON e.departamento_id = d.id fica só com as combinações em que a chave estrangeira bate. A Gabriela (sem departamento) some: INNER JOIN só mostra quem tem par.' }
    },
    {
        id: 'bd-3', grupo: G, titulo: 'Chamado: "a Auditoria sumiu do relatório"', tipo: 'chamado',
        historia: 'O relatório "quantos empregados cada departamento tem" está no editor. A diretora reclamou: a Auditoria não aparece. Ela tem 0 empregados e precisa aparecer com 0. Conserte (cuidado com a pegadinha do COUNT).',
        inicial: 'SELECT d.nome, COUNT(*)\nFROM departamento d\nJOIN empregado e ON e.departamento_id = d.id\nGROUP BY d.nome;',
        objetivos: [
            { texto: 'Execute a consulta original (3 departamentos)', ok: ctx => algum(ctx, r => r.values.length === 3 && r.columns.length === 2) },
            { texto: 'Relatório com os 4 departamentos e a Auditoria com 0', ok: ctx => algum(ctx, r => bate(r, [['Auditoria', 0], ['Financeiro', 2], ['Jurídico', 2], ['Tecnologia', 3]])) }
        ],
        dicas: ['O JOIN comum só traz departamento que tem empregado. Qual JOIN mantém TODAS as linhas da tabela da esquerda?', 'LEFT JOIN. Mas repare: com COUNT(*), a Auditoria aparece com 1. Por quê? O LEFT JOIN cria uma linha com o empregado todo NULL.', 'Conte uma coluna do empregado: COUNT(e.id). COUNT(coluna) não conta NULL.'],
        pergunta: { texto: 'Por que COUNT(*) dava 1 para a Auditoria e COUNT(e.id) dá 0?', opcoes: ['COUNT(*) conta linhas, inclusive a linha "vazia" do LEFT JOIN; COUNT(coluna) ignora NULL', 'COUNT(*) é mais lento', 'O LEFT JOIN duplica as linhas'], certa: 0,
            explicacao: 'LEFT (OUTER) JOIN mantém todo departamento; se não há empregado, as colunas de empregado vêm NULL. COUNT(*) conta a linha; COUNT(e.id) conta só valores não nulos. Na prova: INNER JOIN = só quem tem par; LEFT JOIN = todos da esquerda; COUNT(*) × COUNT(coluna) é pegadinha frequente.' }
    },
    {
        id: 'bd-4', grupo: G, titulo: 'Prever antes de ver: COUNT e AVG com NULL', tipo: 'contas', travar: true,
        historia: 'Preveja os três números de: SELECT COUNT(*), COUNT(salario), AVG(salario) FROM empregado;  Lembre que a Eduarda está sem salário (NULL). Depois execute.',
        inicial: 'SELECT COUNT(*), COUNT(salario), AVG(salario)\nFROM empregado;',
        desafios: [{ titulo: 'COUNT(*), COUNT(salario) e AVG(salario)', campos: [{ rotulo: 'COUNT(*)', certo: '8', tipo: 'numero' }, { rotulo: 'COUNT(salario)', certo: '7', tipo: 'numero' }, { rotulo: 'AVG(salario)', certo: '9500', tipo: 'numero' }], msg: 'Certo! Execute e confira.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Execute e confira os três números', ok: ctx => algum(ctx, r => bate(r, [[8, 7, 9500]])) }
        ],
        dicas: ['COUNT(*) conta linhas: todos os 8.', 'COUNT(salario) e AVG(salario) ignoram o NULL: 7 salários.', 'Soma dos 7 salários: 66.500. Média = 66.500 ÷ 7 = 9.500 (e não ÷ 8).'],
        pergunta: { texto: 'Se a empresa quisesse tratar "sem salário" como 0 na média, o que usaria?', opcoes: ['AVG(COALESCE(salario, 0))', 'AVG(salario IS NULL)', 'COUNT(salario) / 8'], certa: 0,
            explicacao: 'As funções de agregação (SUM, AVG, MIN, MAX, COUNT(coluna)) ignoram NULL. Por isso a média dividiu por 7. COALESCE troca NULL por um valor: AVG(COALESCE(salario, 0)) dividiria por 8 (8.312,50). No Oracle é NVL; no SQL Server, ISNULL.' }
    },
    {
        id: 'bd-5', grupo: G, titulo: 'Chamado: "deu erro no filtro do relatório"', tipo: 'chamado',
        historia: 'Querem os departamentos (pelo id) com MAIS de 1 empregado. A consulta do editor dá erro. Conserte.',
        inicial: 'SELECT departamento_id, COUNT(*)\nFROM empregado\nWHERE COUNT(*) > 1\nGROUP BY departamento_id;',
        objetivos: [
            { texto: 'Execute a original e leia o erro', ok: ctx => ctx.execs.some(e => e.erro && /aggregate/i.test(e.erro)) },
            { texto: 'Resultado certo: departamentos 1, 2 e 3', ok: ctx => algum(ctx, r => bate(r, [[1], [2], [3]], { colunas: [0] })) }
        ],
        dicas: ['O WHERE roda ANTES de agrupar: nessa hora ainda não existe COUNT de grupo.', 'Filtro sobre o resultado do grupo vai no HAVING, depois do GROUP BY.', 'SELECT departamento_id, COUNT(*) FROM empregado GROUP BY departamento_id HAVING COUNT(*) > 1;'],
        pergunta: { texto: 'Qual a diferença entre WHERE e HAVING?', opcoes: ['WHERE filtra linhas antes do agrupamento; HAVING filtra grupos depois', 'São a mesma coisa', 'HAVING só funciona sem GROUP BY'], certa: 0,
            explicacao: 'Ordem lógica: FROM → WHERE (linhas) → GROUP BY → HAVING (grupos) → SELECT → ORDER BY. Função de agregação no WHERE dá erro. Repare também: o grupo de quem não tem departamento (NULL, só a Gabriela) tem 1 e ficou de fora.' }
    },
    {
        id: 'bd-6', grupo: G, titulo: 'Chamado: "o aumento foi para todo mundo"', tipo: 'chamado',
        historia: 'O estagiário abriu uma transação (BEGIN) e rodou UPDATE empregado SET salario = salario * 1.1; sem WHERE: todo mundo ganhou 10%. Ainda não deu COMMIT. Desfaça e aplique o aumento certo: só o Financeiro (departamento 2). Termine confirmando a transação.',
        inicial: 'SELECT nome, salario, departamento_id FROM empregado;',
        historicoInicial: ['BEGIN;', 'UPDATE empregado SET salario = salario * 1.1;'],
        objetivos: [
            { texto: 'Veja o estrago (salários com 10% a mais)', ok: ctx => ctx.execs.length > 0 },
            { texto: 'Desfaça a transação', ok: ctx => ctx.historico.some(c => /^\s*rollback\b/i.test(c)) },
            { texto: 'Salários certos: só o Financeiro com 10% a mais, e transação fechada', ok: ctx => {
                const est = ctx.execs.length ? ctx.execs[ctx.execs.length - 1].estado : [];
                const sal = Object.fromEntries(est.map(l => [l[0], l[2] === null ? null : Math.round(l[2] * 100) / 100]));
                return !transacaoAberta(ctx.historico) && sal[1] === 15000 && sal[4] === 13200 && sal[5] === null && sal[6] === 7000 && sal[7] === 8500;
            } }
        ],
        dicas: ['Enquanto não há COMMIT, dá para voltar tudo: ROLLBACK;', 'Depois: UPDATE empregado SET salario = salario * 1.1 WHERE departamento_id = 2;', 'Se quiser fazer dentro de uma transação, abra com BEGIN; e feche com COMMIT;. Sem BEGIN, cada comando já confirma sozinho.'],
        pergunta: { texto: 'O que o ROLLBACK garante?', opcoes: ['Que a transação é desfeita por inteiro, como se não tivesse acontecido (atomicidade)', 'Que os dados ficam salvos para sempre (durabilidade)', 'Que ninguém mais lê a tabela'], certa: 0,
            explicacao: 'Transação = tudo ou nada. COMMIT confirma; ROLLBACK desfaz tudo desde o BEGIN. É o "A" do ACID (atomicidade). Os outros: consistência, isolamento e durabilidade (depois do COMMIT, sobrevive a falhas). E a lição prática: UPDATE e DELETE sem WHERE atingem a tabela inteira.' }
    }
];
