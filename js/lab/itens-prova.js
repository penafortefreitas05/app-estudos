// ============================================================
// js/lab/itens-prova.js - Laboratório ligado à prova (Protocolo FocoPro, 13/12/2026)
// ============================================================
// Depois de cada missão concluída, 2 itens certo/errado no estilo Cebraspe sobre o mesmo conceito.
// Por quê: missão feita não prova que ele acerta o item da prova (decisão de 12/12). Aqui o app mede.
//   - "Em branco" existe porque, no Cebraspe, errado anula certo: deixar em branco é estratégia.
//   - Errou -> chamado com causa (mesmas causas das questões, js/causas-erro.js, id 'lab:<item>'),
//     e o item volta no fim da próxima missão da mesma área quando chegar o dia.
//   - Fica no aparelho (focopro_lab_itens_prova, entra no backup pelo prefixo focopro_lab_).
// O componente cuida dos próprios cliques (escuta em captura no documento), então cada laboratório só
// precisa colocar htmlItensProva(idDaMissao) no fim da missão concluída.
import { esc, lerLocal, gravarLocal, diaLocal, somarDias } from '../util.js';
import { CAUSAS, ORDEM_CAUSAS, registrarCausa, causaDe } from '../causas-erro.js';

export const CHAVE_ITENS = 'focopro_lab_itens_prova';
const MAX_HIST = 10;

// Matéria de cada área (nomes iguais aos do banco de questões e da régua da prova)
const BD = 'Banco de Dados & Dados', ES = 'Engenharia de Software & Agilidade';
export const MATERIA_DA_AREA = { bd: BD, tx: BD, nf: BD, es: ES, pt: 'Português', rlm: 'Raciocínio Lógico & Matemática' };
const areaDe = (missaoId) => String(missaoId).split('-')[0];

// Itens por missão. c = gabarito (true = Certo). p = o porquê, curto.
// Conferidos à mão contra a teoria da própria missão (SQL padrão, Guia do Scrum 2020, GoF, Sommerville).
export const ITENS = {
    // ---------- Banco de Dados: consultas ----------
    'bd-0': [
        { t: 'Na álgebra relacional, a operação de seleção (σ) corresponde, em SQL, à cláusula WHERE, que restringe as linhas do resultado.', c: true, p: 'Seleção escolhe linhas (WHERE); projeção (π) escolhe colunas (a lista do SELECT). A pegadinha é o nome: "seleção" não é o SELECT.' },
        { t: 'A lista de colunas após a palavra SELECT define quais linhas da tabela serão retornadas pela consulta.', c: false, p: 'A lista do SELECT escolhe COLUNAS (projeção). Quem escolhe linhas é o WHERE.' },
    ],
    'bd-1': [
        { t: 'Em SQL, a condição salario = NULL é verdadeira para as linhas cujo salário não foi informado.', c: false, p: 'Comparar com NULL dá "desconhecido", nunca verdadeiro: a linha some. Para testar ausência de valor, só IS NULL.' },
        { t: 'Em SQL, NULL representa ausência de valor e não equivale a zero nem a uma cadeia de caracteres vazia.', c: true, p: 'NULL é "sem valor". Zero e texto vazio são valores; NULL não é.' },
    ],
    'bd-2': [
        { t: 'Uma consulta que lista duas tabelas na cláusula FROM, sem nenhuma condição de junção, produz o produto cartesiano entre elas.', c: true, p: 'Sem condição, cada linha de uma combina com todas as da outra: é o produto cartesiano.' },
        { t: 'Se a tabela A tem 8 linhas e a tabela B tem 4 linhas, o produto cartesiano A × B tem 12 linhas.', c: false, p: 'Produto cartesiano multiplica: 8 × 4 = 32 linhas. Somar é a pegadinha.' },
    ],
    'bd-3': [
        { t: 'Em um LEFT JOIN, as linhas da tabela à esquerda que não têm correspondência na tabela à direita são descartadas do resultado.', c: false, p: 'É o contrário: o LEFT JOIN mantém todas as linhas da esquerda; as colunas da direita vêm NULL quando não há par.' },
        { t: 'Em uma consulta com LEFT JOIN, COUNT(*) conta também as linhas cujas colunas da tabela à direita vieram nulas, enquanto COUNT(coluna) ignora os valores nulos.', c: true, p: 'COUNT(*) conta linhas; COUNT(coluna) conta valores não nulos. Foi por isso que a Auditoria aparecia com 1 em vez de 0.' },
    ],
    'bd-4': [
        { t: 'A função AVG(coluna) ignora os valores nulos: a média é calculada apenas sobre as linhas em que a coluna tem valor.', c: true, p: 'Média = soma dos valores ÷ quantidade de valores não nulos. Quem quer NULL como zero usa COALESCE(coluna, 0).' },
        { t: 'Aplicadas à mesma tabela, COUNT(*) e COUNT(coluna) retornam sempre o mesmo número.', c: false, p: 'Só se a coluna não tiver NULL. COUNT(coluna) deixa os nulos de fora (8 contra 7 na missão).' },
    ],
    'bd-5': [
        { t: 'A cláusula HAVING filtra grupos depois do GROUP BY e pode usar funções de agregação, como COUNT e SUM.', c: true, p: 'WHERE filtra linhas antes de agrupar; HAVING filtra grupos depois, e por isso aceita agregação.' },
        { t: 'Funções de agregação podem ser usadas diretamente na cláusula WHERE para filtrar grupos.', c: false, p: 'O WHERE roda antes de existir grupo, então não aceita COUNT, SUM, AVG. Para isso existe o HAVING.' },
    ],
    'bd-6': [
        { t: 'Um comando UPDATE sem cláusula WHERE altera todas as linhas da tabela.', c: true, p: 'Sem WHERE não há filtro: o aumento vai para todo mundo. Foi o chamado da missão.' },
        { t: 'Depois de executado o COMMIT, o comando ROLLBACK ainda pode desfazer as alterações confirmadas por aquela transação.', c: false, p: 'COMMIT torna as alterações permanentes (durabilidade). ROLLBACK só desfaz o que ainda não foi confirmado.' },
    ],
    // ---------- Banco de Dados: transações ----------
    'tx-0': [
        { t: 'A propriedade de isolamento, em ACID, busca garantir que transações concorrentes produzam o mesmo resultado que produziriam se fossem executadas uma após a outra.', c: true, p: 'Isolamento: cada transação age como se estivesse sozinha. O ideal é o resultado equivaler a uma execução em série.' },
        { t: 'A atomicidade, em ACID, significa que transações concorrentes não podem ler os dados umas das outras.', c: false, p: 'Atomicidade é "tudo ou nada": a transação inteira acontece ou nada dela fica. Não ler dados alheios é assunto do isolamento.' },
    ],
    'tx-1': [
        { t: 'Na atualização perdida, duas transações leem o mesmo valor e a escrita de uma sobrescreve a da outra, como se a primeira nunca tivesse ocorrido.', c: true, p: 'É o depósito que sumiu da missão: as duas leram 100, cada uma somou a sua parte, e a última escrita apagou a outra.' },
        { t: 'O nível de isolamento SERIALIZABLE é o que permite a maior concorrência entre transações.', c: false, p: 'É o mais restritivo: protege de todas as anomalias, mas faz as transações esperarem mais. Mais isolamento, menos concorrência.' },
    ],
    'tx-2': [
        { t: 'Ocorre leitura suja quando uma transação lê um dado alterado por outra transação que ainda não foi confirmada.', c: true, p: 'Leu um valor que pode ser desfeito (ROLLBACK): um dinheiro que nunca existiu, como os 150 da missão.' },
        { t: 'O nível de isolamento READ UNCOMMITTED impede a leitura suja.', c: false, p: 'O nome já diz: lê o que não foi confirmado. O nível mais baixo que impede a leitura suja é o READ COMMITTED.' },
    ],
    'tx-3': [
        { t: 'No nível READ COMMITTED, uma transação que lê o mesmo registro duas vezes pode obter valores diferentes, se outra transação o alterar e confirmar entre as duas leituras.', c: true, p: 'É a leitura não repetível. READ COMMITTED evita só a leitura suja; para evitar esta, REPEATABLE READ.' },
        { t: 'No padrão SQL, o nível REPEATABLE READ impede a ocorrência de leituras fantasmas.', c: false, p: 'No padrão SQL, só o SERIALIZABLE impede o fantasma (linhas novas aparecendo numa consulta repetida).' },
    ],
    // ---------- Banco de Dados: normalização ----------
    'nf-0': [
        { t: 'A normalização busca reduzir a redundância de dados e, com ela, as anomalias de inserção, atualização e exclusão.', c: true, p: 'Dado repetido em várias linhas é o que causa as anomalias: atualizar uma e esquecer as outras.' },
        { t: 'Uma tabela normalizada tem sempre melhor desempenho de consulta do que a sua versão não normalizada.', c: false, p: 'Não necessariamente: normalizar pode exigir mais junções. Por isso existe a desnormalização em data warehouse.' },
    ],
    'nf-1': [
        { t: 'Para estar na primeira forma normal, uma tabela não pode ter atributos multivalorados nem grupos repetitivos: cada célula deve conter um valor atômico.', c: true, p: '1FN = um valor por célula.' },
        { t: 'Uma tabela que guarda vários telefones separados por vírgula em uma única coluna está na 1FN, desde que tenha chave primária.', c: false, p: 'Vários valores numa célula violam a 1FN, com ou sem chave primária.' },
    ],
    'nf-2': [
        { t: 'Uma tabela na 1FN cuja chave primária é formada por um único atributo está, automaticamente, na 2FN.', c: true, p: '2FN proíbe dependência parcial (de parte da chave). Chave de um atributo só não tem "parte".' },
        { t: 'A segunda forma normal elimina as dependências transitivas entre atributos não chave.', c: false, p: 'Dependência transitiva é da 3FN. A 2FN elimina a dependência parcial da chave composta.' },
    ],
    'nf-3': [
        { t: 'Na 3FN, nenhum atributo não chave depende transitivamente da chave primária, isto é, nenhum atributo não chave depende de outro atributo não chave.', c: true, p: 'Como professor_nome dependia de professor_id na missão: tira para outra tabela.' },
        { t: 'Toda tabela que está na 3FN está, necessariamente, na forma normal de Boyce-Codd.', c: false, p: 'É o inverso: toda tabela em FNBC está na 3FN. A FNBC é mais exigente.' },
    ],
    'nf-4': [
        { t: 'Uma decomposição sem perda de junção garante que a junção das tabelas resultantes reproduza exatamente a tabela original, sem linhas a mais nem a menos.', c: true, p: 'É a primeira garantia de uma boa decomposição. A outra é preservar as dependências funcionais.' },
        { t: 'A decomposição de uma tabela até a forma normal de Boyce-Codd sempre preserva todas as dependências funcionais.', c: false, p: 'A FNBC às vezes perde a preservação de dependências. A 3FN sempre consegue as duas garantias.' },
    ],
    // ---------- Engenharia de Software ----------
    'es-0': [
        { t: 'Requisito não funcional descreve restrições ou qualidades do sistema, como desempenho, segurança e usabilidade, e não uma função executada pelo usuário.', c: true, p: 'Funcional: o que faz. Não funcional: quão bem faz ou sob qual restrição.' },
        { t: 'A frase "o sistema deve permitir que o cliente cancele um pedido" é exemplo de requisito não funcional.', c: false, p: 'É uma função do sistema: requisito funcional.' },
    ],
    'es-1': [
        { t: 'A frase "a página de pagamento deve carregar em até 2 segundos" é um requisito não funcional de desempenho.', c: true, p: 'Fala de quão rápido, com número para testar: não funcional.' },
        { t: 'Regras de negócio só existem por causa do software e deixariam de valer se o sistema fosse desligado.', c: false, p: 'Regra de negócio vem da empresa ou da lei e existe mesmo sem o software.' },
    ],
    'es-2': [
        { t: 'Um requisito bem escrito deve ser verificável, ou seja, deve ser possível testar se o sistema o atende.', c: true, p: 'Requisito bom: claro, único e testável (tem número ou critério).' },
        { t: 'A frase "o sistema deve ser rápido e fácil de usar" é um requisito adequado, pois expressa a qualidade esperada pelo usuário.', c: false, p: 'Vaga (rápido quanto?) e composta (duas coisas): não dá para testar.' },
    ],
    'es-3': [
        { t: 'No formato "Como [papel], quero [ação], para [benefício]", a parte "para" expressa o valor que a história entrega.', c: true, p: 'Sem o "para", ninguém sabe se vale a pena fazer.' },
        { t: 'Histórias de usuário dispensam a conversa com o cliente, pois o cartão já traz todos os detalhes necessários para a implementação.', c: false, p: 'A história é um lembrete para conversar (cartão, conversa, confirmação). Os detalhes surgem na conversa e nos critérios de aceite.' },
    ],
    'es-4': [
        { t: 'No acrônimo INVEST, a letra S indica que a história deve ser pequena o bastante para caber em uma iteração.', c: true, p: 'S de Small. As outras: Independente, Negociável, Valiosa, Estimável, Testável.' },
        { t: 'Segundo o INVEST, uma boa história de usuário deve depender de outras histórias para garantir a integração do produto.', c: false, p: 'O I é de Independente: quanto menos dependência, mais fácil ordenar e entregar.' },
    ],
    'es-5': [
        { t: 'Critérios de aceite no formato "Dado... Quando... Então..." descrevem um resultado observável que permite verificar se a história foi atendida.', c: true, p: 'O "Então" é o que dá para conferir.' },
        { t: 'Uma história grande demais deve ser dividida por camadas técnicas, como uma história para o banco e outra para a tela, para que cada parte entregue valor ao usuário.', c: false, p: 'Fatia por camada não entrega nada sozinha. Divide-se na vertical: cada parte é um pedaço que funciona de ponta a ponta.' },
    ],
    'es-6': [
        { t: 'O padrão Singleton garante que uma classe tenha uma única instância e oferece um ponto global de acesso a ela.', c: true, p: 'Criacional: controla como (e quantos) objetos são criados.' },
        { t: 'O padrão Adapter pertence à categoria dos padrões comportamentais do catálogo GoF.', c: false, p: 'Adapter é estrutural: monta objetos para interfaces diferentes conversarem.' },
    ],
    'es-7': [
        { t: 'O padrão Observer define uma dependência um-para-muitos, de modo que, quando um objeto muda de estado, seus dependentes são notificados.', c: true, p: 'Comportamental: como os objetos conversam.' },
        { t: 'O padrão Strategy é classificado como criacional, pois decide qual objeto será criado em tempo de execução.', c: false, p: 'Strategy é comportamental: troca o algoritmo usado, não cria objetos.' },
    ],
    'es-8': [
        { t: 'No Scrum, o Product Owner é responsável por ordenar o Product Backlog para maximizar o valor do produto.', c: true, p: 'PO cuida do quê e da ordem; os Developers decidem como.' },
        { t: 'No Scrum, o Scrum Master distribui as tarefas da Sprint entre os Developers.', c: false, p: 'Os Developers se auto-organizam e decidem como fazer. O Scrum Master garante o Scrum e remove impedimentos.' },
    ],
    'es-9': [
        { t: 'A Daily Scrum tem duração máxima de 15 minutos e é um evento para os Developers.', c: true, p: 'Guia do Scrum 2020: 15 minutos, para os Developers inspecionarem o progresso rumo à Meta da Sprint.' },
        { t: 'Segundo o Guia do Scrum, a Sprint Review é o evento em que o Scrum Team discute como melhorar o próprio processo de trabalho.', c: false, p: 'Isso é a Retrospectiva. A Review mostra o Incremento aos interessados.' },
    ],
    'es-10': [
        { t: 'O teste de integração verifica a comunicação entre componentes que já foram testados isoladamente.', c: true, p: 'Unitário: a peça sozinha. Integração: as peças conversando.' },
        { t: 'O teste de aceitação é feito pelos desenvolvedores em cada função isolada, para verificar se o código está correto.', c: false, p: 'Isso é teste unitário. Aceitação é o cliente (ou quem o representa) conferindo se o sistema atende.' },
    ],
    'es-11': [
        { t: 'A análise do valor-limite é uma técnica de teste caixa-preta que concentra casos de teste nas fronteiras das partições de entrada.', c: true, p: 'Erros adoram as bordas: testa-se o limite e os vizinhos dele.' },
        { t: 'A cobertura de comandos é uma técnica de teste caixa-preta, pois avalia o sistema sem acesso ao código-fonte.', c: false, p: 'Cobertura de comandos olha o código: caixa-branca.' },
    ],
    // ---------- Português: reescrita Cebraspe (v295) ----------
    'pt-0': [
        { t: 'No item de reescrita do Cebraspe, basta que a nova redação mantenha a correção gramatical para que o item seja julgado certo, ainda que altere o sentido original do texto.', c: false, p: 'São duas exigências: correção E sentido. Falhou em uma, o item é Errado.' },
        { t: 'Em "Caso o sistema falhe, o backup será restaurado", a substituição de "Caso o sistema falhe" por "Se o sistema falhar" preserva a correção gramatical e o sentido do período.', c: true, p: '"Caso" pede o presente do subjuntivo (falhe); "se" pede o futuro do subjuntivo (falhar). Mesma condição.' },
    ],
    'pt-1': [
        { t: 'No período "Conquanto tivesse experiência, o analista errou a estimativa", o conectivo "Conquanto" expressa concessão e poderia ser substituído por "Embora", sem prejuízo do sentido.', c: true, p: 'Conquanto = embora = ainda que: concessão, com o verbo no subjuntivo.' },
        { t: 'Em "O servidor caiu, porquanto a fonte de energia falhou", o vocábulo "porquanto" tem valor conclusivo, equivalente ao de "portanto".', c: false, p: '"Porquanto" é causal, igual a "porque". A semelhança com "portanto" é a pegadinha.' },
    ],
    'pt-2': [
        { t: 'A substituição de "Embora o prazo fosse curto" por "Apesar de o prazo ser curto" mantém a correção gramatical e o sentido original do trecho.', c: true, p: 'As duas são concessivas. "Embora" pede subjuntivo (fosse); "apesar de" pede infinitivo (ser).' },
        { t: 'Em "O analista revisou o código, mas o erro persistiu", a substituição de "mas" por "porque" preservaria o sentido original do período.', c: false, p: '"Mas" opõe; "porque" dá a causa. A frase passaria a dizer que ele revisou por causa do erro.' },
    ],
    'pt-3': [
        { t: 'A retirada das vírgulas que isolam a oração "que estavam em greve", no período "Os funcionários, que estavam em greve, voltaram ao trabalho", manteria o sentido original do texto.', c: false, p: 'Entre vírgulas, todos estavam em greve (explicativa). Sem vírgulas, só uma parte estava (restritiva): o sentido muda.' },
        { t: 'Em "Os relatórios que chegaram atrasados não serão analisados", a oração "que chegaram atrasados" restringe o sentido de "relatórios", indicando que apenas parte deles não será analisada.', c: true, p: 'Sem vírgula, a oração adjetiva é restritiva: separa os relatórios atrasados dos outros.' },
    ],
    'pt-4': [
        { t: 'Em "Os técnicos do setor de TI instalaram o novo servidor", seria correto inserir uma vírgula logo após "TI", para marcar o fim do sujeito.', c: false, p: 'Não se separa o sujeito do verbo por vírgula, por mais longo que o sujeito seja.' },
        { t: 'No período "No ano passado a empresa contratou cem analistas", o deslocamento de "No ano passado" para depois da forma verbal "contratou", isolado por vírgulas, preservaria a correção gramatical do texto.', c: true, p: 'Adjunto adverbial pode mudar de lugar; intercalado, vai entre vírgulas: "A empresa contratou, no ano passado, cem analistas".' },
    ],
    'pt-5': [
        { t: 'Em "Vendem-se computadores usados", a forma verbal está no plural porque concorda com "computadores usados", sujeito da oração na voz passiva sintética.', c: true, p: '"Se" apassivador: equivale a "computadores usados são vendidos". O verbo concorda com o sujeito.' },
        { t: 'Em "Precisa-se de técnicos em redes", a forma verbal "Precisa-se" deveria ser flexionada no plural, para concordar com "técnicos".', c: false, p: '"Precisar de" tem complemento com preposição: o "se" indetermina o sujeito e o verbo fica no singular. "Técnicos" não é sujeito.' },
    ],
    'pt-6': [
        { t: 'Em "Os servidores foram a Brasília", o emprego do sinal indicativo de crase no vocábulo "a" seria obrigatório.', c: false, p: 'Brasília não aceita artigo (vou a Brasília, volto de Brasília): sem artigo, sem crase.' },
        { t: 'Em "A reunião será das 14 h às 16 h", o emprego do acento grave em "às" é obrigatório, em correspondência com a contração "das".', c: true, p: 'Com artigo no início (das), o par leva artigo também no fim (às). Sem artigo: "de 14 h a 16 h".' },
    ],
    // ---------- Raciocínio Lógico: lógica proposicional (v296) ----------
    'rlm-0': [
        { t: 'A proposição "O sistema está online ou o backup está atualizado" será falsa somente se as duas proposições simples que a compõem forem falsas.', c: true, p: 'A disjunção ("ou") só é falsa quando as duas partes são falsas.' },
        { t: 'A conjunção P ∧ Q é verdadeira sempre que pelo menos uma das proposições P e Q for verdadeira.', c: false, p: 'Isso descreve a disjunção (∨). A conjunção só é V quando as duas são V.' },
    ],
    'rlm-1': [
        { t: 'Se a proposição P for falsa, a proposição P → Q será verdadeira, independentemente do valor lógico de Q.', c: true, p: 'Com antecedente F, a condicional é sempre V: só V → F é falso.' },
        { t: 'A proposição "Se o servidor caiu, então o alerta tocou" é falsa no caso de o servidor não ter caído e o alerta ter tocado.', c: false, p: 'Aí é F → V, que dá V. Ela só é falsa se o servidor caiu (V) e o alerta não tocou (F).' },
    ],
    'rlm-2': [
        { t: 'A proposição "Ou Ana viaja, ou Bruno viaja" é verdadeira no caso de ambos viajarem.', c: false, p: '"Ou... ou..." é o ou exclusivo: verdadeiro só quando exatamente um viaja.' },
        { t: 'As proposições P ↔ Q e ¬P ↔ ¬Q são equivalentes.', c: true, p: 'As duas são V quando P e Q têm o mesmo valor: mesma tabela (V F F V).' },
    ],
    'rlm-3': [
        { t: 'A negação da proposição "João é analista e Maria é auditora" é "João não é analista e Maria não é auditora".', c: false, p: 'De Morgan troca "e" por "ou": "João não é analista ou Maria não é auditora".' },
        { t: 'A negação da proposição "Se estudo, então sou aprovado" é "Estudo e não sou aprovado".', c: true, p: '¬(P → Q) ≡ P ∧ ¬Q: mantém a condição e nega o resultado.' },
    ],
    'rlm-4': [
        { t: 'A proposição "Se o código passou nos testes, então ele vai para produção" é equivalente a "Se o código vai para produção, então ele passou nos testes".', c: false, p: 'Isso é a recíproca (Q → P), que não é equivalente. A equivalente é a contrapositiva: "Se não vai para produção, então não passou nos testes".' },
        { t: 'As proposições P → Q e ¬P ∨ Q são equivalentes.', c: true, p: 'As duas têm a tabela V F V V.' },
    ],
    'rlm-5': [
        { t: 'A tabela-verdade da proposição (P ∧ Q) → (R ∨ ¬P) possui 8 linhas.', c: true, p: 'Proposições simples diferentes: P, Q e R (P se repete). 2³ = 8 linhas.' },
        { t: 'A proposição P ∨ ¬P é uma contradição.', c: false, p: 'P ∨ ¬P é V em todas as linhas: é uma tautologia.' },
    ],
    'rlm-6': [
        { t: 'As proposições (P ∧ Q) → R e P → (Q → R) são equivalentes.', c: true, p: 'As duas só são F quando P e Q são V e R é F: mesma tabela.' },
        { t: 'Na tabela-verdade da proposição (P ∧ Q) → R, há exatamente duas linhas em que a proposição é falsa.', c: false, p: 'Só uma: P = V, Q = V e R = F (a 2ª linha).' },
    ],
};

// ---------- registro ----------
const id = (missaoId, i) => `${missaoId}#${i}`;
export function lerItens() { const t = lerLocal(CHAVE_ITENS, {}); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; }
function gravarItens(t) { return gravarLocal(CHAVE_ITENS, t); }

/** resposta: 'C' | 'E' | 'B' (em branco). Devolve o registro. */
export function responderItem(itemId, resposta, momento = Date.now()) {
    const [missaoId, i] = String(itemId).split('#');
    const item = ITENS[missaoId] && ITENS[missaoId][Number(i)];
    if (!item || !['C', 'E', 'B'].includes(resposta)) return null;
    const t = lerItens();
    const dia = diaLocal(momento);
    const r = t[itemId] || { n: 0, ok: 0, hist: [] };
    const acertou = resposta !== 'B' && (resposta === 'C') === item.c;
    r.n++; if (acertou) r.ok++;
    r.hist = [...(r.hist || []), { dia, resposta, acertou }].slice(-MAX_HIST);
    r.ultima = { dia, resposta, acertou, em: momento };
    // errou ou deixou em branco: volta (o padrão é 2 dias; a causa marcada ajusta); acertou: sai da fila
    r.voltaEm = acertou ? null : somarDias(dia, 2);
    r.materia = MATERIA_DA_AREA[areaDe(missaoId)] || null;
    t[itemId] = r;
    gravarItens(t);
    return r;
}

/** Marca a causa do erro (mesmas causas das questões) e reagenda a volta pelo prazo da causa. */
export function causaDoItem(itemId, causa, momento = Date.now()) {
    if (!CAUSAS[causa]) return null;
    const t = lerItens();
    const r = t[itemId];
    if (!r || !r.ultima || r.ultima.acertou) return null;
    registrarCausa(`lab:${itemId}`, causa, momento);
    r.voltaEm = somarDias(r.ultima.dia, CAUSAS[causa].dias);
    r.em = momento;   // v284: a mudança da causa também vai para a nuvem
    gravarItens(t);
    return r;
}

/** Itens que voltam hoje na área (os errados cujo dia chegou e que não foram respondidos hoje). */
export function itensQueVoltam(area, hoje = diaLocal(), limite = 2) {
    const t = lerItens();
    return Object.entries(t)
        .filter(([k, r]) => areaDe(k) === area && r && r.voltaEm && r.voltaEm <= hoje && (!r.ultima || r.ultima.dia !== hoje) && ITENS[k.split('#')[0]])
        .sort(([, a], [, b]) => a.voltaEm.localeCompare(b.voltaEm))
        .slice(0, limite)
        .map(([k]) => k);
}

/** Respostas entre dois dias, por matéria: { total: {n, ok, branco}, porMateria: { m: {n, ok} } }. */
export function resumirItens(de, ate) {
    const total = { n: 0, ok: 0, branco: 0 }, porMateria = {};
    Object.entries(lerItens()).forEach(([k, r]) => {
        const mat = r.materia || MATERIA_DA_AREA[areaDe(k)] || 'Laboratório';
        (r.hist || []).forEach((h) => {
            if (!h || h.dia < de || h.dia > ate) return;
            total.n++; if (h.acertou) total.ok++; if (h.resposta === 'B') total.branco++;
            const m = porMateria[mat] || (porMateria[mat] = { n: 0, ok: 0 });
            m.n++; if (h.acertou) m.ok++;
        });
    });
    return { total, porMateria };
}

// ---------- tela ----------
function htmlItem(itemId, hoje) {
    const [missaoId, i] = itemId.split('#');
    const it = ITENS[missaoId][Number(i)];
    const r = lerItens()[itemId];
    const feitoHoje = r && r.ultima && r.ultima.dia === hoje;
    if (!feitoHoje) {
        return `<li class="lp-item" data-lp-item="${esc(itemId)}"><p class="lp-txt">${esc(it.t)}</p>
            <div class="lp-resps"><button type="button" class="lp-r" data-lp="C">Certo</button><button type="button" class="lp-r" data-lp="E">Errado</button><button type="button" class="lp-r lp-branco" data-lp="B">Em branco</button></div></li>`;
    }
    const u = r.ultima;
    const gab = it.c ? 'Certo' : 'Errado';
    const veredito = u.resposta === 'B' ? `<b class="lp-branco-txt">Em branco.</b> Gabarito: ${gab}.` : u.acertou ? `<b class="bc-bom">Isso: ${gab}.</b>` : `<b class="bc-ruim">Não: o gabarito é ${gab}.</b>`;
    const marcada = !u.acertou ? causaDe(`lab:${itemId}`) : null;
    const causaHoje = marcada && marcada.dia === hoje ? marcada.causa : null;
    const chamado = !u.acertou ? `<div class="lp-chamado"><p class="lp-perg">${u.resposta === 'B' ? 'Por que deixou em branco?' : 'Por que você errou?'}</p>
        <div class="lp-causas">${ORDEM_CAUSAS.map((k) => `<button type="button" class="lp-causa${causaHoje === k ? ' ativa' : ''}" data-lp-causa="${k}" aria-pressed="${causaHoje === k}">${esc(CAUSAS[k].rotulo)}</button>`).join('')}</div>
        <p class="lp-volta">${causaHoje ? `Volta em ${CAUSAS[causaHoje].dias === 1 ? '1 dia' : `${CAUSAS[causaHoje].dias} dias`}, no fim de uma missão desta área.` : 'Volta no fim de uma missão desta área; a causa decide quando.'}</p></div>` : '';
    return `<li class="lp-item lp-feito" data-lp-item="${esc(itemId)}"><p class="lp-txt">${esc(it.t)}</p>
        <p class="lp-res">${veredito} ${esc(it.p)}</p>${chamado}</li>`;
}

/** O bloco do fim da missão: itens da missão + os que voltam hoje da mesma área. */
export function htmlItensProva(missaoId, hoje = diaLocal()) {
    const proprios = (ITENS[missaoId] || []).map((_, i) => id(missaoId, i));
    if (!proprios.length) return '';
    const voltam = itensQueVoltam(areaDe(missaoId), hoje).filter((k) => !proprios.includes(k));
    return `<div class="lp-bloco" data-lp-missao="${esc(missaoId)}">
        <p class="lp-tit">Agora como cai na prova</p>
        <p class="lp-sub">Itens certo ou errado, estilo Cebraspe: errado anula um certo, então "em branco" vale quando você não sabe.</p>
        <ol class="lp-lista">${proprios.map((k) => htmlItem(k, hoje)).join('')}</ol>
        ${voltam.length ? `<p class="lp-tit lp-tit2">Voltando de antes</p><ol class="lp-lista">${voltam.map((k) => htmlItem(k, hoje)).join('')}</ol>` : ''}
    </div>`;
}

// Cliques do componente: em captura, para o laboratório por baixo não redesenhar a missão.
function aoClicar(e) {
    const b = e.target.closest && e.target.closest('[data-lp], [data-lp-causa]');
    if (!b) return;
    const li = b.closest('[data-lp-item]');
    const bloco = b.closest('.lp-bloco');
    if (!li || !bloco) return;
    e.stopPropagation();
    e.preventDefault();
    const itemId = li.dataset.lpItem;
    if (b.dataset.lp) responderItem(itemId, b.dataset.lp);
    else if (b.dataset.lpCausa) causaDoItem(itemId, b.dataset.lpCausa);
    const novo = document.createElement('div');
    novo.innerHTML = htmlItem(itemId, diaLocal());
    li.replaceWith(novo.firstElementChild);
}
if (typeof document !== 'undefined' && !globalThis.__focoproItensProva) {
    globalThis.__focoproItensProva = true;
    document.addEventListener('click', aoClicar, true);
}
