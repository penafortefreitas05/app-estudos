// ============================================================
// js/lab/bolso-bd-missoes.js - Missões de bolso de Banco de Dados, Capítulo 1 "Consultas que enganam" (30/11/2026)
// ============================================================
// Roteiro: claude/10-laboratorio/roteiro-bolso-bd-cap1-30-11.md (Sala de Aula). Banco "Mercadinho" (SQLite).
// Cada conserto é uma consulta completa; o app roda e compara o RESULTADO com `esperado` (ordem fixada com ORDER BY).
export const BASE_MERCADINHO = `
CREATE TABLE cliente(id INTEGER PRIMARY KEY, nome TEXT, cidade TEXT);
CREATE TABLE pedido(id INTEGER PRIMARY KEY, cliente_id INTEGER, data TEXT, status TEXT, valor REAL);
INSERT INTO cliente VALUES (1,'Marta','Cabo Frio'),(2,'Paulo','Arraial'),(3,'Rita','Cabo Frio'),(4,'Paulo','Búzios'),(5,'Sônia',NULL);
INSERT INTO pedido VALUES (101,1,'2026-11-02','pago',80.0),(102,1,'2026-11-10','pago',18.0),(103,2,'2026-11-11','aberto',25.0),(104,3,'2026-11-12','pago',55.0),(105,3,'2026-11-20','cancelado',36.0),(106,NULL,'2026-11-21','pago',12.0),(107,4,'2026-11-22','pago',9.0);
`;

export const CAPITULO_BD = { id: 'bd1', titulo: 'Banco de dados · Capítulo 1 · Consultas que enganam', sub: 'AND/OR, COUNT, GROUP BY, NOT IN e LEFT JOIN no mercadinho' };

const T_PEDIDO = ['Ver a tabela pedido', 'SELECT * FROM pedido ORDER BY id;'];
const T_CLIENTE = ['Ver a tabela cliente', 'SELECT * FROM cliente ORDER BY id;'];

export const MISSOES_BD = [
    {
        id: 'bd1-1', titulo: 'O relatório de pagos trouxe um cancelado',
        chamado: 'O cliente quer os pedidos PAGOS da Marta (cliente 1) ou da Rita (cliente 3). Esperado: 101, 102 e 104. O relatório trouxe 4 linhas, e uma é cancelada.',
        defeito: "SELECT id, cliente_id, status FROM pedido\nWHERE status='pago' AND cliente_id=1 OR cliente_id=3 ORDER BY id;",
        investigar: [T_PEDIDO,
            ['Contar pedidos por status', 'SELECT status, COUNT(*) AS qtd FROM pedido GROUP BY status ORDER BY status;'],
            ['Ver só os pedidos do cliente 3', 'SELECT * FROM pedido WHERE cliente_id=3 ORDER BY id;']],
        diagnostico: { pergunta: 'Por que o pedido cancelado da Rita entrou?', certa: 0,
            opcoes: ['O AND é resolvido antes do OR: "pago" só vale para o cliente 1; o cliente 3 entra com qualquer status.', 'A palavra "pago" está escrita errada.', 'A Rita não tem pedidos pagos.', 'Falta um ORDER BY.'],
            porque: 'Sem parênteses, o SQL lê (pago AND cliente 1) OR (cliente 3). O cliente 3 passa sem checar o status.' },
        consertos: [
            { texto: "Pôr parênteses: status='pago' AND (cliente_id=1 OR cliente_id=3)", sql: "SELECT id, cliente_id, status FROM pedido\nWHERE status='pago' AND (cliente_id=1 OR cliente_id=3) ORDER BY id;" },
            { texto: "Usar IN: status='pago' AND cliente_id IN (1,3)", sql: "SELECT id, cliente_id, status FROM pedido\nWHERE status='pago' AND cliente_id IN (1,3) ORDER BY id;" },
            { texto: "Trocar por: status='pago' OR cliente_id=1 AND cliente_id=3", sql: "SELECT id, cliente_id, status FROM pedido\nWHERE status='pago' OR cliente_id=1 AND cliente_id=3 ORDER BY id;", porque: 'Devolve todos os pagos (5 linhas), inclusive o de balcão.' },
            { texto: "Trocar por: status='pago' AND cliente_id=1 AND cliente_id=3", sql: "SELECT id, cliente_id, status FROM pedido\nWHERE status='pago' AND cliente_id=1 AND cliente_id=3 ORDER BY id;", porque: 'Nenhum pedido é do cliente 1 e do 3 ao mesmo tempo: vazio.' },
            { texto: "Trocar por: (status='pago' AND cliente_id=1) OR cliente_id=3", sql: "SELECT id, cliente_id, status FROM pedido\nWHERE (status='pago' AND cliente_id=1) OR cliente_id=3 ORDER BY id;", porque: 'É o mesmo defeito, só com parênteses no lugar errado.' }],
        esperado: [[101, 1, 'pago'], [102, 1, 'pago'], [104, 3, 'pago']],
        licao: 'AND vem antes de OR. Na dúvida, parênteses (ou IN) para o filtro valer para os dois lados.'
    },
    {
        id: 'bd1-2', titulo: 'Quantos clientes compraram? O sistema diz 6',
        chamado: 'O cliente quer saber quantos CLIENTES DIFERENTES fizeram algum pedido. Esperado: 4. O sistema respondeu 6.',
        defeito: 'SELECT COUNT(cliente_id) FROM pedido;',
        investigar: [T_PEDIDO,
            ['Contar pedidos por cliente', 'SELECT cliente_id, COUNT(*) AS pedidos FROM pedido GROUP BY cliente_id ORDER BY cliente_id;'],
            ['Contar todas as linhas (COUNT(*))', 'SELECT COUNT(*) FROM pedido;']],
        diagnostico: { pergunta: 'Por que deu 6 e não 4?', certa: 0,
            opcoes: ['COUNT(coluna) ignora NULL (o pedido de balcão) e conta o mesmo cliente de novo a cada pedido.', 'A tabela pedido está duplicada.', 'Faltou GROUP BY.', 'COUNT só funciona com a coluna id.'],
            porque: '7 pedidos, menos 1 com cliente NULL = 6. Mas a Marta, a Rita e outros aparecem mais de uma vez.' },
        consertos: [
            { texto: 'COUNT(DISTINCT cliente_id)', sql: 'SELECT COUNT(DISTINCT cliente_id) FROM pedido;' },
            { texto: 'COUNT(*)', sql: 'SELECT COUNT(*) FROM pedido;', porque: 'Dá 7: conta pedidos, inclusive o de balcão.' },
            { texto: 'COUNT(id)', sql: 'SELECT COUNT(id) FROM pedido;', porque: 'Dá 7: conta pedidos, não clientes.' }],
        esperado: [[4]],
        licao: 'COUNT(*) conta linhas; COUNT(coluna) pula NULL; COUNT(DISTINCT coluna) pula NULL e repetidos.'
    },
    {
        id: 'bd1-3', titulo: 'Os dois Paulo viraram um só',
        chamado: 'O cliente quer quantos pedidos cada cliente fez. Esperado: Marta 2, Paulo 1, Rita 2, Paulo 1. O relatório juntou os dois Paulo.',
        defeito: 'SELECT c.nome, COUNT(p.id) AS pedidos\nFROM cliente c JOIN pedido p ON p.cliente_id = c.id\nGROUP BY c.nome ORDER BY c.nome;',
        investigar: [T_CLIENTE, T_PEDIDO, ['Contar clientes', 'SELECT COUNT(*) AS clientes FROM cliente;']],
        diagnostico: { pergunta: 'Por que só aparecem 3 linhas?', certa: 0,
            opcoes: ['O GROUP BY usa o nome; dois clientes com o mesmo nome caem no mesmo grupo.', 'O JOIN trouxe linhas a mais.', 'COUNT(p.id) está errado.', 'Falta ORDER BY.'],
            porque: 'Os dois Paulo (ids 2 e 4) têm o mesmo nome, então viram um grupo só. Nome pode repetir; id não.' },
        consertos: [
            { texto: 'GROUP BY c.id, c.nome', sql: 'SELECT c.nome, COUNT(p.id) AS pedidos\nFROM cliente c JOIN pedido p ON p.cliente_id = c.id\nGROUP BY c.id, c.nome ORDER BY c.id;' },
            { texto: 'GROUP BY p.id', sql: 'SELECT c.nome, COUNT(p.id) AS pedidos\nFROM cliente c JOIN pedido p ON p.cliente_id = c.id\nGROUP BY p.id ORDER BY p.id;', porque: 'Dá uma linha por pedido (6 linhas), cada uma com 1.' },
            { texto: 'GROUP BY c.nome ORDER BY c.nome DESC', sql: 'SELECT c.nome, COUNT(p.id) AS pedidos\nFROM cliente c JOIN pedido p ON p.cliente_id = c.id\nGROUP BY c.nome ORDER BY c.nome DESC;', porque: 'Mudar a ordem não separa os dois Paulo: continuam 3 linhas.' }],
        esperado: [['Marta', 2], ['Paulo', 1], ['Rita', 2], ['Paulo', 1]],
        licao: 'Agrupe pela chave (id), não pelo nome. Nome pode repetir.'
    },
    {
        id: 'bd1-4', titulo: 'A lista de clientes sem pedido veio vazia',
        chamado: 'O cliente quer os clientes que NUNCA fizeram pedido. Esperado: Sônia. A consulta devolveu vazio.',
        defeito: 'SELECT nome FROM cliente\nWHERE id NOT IN (SELECT cliente_id FROM pedido);',
        investigar: [T_PEDIDO, T_CLIENTE,
            ['Rodar só a subconsulta', 'SELECT cliente_id FROM pedido ORDER BY id;']],
        diagnostico: { pergunta: 'Por que a lista veio vazia?', certa: 0,
            opcoes: ['A subconsulta devolve um NULL; id NOT IN (..., NULL) nunca é verdadeiro (resultado desconhecido), então nada passa.', 'Todos os clientes já têm pedido.', 'A Sônia tem cidade NULL.', 'NOT IN só funciona com texto.'],
            porque: 'O pedido 106 (balcão) tem cliente_id NULL. Comparar com NULL dá "desconhecido", e NOT IN exige verdadeiro.' },
        consertos: [
            { texto: 'Tirar o NULL: NOT IN (SELECT cliente_id FROM pedido WHERE cliente_id IS NOT NULL)', sql: 'SELECT nome FROM cliente\nWHERE id NOT IN (SELECT cliente_id FROM pedido WHERE cliente_id IS NOT NULL);' },
            { texto: 'Usar NOT EXISTS (SELECT 1 FROM pedido p WHERE p.cliente_id = c.id)', sql: 'SELECT nome FROM cliente c\nWHERE NOT EXISTS (SELECT 1 FROM pedido p WHERE p.cliente_id = c.id);' },
            { texto: 'Trocar NOT IN por IN', sql: 'SELECT nome FROM cliente\nWHERE id IN (SELECT cliente_id FROM pedido);', porque: 'Devolve os 4 clientes que TÊM pedido: o contrário do pedido.' },
            { texto: 'Manter NOT IN e acrescentar AND cidade IS NOT NULL', sql: 'SELECT nome FROM cliente\nWHERE id NOT IN (SELECT cliente_id FROM pedido) AND cidade IS NOT NULL;', porque: 'Continua vazio: o NULL da subconsulta não mudou.' }],
        esperado: [['Sônia']],
        licao: 'NOT IN com NULL na lista nunca dá verdadeiro. Tire o NULL ou use NOT EXISTS.'
    },
    {
        id: 'bd1-5', titulo: 'O LEFT JOIN não trouxe os clientes sem pedido pago',
        chamado: 'O cliente quer, para TODOS os clientes, quantos pedidos pagos cada um tem. Esperado: Marta 2, Paulo 0, Rita 1, Paulo 1, Sônia 0. Sumiram o Paulo (id 2) e a Sônia.',
        defeito: "SELECT c.nome, COUNT(p.id) AS pagos\nFROM cliente c LEFT JOIN pedido p ON p.cliente_id = c.id\nWHERE p.status = 'pago'\nGROUP BY c.id, c.nome ORDER BY c.id;",
        investigar: [T_PEDIDO,
            ['Rodar o mesmo LEFT JOIN sem o filtro', 'SELECT c.nome, COUNT(p.id) AS pedidos\nFROM cliente c LEFT JOIN pedido p ON p.cliente_id = c.id\nGROUP BY c.id, c.nome ORDER BY c.id;'],
            ['Ver o status dos pedidos do Paulo (id 2)', 'SELECT id, cliente_id, status FROM pedido WHERE cliente_id=2;']],
        diagnostico: { pergunta: 'Por que Paulo (id 2) e Sônia sumiram?', certa: 0,
            opcoes: ['O filtro no WHERE descarta as linhas sem pedido pago; o LEFT JOIN vira, na prática, um INNER JOIN.', 'COUNT(p.id) ignora NULL.', 'Falta o GROUP BY.', 'O SQLite não tem LEFT JOIN.'],
            porque: 'O LEFT JOIN cria linhas com p.status NULL para quem não tem par; o WHERE p.status = \'pago\' joga essas linhas fora.' },
        consertos: [
            { texto: "Mover a condição para o ON (e tirar o WHERE): ... ON p.cliente_id = c.id AND p.status = 'pago'", sql: "SELECT c.nome, COUNT(p.id) AS pagos\nFROM cliente c LEFT JOIN pedido p ON p.cliente_id = c.id AND p.status = 'pago'\nGROUP BY c.id, c.nome ORDER BY c.id;" },
            { texto: 'Trocar LEFT JOIN por JOIN', sql: "SELECT c.nome, COUNT(p.id) AS pagos\nFROM cliente c JOIN pedido p ON p.cliente_id = c.id\nWHERE p.status = 'pago'\nGROUP BY c.id, c.nome ORDER BY c.id;", porque: 'JOIN simples também descarta quem não tem pedido pago: as mesmas 3 linhas.' },
            { texto: "WHERE p.status = 'pago' OR p.status IS NULL", sql: "SELECT c.nome, COUNT(p.id) AS pagos\nFROM cliente c LEFT JOIN pedido p ON p.cliente_id = c.id\nWHERE p.status = 'pago' OR p.status IS NULL\nGROUP BY c.id, c.nome ORDER BY c.id;", porque: 'A Sônia volta, mas o Paulo (id 2) continua fora: ele tem um pedido "aberto", que não é NULL.' }],
        esperado: [['Marta', 2], ['Paulo', 0], ['Rita', 1], ['Paulo', 1], ['Sônia', 0]],
        licao: 'Condição sobre a tabela da direita de um LEFT JOIN vai no ON, não no WHERE.'
    }
];
