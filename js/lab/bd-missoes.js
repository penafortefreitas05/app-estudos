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

// ============================================================
// Parte 2 · Transações concorrentes (29/11/2026)
// ============================================================
// ctx (módulo tx) = { sims: [{ nivel, r (resumo), t2leu }], desafios }
const GT = 'BD · Parte 2 · Transações concorrentes';
const DEP = { T1: [{ tipo: 'ler' }, { tipo: 'escrever', delta: 10 }, { tipo: 'commit' }], T2: [{ tipo: 'ler' }, { tipo: 'escrever', delta: 20 }, { tipo: 'commit' }] };
const SUJA = { T1: [{ tipo: 'escrever', delta: 50 }, { tipo: 'rollback' }], T2: [{ tipo: 'ler' }, { tipo: 'commit' }] };
const RELAT = { T1: [{ tipo: 'ler' }, { tipo: 'ler' }, { tipo: 'commit' }], T2: [{ tipo: 'escrever', delta: 30 }, { tipo: 'commit' }] };
const sim = (ctx, f) => ctx.sims.some(f);

export const MISSOES_TX = [
    {
        id: 'tx-0', modulo: 'tx', grupo: GT, titulo: 'Primeiros passos: duas transações, um saldo', tipo: 'tutorial',
        historia: 'O saldo da conta é 100. Duas transações chegam ao mesmo tempo: T1 deposita 10 e T2 deposita 20. Cada uma LÊ o saldo, ESCREVE "lido + depósito" e dá COMMIT. Você decide a ordem dos passos, como o SGBD faria.',
        inicio: () => ({ roteiro: DEP, nivel: 'RC' }),
        objetivos: [
            { texto: 'Rode T1 inteira e depois T2 inteira', como: 'Toque 3 vezes em "Próximo de T1" e depois 3 vezes em "Próximo de T2". Olhe a linha do tempo e o saldo no banco.', ok: ctx => sim(ctx, s => s.r.terminou && s.r.final === 130) },
            { texto: 'Leia o resultado: 100 + 10 + 20 = 130', como: 'Quando as duas terminam, o quadro compara o saldo final com o esperado.', ok: ctx => sim(ctx, s => s.r.terminou && s.r.final === 130 && !s.r.perdida) }
        ],
        dicas: ['Cada transação só enxerga o que leu. "Escrever" usa o valor que ELA leu, não o saldo atual do banco.'],
        pergunta: { texto: 'Uma depois da outra, sem misturar passos: como se chama esse escalonamento?', opcoes: ['Serial: sempre correto, mas sem concorrência', 'Concorrente', 'Deadlock'], certa: 0,
            explicacao: 'Escalonamento serial = uma transação inteira, depois a outra. É sempre correto. O SGBD quer misturar passos (concorrência) para ganhar desempenho; o problema começa aí. Um escalonamento concorrente é "serializável" quando dá o mesmo resultado de algum serial.' }
    },
    {
        id: 'tx-1', modulo: 'tx', grupo: GT, titulo: 'Chamado: "um depósito sumiu"', tipo: 'chamado',
        historia: 'Os dois depósitos (10 e 20) caíram no mesmo segundo e o saldo terminou em 120, não 130. O banco usa READ COMMITTED. Reproduza o problema misturando os passos e depois mostre que o SERIALIZABLE não deixa isso acontecer.',
        inicio: () => ({ roteiro: DEP, nivel: 'RC' }),
        objetivos: [
            { texto: 'Reproduza: termine com um depósito perdido em READ COMMITTED', ok: ctx => sim(ctx, s => s.nivel === 'RC' && s.r.perdida) },
            { texto: 'Mesma mistura de passos em SERIALIZABLE, sem depósito perdido', ok: ctx => sim(ctx, s => s.nivel === 'SER' && s.r.terminou && !s.r.perdida) }
        ],
        dicas: ['O problema aparece quando as DUAS leem antes de alguma escrever: T1 lê, T2 lê, T1 escreve e confirma, T2 escreve e confirma.', 'Troque o nível para SERIALIZABLE (ele recomeça) e tente a mesma ordem. Leia o que o SGBD faz quando os dois esperam um pelo outro.'],
        pergunta: { texto: 'Como o SERIALIZABLE evitou o depósito perdido?', opcoes: ['Com bloqueios: um esperou o outro e, no impasse, o SGBD desfez uma transação, que teria de tentar de novo', 'Somando os dois depósitos sozinho', 'Ignorando a segunda escrita'], certa: 0,
            explicacao: 'Atualização perdida (lost update): duas transações leem o mesmo valor e a escrita de uma apaga a da outra. Com bloqueio compartilhado na leitura, nenhuma consegue escrever enquanto a outra segura o saldo; o impasse vira deadlock e o SGBD desfaz uma (vítima). Nada se perde: a vítima é repetida. Mais isolamento = mais correção, menos concorrência.' }
    },
    {
        id: 'tx-2', modulo: 'tx', grupo: GT, titulo: 'Prever antes de ver: a leitura suja', tipo: 'contas', travar: true,
        historia: 'T1 escreve "saldo + 50" e depois desiste (ROLLBACK). No meio, T2 lê o saldo para um relatório. O banco está em READ UNCOMMITTED. Se T2 ler DEPOIS da escrita de T1 e ANTES do ROLLBACK, que valor ela vê?',
        inicio: () => ({ roteiro: SUJA, nivel: 'RU' }),
        desafios: [{ titulo: 'Em READ UNCOMMITTED, que valor T2 lê?', campos: [{ rotulo: 'Valor lido', certo: '150', tipo: 'numero' }], msg: 'Isso: 150, um dinheiro que nunca existiu. Faça na tela e depois repita em READ COMMITTED.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Faça a leitura suja em READ UNCOMMITTED', ok: ctx => sim(ctx, s => s.nivel === 'RU' && s.r.leituraSuja) },
            { texto: 'Mesma ordem em READ COMMITTED: T2 lê 100', ok: ctx => sim(ctx, s => s.nivel === 'RC' && s.r.terminou && s.t2leu === 100) }
        ],
        dicas: ['Ordem: T1 escreve, T2 lê, T1 dá ROLLBACK, T2 dá COMMIT.'],
        pergunta: { texto: 'Qual é o nível MAIS BAIXO que impede a leitura suja?', opcoes: ['READ COMMITTED', 'READ UNCOMMITTED', 'SERIALIZABLE'], certa: 0,
            explicacao: 'Leitura suja (dirty read) = ler o que outra transação escreveu e ainda não confirmou. Se ela desfaz, quem leu usou um valor que nunca existiu. READ UNCOMMITTED permite; a partir de READ COMMITTED, não.' }
    },
    {
        id: 'tx-3', modulo: 'tx', grupo: GT, titulo: 'Chamado: "o relatório mostrou dois saldos"', tipo: 'chamado',
        historia: 'Um relatório (T1) lê o saldo duas vezes na mesma transação e mostrou valores diferentes. No meio, um depósito de 30 (T2) foi confirmado. O banco usa READ COMMITTED. Reproduza e evite subindo o nível.',
        inicio: () => ({ roteiro: RELAT, nivel: 'RC' }),
        objetivos: [
            { texto: 'Reproduza as duas leituras diferentes em READ COMMITTED', ok: ctx => sim(ctx, s => s.nivel === 'RC' && s.r.naoRepetivel) },
            { texto: 'Evite em REPEATABLE READ (mesma ideia de ordem)', ok: ctx => sim(ctx, s => s.nivel === 'RR' && s.r.terminou && !s.r.naoRepetivel && s.houveEspera) }
        ],
        dicas: ['Ordem: T1 lê, T2 escreve, T2 confirma, T1 lê de novo.', 'Em REPEATABLE READ, a leitura de T1 segura o saldo: T2 vai ter de esperar. Continue com T1 até o COMMIT e depois termine T2.'],
        pergunta: { texto: 'Qual tabela está certa?', opcoes: ['READ COMMITTED evita leitura suja; REPEATABLE READ evita também a não repetível; SERIALIZABLE evita também o fantasma', 'READ UNCOMMITTED evita leitura suja', 'REPEATABLE READ evita o fantasma, e SERIALIZABLE não'], certa: 0,
            explicacao: 'Leitura não repetível = ler o mesmo dado duas vezes na mesma transação e achar valores diferentes (outra transação mudou e confirmou no meio). Tabela clássica (SQL padrão): RU permite tudo; RC evita leitura suja; RR evita leitura suja e não repetível; SERIALIZABLE evita também o fantasma (linhas novas aparecendo numa consulta repetida).' }
    }
];

// ============================================================
// Parte 3 · Normalização (29/11/2026)
// ============================================================
// ctx (módulo nf) = { conferencias: [{ r }], desafios }; r = resultado de conferirTudo
const GN = 'BD · Parte 3 · Normalização';
const df = (de, para) => ({ de, para });
export const PROBLEMAS_NF = {
    empregado: { nome: 'Empregado', attrs: ['matricula', 'nome', 'depto_cod', 'depto_nome'], chave: ['matricula'],
        dfs: [df(['matricula'], ['nome', 'depto_cod']), df(['depto_cod'], ['depto_nome'])],
        exemplo: [['101', 'Ana', 'TI', 'Tecnologia'], ['102', 'Bruno', 'TI', 'Tecnologia'], ['103', 'Carla', 'FIN', 'Financeiro']] },
    cliente: { nome: 'Cliente', attrs: ['cpf', 'nome', 'telefone'], chave: ['cpf'], multivalorados: ['telefone'],
        dfs: [df(['cpf'], ['nome'])],
        exemplo: [['111', 'Ana', '9999-0001, 9999-0002'], ['222', 'Bruno', '8888-0001']] },
    item: { nome: 'ItemPedido', attrs: ['num_pedido', 'produto_cod', 'qtd', 'produto_nome', 'preco'], chave: ['num_pedido', 'produto_cod'],
        dfs: [df(['num_pedido', 'produto_cod'], ['qtd']), df(['produto_cod'], ['produto_nome', 'preco'])],
        exemplo: [['1', 'P7', '2', 'Teclado', '90'], ['1', 'P9', '1', 'Mouse', '40'], ['2', 'P7', '5', 'Teclado', '90']] },
    aula: { nome: 'Aula', attrs: ['turma_id', 'disciplina', 'professor_id', 'professor_nome'], chave: ['turma_id'],
        dfs: [df(['turma_id'], ['disciplina', 'professor_id']), df(['professor_id'], ['professor_nome'])],
        exemplo: [['T1', 'Redes', 'P5', 'Marta'], ['T2', 'SO', 'P5', 'Marta'], ['T3', 'BD', 'P8', 'Rui']] },
    pedido: { nome: 'Pedido', attrs: ['num_pedido', 'produto_cod', 'qtd', 'data', 'cliente_cpf', 'cliente_nome', 'produto_nome'], chave: ['num_pedido', 'produto_cod'],
        dfs: [df(['num_pedido', 'produto_cod'], ['qtd']), df(['num_pedido'], ['data', 'cliente_cpf']), df(['cliente_cpf'], ['cliente_nome']), df(['produto_cod'], ['produto_nome'])],
        exemplo: [['1', 'P7', '2', '05/11', '111', 'Ana', 'Teclado'], ['1', 'P9', '1', '05/11', '111', 'Ana', 'Mouse'], ['2', 'P7', '5', '06/11', '222', 'Bruno', 'Teclado']] }
};
const pronta = ctx => ctx.conferencias.some(c => c.r.ok && c.r.fnMin >= 3);

export const MISSOES_NF = [
    {
        id: 'nf-0', modulo: 'nf', grupo: GN, titulo: 'Primeiros passos: tirar a repetição', tipo: 'tutorial', problema: 'empregado',
        historia: 'Na tabela Empregado, o nome do departamento se repete em cada empregado dele. Se o departamento TI mudar de nome, é preciso mudar várias linhas (e alguém vai esquecer uma). Vamos conferir a tabela e quebrar em duas.',
        objetivos: [
            { texto: 'Confira a tabela original', como: 'Toque em "✓ Conferir". Leia o que a 3FN acusa: depto_nome depende de depto_cod, que não é chave.', ok: ctx => ctx.conferencias.some(c => c.r.fnMin === 2) },
            { texto: 'Crie a tabela Departamento (depto_cod 🔑, depto_nome)', como: 'Toque em "+ Nova tabela", dê o nome Departamento, marque depto_cod e depto_nome e toque na 🔑 de depto_cod.', ok: ctx => ctx.tabelas.some(t => t.attrs.length === 2 && t.attrs.includes('depto_cod') && t.attrs.includes('depto_nome') && t.chave.join() === 'depto_cod') },
            { texto: 'Tire depto_nome da tabela Empregado e confira: tudo em 3FN', como: 'Na tabela Empregado, desmarque depto_nome (depto_cod fica: é a chave estrangeira que liga as duas). Depois "✓ Conferir".', ok: pronta }
        ],
        dicas: ['As setas (dependências funcionais) dizem quem determina quem: matricula → nome, depto_cod; depto_cod → depto_nome.'],
        pergunta: { texto: 'Que problema a normalização resolveu aqui?', opcoes: ['Redundância: o nome do departamento ficava repetido e podia ficar diferente em linhas diferentes (anomalia de atualização)', 'Lentidão das consultas', 'Falta de chave primária'], certa: 0,
            explicacao: 'Normalizar = guardar cada fato num lugar só. Com depto_nome repetido, mudar o nome exige mexer em várias linhas (anomalia de atualização); apagar o último empregado de um departamento apaga o nome dele (anomalia de exclusão); e não dá para cadastrar departamento sem empregado (anomalia de inserção).' }
    },
    {
        id: 'nf-1', modulo: 'nf', grupo: GN, titulo: '1FN: um valor por célula', tipo: 'chamado', problema: 'cliente',
        historia: 'A tabela Cliente guarda vários telefones na mesma célula ("9999-0001, 9999-0002"). Buscar quem tem um telefone vira uma gambiarra. Deixe tudo na 1FN (e até a 3FN).',
        objetivos: [
            { texto: 'Confira a tabela original (1FN acusa)', ok: ctx => ctx.conferencias.some(c => c.r.porTabela.some(t => /1FN/.test(t.problemas.join(' ')))) },
            { texto: 'Telefones numa tabela própria e tudo em 3FN', ok: pronta }
        ],
        dicas: ['Uma linha por telefone: tabela Telefone com cpf e telefone.', 'Na tabela Telefone, a chave são as DUAS colunas (cpf, telefone): o mesmo cliente tem vários telefones.', 'Na tabela Cliente, fica só cpf 🔑 e nome.'],
        pergunta: { texto: 'O que a 1FN exige?', opcoes: ['Atributos atômicos: um único valor em cada célula, sem listas nem grupos repetidos', 'Que não haja dependência parcial', 'Que toda tabela tenha só duas colunas'], certa: 0,
            explicacao: '1FN = valores atômicos (indivisíveis), sem atributo multivalorado e sem grupo repetido. A solução padrão é levar a lista para uma tabela própria, com uma linha por valor e a chave composta (dono + valor).' }
    },
    {
        id: 'nf-2', modulo: 'nf', grupo: GN, titulo: '2FN: depende da chave inteira', tipo: 'chamado', problema: 'item',
        historia: 'Em ItemPedido a chave é (num_pedido, produto_cod). O nome e o preço do produto se repetem em todo pedido que tem aquele produto. Para mudar o preço do Teclado, é preciso mexer em vários pedidos. Conserte.',
        objetivos: [
            { texto: 'Confira a original (2FN acusa dependência parcial)', ok: ctx => ctx.conferencias.some(c => c.r.porTabela.some(t => /2FN/.test(t.problemas.join(' ')))) },
            { texto: 'Decomposição em 3FN, sem perder nada', ok: pronta }
        ],
        dicas: ['produto_nome e preco dependem só de produto_cod: METADE da chave.', 'Tabela Produto (produto_cod 🔑, produto_nome, preco). ItemPedido fica com num_pedido 🔑, produto_cod 🔑 e qtd.'],
        pergunta: { texto: 'Quando a 2FN é automática?', opcoes: ['Quando a chave primária tem uma coluna só: não existe "parte" da chave', 'Nunca: precisa sempre quebrar', 'Quando a tabela tem menos de 5 colunas'], certa: 0,
            explicacao: '2FN = estar na 1FN e nenhum atributo fora da chave depender de PARTE da chave (dependência parcial). Só acontece com chave composta. Com chave simples, se está na 1FN, está na 2FN. Pegadinha de prova frequente.' }
    },
    {
        id: 'nf-3', modulo: 'nf', grupo: GN, titulo: 'Prever antes de ver: em que forma normal está?', tipo: 'contas', travar: true, problema: 'aula',
        historia: 'Olhe a tabela Aula e as dependências. A chave é turma_id (uma coluna só). Antes de conferir: em que forma normal ela está (1, 2 ou 3)?',
        desafios: [{ titulo: 'Forma normal da tabela Aula', campos: [{ rotulo: 'Está na', certo: '2', tipo: 'numero' }], msg: 'Isso: 2FN (chave simples), mas não 3FN: professor_nome depende de professor_id. Agora conserte.' }],
        objetivos: [
            { fixo: true, texto: 'Previsão certa no cartão', ok: ctx => !!(ctx.desafios && ctx.desafios[0]) },
            { texto: 'Deixe tudo em 3FN', ok: pronta }
        ],
        dicas: ['Chave simples: 2FN de graça. Falta ver a 3FN: algum atributo depende de outro que não é chave?', 'Tabela Professor (professor_id 🔑, professor_nome). Aula fica com turma_id 🔑, disciplina, professor_id.'],
        pergunta: { texto: 'Qual frase descreve a 3FN?', opcoes: ['Nenhum atributo fora da chave depende de outro atributo fora da chave (sem dependência transitiva)', 'Todo atributo depende de parte da chave', 'A tabela não tem chave estrangeira'], certa: 0,
            explicacao: '3FN = estar na 2FN e não ter dependência transitiva (chave → X → Y, com X fora da chave). Frase para decorar: "cada atributo depende da chave, da chave inteira e de nada mais que a chave" (1FN, 2FN e 3FN).' }
    },
    {
        id: 'nf-4', modulo: 'nf', grupo: GN, titulo: 'Chamado: "trocar o nome de um cliente mexe em 30 linhas"', tipo: 'chamado', problema: 'pedido',
        historia: 'A loja guarda tudo numa tabela só: Pedido (num_pedido, produto_cod, qtd, data, cliente_cpf, cliente_nome, produto_nome). Trocar o nome de um cliente exige alterar todas as linhas dos pedidos dele. Leve tudo até a 3FN, sem perder nenhuma informação.',
        objetivos: [
            { texto: 'Confira a original', ok: ctx => ctx.conferencias.length > 0 },
            { texto: 'Chegue a 2FN em todas as tabelas', ok: ctx => ctx.conferencias.some(c => c.r.ok && c.r.fnMin >= 2) },
            { texto: 'Chegue a 3FN em todas, sem perder dependência nem a junção', ok: pronta }
        ],
        dicas: ['Uma tabela para cada "dono" de dependência: o item (num_pedido + produto_cod → qtd), o pedido (num_pedido → data, cliente_cpf), o cliente e o produto.', 'São 4 tabelas: ItemPedido, Pedido, Cliente e Produto.', 'Pedido fica com cliente_cpf (chave estrangeira), mas sem cliente_nome: o nome mora em Cliente.'],
        pergunta: { texto: 'Por que a conferência exige uma tabela com (num_pedido, produto_cod)?', opcoes: ['Para a junção sem perda: juntando as tabelas pelas chaves, volta exatamente a tabela original', 'Porque toda tabela precisa de chave composta', 'Para ficar na 1FN'], certa: 0,
            explicacao: 'Decompor bem tem duas garantias: junção sem perda (lossless: o JOIN das partes devolve a original, nem mais nem menos linhas) e preservação de dependências (cada DF continua dentro de uma tabela, verificável sem JOIN). A 3FN sempre consegue as duas; a BCNF, às vezes, perde a preservação.' }
    }
];
