// ============================================================
// js/lab/es-missoes.js - Laboratório de Engenharia de Software, parte 1: requisitos (FocoPro, 29/11/2026)
// ============================================================
// Cada missão tem itens: uma frase de requisito e opções. O aluno escolhe ANTES de ver a resposta;
// o app explica o porquê de cada acerto e erro. Gabaritos revisados à mão (conceitos: Sommerville, IEEE 830).

const G = 'ES · Parte 1 · Requisitos';
const CLASSES = ['Funcional (o que o sistema FAZ)', 'Não funcional (QUÃO BEM ou sob qual restrição)', 'Regra de negócio (regra da EMPRESA)'];
const G2 = 'ES · Parte 2 · Histórias de usuário';
const G3 = 'ES · Parte 3 · Padrões de projeto';
const G4 = 'ES · Parte 4 · Scrum';
const G5 = 'ES · Parte 5 · Testes';
const PAPEIS = ['Product Owner', 'Scrum Master', 'Developers (time de desenvolvimento)'];
const NIVEIS = ['Teste unitário', 'Teste de integração', 'Teste de sistema', 'Teste de aceitação'];
const FALTA = ['Falta o QUEM (Como...)', 'Falta o QUÊ (quero...)', 'Falta o PARA QUÊ (valor)', 'Está completa'];
const INVEST = ['Grande demais (não cabe numa iteração)', 'Não testável', 'Tarefa técnica, sem valor para o usuário', 'Depende de outra história', 'Está boa'];
const DEFEITOS = ['Vago: não dá para testar', 'Composto: são vários requisitos num só', 'Diz COMO fazer, não O QUE', 'Está bom: claro, único e testável'];

export const RESUMOS = {
    req: [['Requisitos: o resumo', ['<b>Funcional</b> o que o sistema FAZ', '<b>Não funcional</b> quão bem (desempenho, segurança, usabilidade...)', '<b>Regra de negócio</b> regra da empresa ou da lei']],
        ['Requisito bom', ['<b>Claro</b> uma só leitura', '<b>Único</b> uma coisa por requisito', '<b>Testável</b> tem número ou critério', '<b>O quê</b>, não como']]],
    hist: [['História de usuário', ['<b>Como</b> [quem], <b>quero</b> [o quê], <b>para</b> [por quê].', 'O "para" é o valor: sem ele, ninguém sabe se vale a pena fazer.']],
        ['INVEST: história boa', ['<b>I</b>ndependente', '<b>N</b>egociável', '<b>V</b>aliosa para o usuário', '<b>E</b>stimável', '<b>S</b>mall: cabe numa iteração', '<b>T</b>estável']],
        ['Critério de aceite', ['<b>Dado</b> [situação], <b>quando</b> [ação], <b>então</b> [resultado que dá para conferir].']]],
    pad: [['Padrões de projeto (GoF)', ['<b>Criacionais</b>: como criar objetos (Singleton, Factory Method)', '<b>Estruturais</b>: como montar objetos (Adapter, Decorator)', '<b>Comportamentais</b>: como objetos conversam (Observer, Strategy)']],
        ['Dica de prova', ['Leia o PROBLEMA, não o nome. Pergunte: o que muda, e o que deve ficar igual?']]],
    scrum: [['Scrum: 3 responsabilidades', ['<b>Product Owner</b> ordena o Product Backlog e maximiza o valor', '<b>Scrum Master</b> garante o Scrum e remove impedimentos', '<b>Developers</b> constroem o Incremento e decidem COMO']],
        ['5 eventos', ['<b>Sprint</b> até 1 mês, contém os outros', '<b>Planning</b> o quê e como (até 8 h)', '<b>Daily</b> 15 min, para os Developers', '<b>Review</b> mostra o Incremento (até 4 h)', '<b>Retrospectiva</b> melhora o processo (até 3 h)']],
        ['3 artefatos e compromissos', ['<b>Product Backlog</b> → Meta do Produto', '<b>Sprint Backlog</b> → Meta da Sprint', '<b>Incremento</b> → Definição de Pronto']]],
    teste: [['Níveis de teste', ['<b>Unitário</b> uma função ou classe, isolada', '<b>Integração</b> peças conversando', '<b>Sistema</b> o sistema inteiro', '<b>Aceitação</b> o cliente confere se atende']],
        ['Caixa-preta × caixa-branca', ['<b>Preta</b> olha entrada e saída (partição, valor-limite)', '<b>Branca</b> olha o código (cobertura de comandos, desvios, caminhos)']],
        ['Erro, defeito, falha', ['<b>Erro</b> engano da pessoa', '<b>Defeito</b> (bug) o que ficou no código', '<b>Falha</b> o comportamento errado na execução']]]
};

export const MISSOES_ES = [
    {
        id: 'es-0', grupo: G, titulo: 'Tutorial: funcional, não funcional ou regra?', tipo: 'tutorial', tema: 'req',
        historia: 'Todo requisito cai em um destes três grupos. Funcional diz o que o sistema faz. Não funcional diz quão bem ele faz (velocidade, segurança, usabilidade). Regra de negócio vem da empresa ou da lei e existiria mesmo sem o software. Classifique cada frase.',
        itens: [
            { texto: 'O sistema deve permitir que o cliente cancele um pedido.', opcoes: CLASSES, certa: 0, porque: 'É uma função: o usuário faz algo e o sistema responde. Funcional.' },
            { texto: 'O sistema deve responder a qualquer consulta em até 2 segundos.', opcoes: CLASSES, certa: 1, porque: 'Não é uma função nova: é quão rápido ela deve ser. Desempenho é o exemplo mais cobrado de requisito não funcional.' },
            { texto: 'Pedidos acima de R$ 500 precisam da aprovação do gerente.', opcoes: CLASSES, certa: 2, porque: 'É política da empresa. Ela valeria mesmo com pedidos em papel. O sistema só a aplica, e por isso vira funcionalidade depois. A origem é a regra.' },
            { texto: 'Os dados do cartão devem trafegar criptografados.', opcoes: CLASSES, certa: 1, porque: 'Segurança é atributo de qualidade, não função do usuário. Não funcional.' }
        ]
    },
    {
        id: 'es-1', tema: 'req', grupo: G, titulo: 'Classificar: loja virtual', tipo: 'classificar',
        historia: 'Agora sem dica: a loja virtual da Ana pediu estes requisitos. Escolha o grupo de cada um.',
        itens: [
            { texto: 'O sistema deve emitir nota fiscal ao fechar a venda.', opcoes: CLASSES, certa: 0, porque: 'Ação que o sistema executa. Funcional.' },
            { texto: 'O sistema deve ficar disponível 99,9% do tempo.', opcoes: CLASSES, certa: 1, porque: 'Disponibilidade é atributo de qualidade. Não funcional.' },
            { texto: 'Só maiores de 18 anos podem abrir conta.', opcoes: CLASSES, certa: 2, porque: 'Regra que vem da empresa ou da lei, independente de software.' },
            { texto: 'O usuário deve poder exportar o relatório em PDF.', opcoes: CLASSES, certa: 0, porque: 'Função que o usuário aciona. Funcional.' },
            { texto: 'A tela deve funcionar em celular e em computador.', opcoes: CLASSES, certa: 1, porque: 'Fala de portabilidade e usabilidade, não de uma função. Não funcional.' },
            { texto: 'O desconto máximo por venda é de 15%.', opcoes: CLASSES, certa: 2, porque: 'Limite definido pela empresa. Regra de negócio.' },
            { texto: 'O sistema deve enviar e-mail de confirmação depois do cadastro.', opcoes: CLASSES, certa: 0, porque: 'Comportamento do sistema em resposta a um evento. Funcional.' },
            { texto: 'O sistema deve suportar 5.000 usuários ao mesmo tempo.', opcoes: CLASSES, certa: 1, porque: 'Capacidade e desempenho. Não funcional.' }
        ]
    },
    {
        id: 'es-2', tema: 'req', grupo: G, titulo: 'Achar o defeito do requisito', tipo: 'defeito',
        historia: 'Um bom requisito é claro, único e testável. Estes foram escritos às pressas. Diga qual é o defeito de cada um (ou se está bom). Cuidado: um deles não tem defeito.',
        itens: [
            { texto: 'O sistema deve ser rápido.', opcoes: DEFEITOS, certa: 0, porque: 'Rápido quanto? Sem número, ninguém consegue testar. Conserto: "a busca deve responder em até 2 s com 10 mil produtos".' },
            { texto: 'O sistema deve cadastrar, alterar, excluir e imprimir clientes.', opcoes: DEFEITOS, certa: 1, porque: 'São quatro requisitos num só. Se um falha, o teste inteiro falha. Separe em quatro.' },
            { texto: 'O sistema deve guardar os clientes numa tabela MySQL com índice na coluna CPF.', opcoes: DEFEITOS, certa: 2, porque: 'Descreve a solução (MySQL, índice), não a necessidade ("guardar clientes e achar por CPF"). Fica a menos que o cliente imponha a tecnologia: aí é restrição, e deve estar marcada assim.' },
            { texto: 'O sistema deve ser fácil de usar.', opcoes: DEFEITOS, certa: 0, porque: 'Fácil para quem? Medido como? Conserto: "um usuário novo conclui uma compra em até 3 min sem ajuda".' },
            { texto: 'Depois de 5 tentativas seguidas de senha errada, o sistema deve bloquear o login por 15 minutos.', opcoes: DEFEITOS, certa: 3, porque: 'Uma condição, um resultado, números que dá para testar. Está bom.' },
            { texto: 'O sistema deve usar React na tela de pedidos.', opcoes: DEFEITOS, certa: 2, porque: 'Diz a ferramenta, não o que a tela deve permitir. Só é aceitável se for restrição imposta pelo cliente.' }
        ]
    }
    ,
    {
        id: 'es-3', tema: 'hist', grupo: G2, titulo: 'Tutorial: o que falta na história?', tipo: 'tutorial',
        historia: 'A história de usuário tem três partes: Como [quem], quero [o quê], para [por quê]. Em cada frase, diga o que falta.',
        itens: [
            { texto: 'Quero ver meu saldo, para saber quanto posso gastar.', opcoes: FALTA, certa: 0, porque: 'Não diz quem quer. Cliente, gerente e auditor veem saldos diferentes.' },
            { texto: 'Como cliente, para saber o status da minha entrega.', opcoes: FALTA, certa: 1, porque: 'Não diz o que o cliente quer fazer. Falta a ação ("quero consultar o rastreio").' },
            { texto: 'Como cliente, quero filtrar produtos por preço.', opcoes: FALTA, certa: 2, porque: 'Sem o "para quê", não dá para saber se o filtro resolve a dor real (achar o que cabe no bolso) nem priorizar.' },
            { texto: 'Como gerente, quero ver as vendas do dia, para decidir a reposição de estoque.', opcoes: FALTA, certa: 3, porque: 'Tem quem, o quê e o porquê. Completa.' }
        ]
    },
    {
        id: 'es-4', tema: 'hist', grupo: G2, titulo: 'Achar o defeito (INVEST)', tipo: 'defeito',
        historia: 'Uma boa história é independente, valiosa, pequena e testável (INVEST). Qual defeito cada uma tem? Uma delas está boa.',
        itens: [
            { texto: 'Como usuário, quero um sistema completo de pedidos, pagamentos e entregas, para comprar.', opcoes: INVEST, certa: 0, porque: 'É um épico, não cabe numa iteração. Quebre em histórias menores (montar carrinho, pagar com cartão, acompanhar entrega).' },
            { texto: 'Como usuário, quero que o app seja agradável, para gostar de usar.', opcoes: INVEST, certa: 1, porque: 'Agradável não se confere. Sem critério de aceite objetivo, o time nunca sabe se terminou.' },
            { texto: 'Como time, quero criar a tabela de clientes no banco.', opcoes: INVEST, certa: 2, porque: 'É tarefa técnica: o usuário não percebe valor nela sozinha. Vira tarefa dentro de uma história com valor (ex.: "cadastrar cliente").' },
            { texto: 'Como cliente, quero pagar com cartão, mas só dá para fazer depois que "Montar carrinho" e "Login" estiverem prontas.', opcoes: INVEST, certa: 3, porque: 'Depende de outras histórias: perde o "I" de independente e trava o planejamento. Reorganize para que possa ser entregue sozinha.' },
            { texto: 'Como cliente, quero filtrar produtos por faixa de preço, para achar o que cabe no meu bolso.', opcoes: INVEST, certa: 4, porque: 'Pequena, com valor claro e testável (filtrei de 10 a 50, só aparecem produtos nessa faixa). Está boa.' }
        ]
    },
    {
        id: 'es-5', tema: 'hist', grupo: G2, titulo: 'Critério de aceite e como dividir', tipo: 'classificar',
        historia: 'Critério de aceite diz quando a história está pronta. O formato clássico é Dado / Quando / Então. Escolha a melhor opção em cada caso.',
        itens: [
            { texto: 'História: "Como cliente, quero redefinir minha senha, para voltar a acessar a conta." Qual critério de aceite é bom?',
              opcoes: ['O sistema deve ser seguro.', 'Dado que informei um e-mail cadastrado, quando peço a redefinição, então recebo um link que vale por 1 hora.', 'Usar a biblioteca de e-mail da equipe.'], certa: 1, porque: 'Tem situação, ação e resultado que dá para conferir. "Seguro" é vago e a biblioteca é solução, não critério.' },
            { texto: '"Dado que o carrinho está vazio, quando clico em Pagar, então ___". Qual fecha melhor?',
              opcoes: ['tudo deve funcionar bem.', 'o sistema trava.', 'vejo o aviso "Adicione um item" e continuo no carrinho.'], certa: 2, porque: 'O "então" tem de ser algo observável. "Funcionar bem" não dá para conferir, e travar é bug.' },
            { texto: 'A história "Como lojista, quero gerenciar produtos" ficou grande demais. O que fazer?',
              opcoes: ['Deixar como está: o time se vira.', 'Quebrar em histórias menores: cadastrar, alterar, excluir e listar produtos.', 'Juntar com a história de pedidos para ganhar tempo.'], certa: 1, porque: 'Dividir por funcionalidade entrega valor mais cedo e deixa cada parte estimável e testável.' }
        ]
    },
    {
        id: 'es-6', tema: 'pad', grupo: G3, titulo: 'Tutorial: qual padrão resolve?', tipo: 'tutorial',
        historia: 'Padrão de projeto é uma solução conhecida para um problema que se repete. Na prova, não adianta decorar o nome: leia o problema e pergunte o que muda e o que deve ficar igual.',
        itens: [
            { texto: 'Só pode existir uma instância da conexão com o banco em todo o sistema.', opcoes: ['Singleton', 'Observer', 'Strategy', 'Decorator'], certa: 0, porque: 'Singleton garante uma única instância e um ponto de acesso global a ela. Criacional.' },
            { texto: 'Quando o preço de um produto muda, vários painéis e o e-mail precisam ser avisados automaticamente.', opcoes: ['Factory Method', 'Adapter', 'Observer', 'Singleton'], certa: 2, porque: 'Observer: um objeto (assunto) avisa todos os interessados quando muda. Comportamental.' },
            { texto: 'O cálculo do frete muda conforme a transportadora (Correios, motoboy, retirada) e queremos trocar o algoritmo sem mexer no resto.', opcoes: ['Strategy', 'Decorator', 'Adapter', 'Singleton'], certa: 0, porque: 'Strategy encapsula cada algoritmo e permite trocar em tempo de execução. Comportamental.' }
        ]
    },
    {
        id: 'es-7', tema: 'pad', grupo: G3, titulo: 'Escolher o padrão sem dica', tipo: 'classificar',
        historia: 'Agora seis problemas. Algumas opções são parecidas de propósito: leia o problema com calma.',
        itens: [
            { texto: 'O código não deve saber qual classe concreta de notificação criar (e-mail, SMS, push). Uma classe decide qual criar.', opcoes: ['Strategy', 'Factory Method', 'Observer', 'Adapter'], certa: 1, porque: 'Factory Method delega a criação a um método que escolhe a classe concreta. Criacional. Strategy troca algoritmo, não cria objeto.' },
            { texto: 'Uma biblioteca antiga tem interface incompatível com a que o sistema espera. Precisa de uma peça que traduza uma para a outra.', opcoes: ['Decorator', 'Adapter', 'Singleton', 'Factory Method'], certa: 1, porque: 'Adapter converte uma interface em outra que o cliente espera. Estrutural.' },
            { texto: 'Acrescentar borda, rolagem e sombra a uma janela em tempo de execução, sem criar uma subclasse para cada combinação.', opcoes: ['Adapter', 'Strategy', 'Decorator', 'Observer'], certa: 2, porque: 'Decorator embrulha o objeto e adiciona comportamento, sem subclasses. Estrutural.' },
            { texto: 'Um botão "Exportar" gera PDF, Excel ou CSV conforme a escolha, e novos formatos devem entrar sem mexer no botão.', opcoes: ['Strategy', 'Singleton', 'Adapter', 'Observer'], certa: 0, porque: 'Cada formato é um algoritmo intercambiável: Strategy. O botão só chama a interface comum.' },
            { texto: 'Vários gráficos de uma tela devem se atualizar sozinhos quando os dados do modelo mudam.', opcoes: ['Decorator', 'Factory Method', 'Singleton', 'Observer'], certa: 3, porque: 'Observer: os gráficos se inscrevem no modelo e são avisados a cada mudança.' },
            { texto: 'As configurações do aplicativo devem ser lidas do arquivo uma só vez e compartilhadas por todas as telas.', opcoes: ['Singleton', 'Strategy', 'Decorator', 'Adapter'], certa: 0, porque: 'Uma única instância compartilhada: Singleton. Cuidado em prova: ele também é criticado por criar estado global.' }
        ]
    },
    {
        id: 'es-8', tema: 'scrum', grupo: G4, titulo: 'Tutorial: quem faz o quê no Scrum?', tipo: 'tutorial',
        historia: 'O Scrum tem três responsabilidades. O Product Owner decide O QUE vale mais a pena fazer. Os Developers decidem COMO fazer e fazem. O Scrum Master cuida para o Scrum funcionar. Diga quem é o responsável em cada caso.',
        itens: [
            { texto: 'Ordenar o Product Backlog: decidir qual item vem primeiro.', opcoes: PAPEIS, certa: 0, porque: 'Ordenar o backlog e maximizar o valor é do Product Owner. Ele pode delegar o trabalho, mas continua responsável.' },
            { texto: 'Decidir como transformar os itens escolhidos em um Incremento pronto.', opcoes: PAPEIS, certa: 2, porque: 'Ninguém diz aos Developers como fazer o trabalho, nem o Scrum Master. Eles se auto-gerenciam.' },
            { texto: 'Ajudar o time a remover um impedimento que está travando a Sprint.', opcoes: PAPEIS, certa: 1, porque: 'Remover impedimentos e ensinar o Scrum é do Scrum Master. Ele é líder que serve, não chefe.' },
            { texto: 'Cancelar a Sprint porque a Meta da Sprint ficou obsoleta.', opcoes: PAPEIS, certa: 0, porque: 'Só o Product Owner pode cancelar a Sprint. Pegadinha clássica: não é o Scrum Master.' }
        ]
    },
    {
        id: 'es-9', tema: 'scrum', grupo: G4, titulo: 'Eventos e artefatos: pegadinhas de prova', tipo: 'classificar',
        historia: 'Agora sem dica. Estas são as afirmações que as bancas mais usam para pegar candidato.',
        itens: [
            { texto: 'Qual é a duração máxima da Daily Scrum?', opcoes: ['30 minutos', '15 minutos', '1 hora', 'Não tem limite'], certa: 1, porque: 'A Daily dura 15 minutos, todo dia, no mesmo horário e lugar. Ela é dos Developers.' },
            { texto: 'Em qual evento o time inspeciona COMO trabalhou (pessoas, processos, ferramentas) e planeja melhorias?', opcoes: ['Sprint Review', 'Sprint Planning', 'Sprint Retrospective', 'Daily Scrum'], certa: 2, porque: 'A Retrospectiva olha o processo. A Review olha o PRODUTO (o Incremento) junto com os interessados. Bancas trocam as duas.' },
            { texto: 'A qual artefato está ligada a Definição de Pronto (Definition of Done)?', opcoes: ['Incremento', 'Product Backlog', 'Sprint Backlog', 'Nenhum'], certa: 0, porque: 'Cada artefato tem um compromisso: Product Backlog → Meta do Produto; Sprint Backlog → Meta da Sprint; Incremento → Definição de Pronto.' },
            { texto: 'Qual a duração máxima de uma Sprint?', opcoes: ['2 semanas', '3 meses', '1 mês', 'O que o PO quiser'], certa: 2, porque: 'Até um mês. Sprints de 2 semanas são comuns, mas não obrigatórias.' },
            { texto: '"No meio da Sprint, o gerente acrescenta trabalho que põe a Meta da Sprint em risco." Segundo o Scrum:', opcoes: ['Pode, se o PO autorizar', 'Não pode: nenhuma mudança que ponha a Meta da Sprint em risco é feita', 'Pode, desde que a Sprint seja estendida', 'Pode, o Scrum Master replaneja'], certa: 1, porque: 'Durante a Sprint, nada que ponha a Meta em risco entra, e a qualidade não cai. O escopo pode ser renegociado com o PO, mas sem sacrificar a Meta.' },
            { texto: 'Quem pertence ao Scrum Team?', opcoes: ['Só os Developers', 'PO, Scrum Master e Developers', 'Developers e gerente de projeto', 'PO e cliente'], certa: 1, porque: 'O Scrum Team é PO + Scrum Master + Developers, sem subtimes nem hierarquia. Não existe "gerente de projeto" no Scrum.' }
        ]
    },
    {
        id: 'es-10', tema: 'teste', grupo: G5, titulo: 'Tutorial: qual nível de teste?', tipo: 'tutorial',
        historia: 'Teste se organiza por tamanho do que é testado. Unitário: uma peça sozinha. Integração: peças juntas. Sistema: tudo funcionando como um todo. Aceitação: o cliente confere se é o que pediu. Diga o nível de cada caso.',
        itens: [
            { texto: 'Testar só a função calcularDesconto(valor), sem banco nem tela.', opcoes: NIVEIS, certa: 0, porque: 'Uma unidade isolada. Dependências são trocadas por simulações (mocks). Unitário.' },
            { texto: 'Conferir se o módulo de pedidos grava corretamente no módulo de estoque.', opcoes: NIVEIS, certa: 1, porque: 'Dois módulos conversando: o foco é a interface entre eles. Integração.' },
            { texto: 'O cliente usa o sistema pronto e confirma que ele resolve o processo de vendas dele.', opcoes: NIVEIS, certa: 3, porque: 'Quem decide é o usuário, contra os requisitos dele. Aceitação (pode ser alfa ou beta).' },
            { texto: 'Rodar o sistema completo, num ambiente parecido com o real, conferindo desempenho e segurança.', opcoes: NIVEIS, certa: 2, porque: 'O sistema inteiro, incluindo requisitos não funcionais, testado pelo time. Sistema.' }
        ]
    },
    {
        id: 'es-11', tema: 'teste', grupo: G5, titulo: 'Técnicas de teste sem dica', tipo: 'classificar',
        historia: 'Agora técnicas e conceitos. Leia com calma: as alternativas parecidas são de propósito.',
        itens: [
            { texto: 'O campo idade aceita de 18 a 60. Pela análise de valor-limite, quais valores testar?', opcoes: ['20, 30 e 40', '17, 18, 60 e 61', '0 e 100', 'Só 18 e 60'], certa: 1, porque: 'Bugs moram nas bordas (um "<" no lugar de "<="). Testa-se o limite e o vizinho de fora de cada lado.' },
            { texto: 'Dividir as entradas em grupos que o sistema deve tratar igual (menor de 18, de 18 a 60, acima de 60) e testar um valor de cada.', opcoes: ['Valor-limite', 'Teste de regressão', 'Partição de equivalência', 'Cobertura de desvios'], certa: 2, porque: 'Partição de equivalência: um representante por grupo basta, porque o sistema deveria se comportar igual dentro do grupo. É caixa-preta.' },
            { texto: 'O programador escreveu "if (idade > 18)" em vez de ">=". O cliente de 18 anos foi recusado. O que é o quê?', opcoes: ['Erro: o engano do programador. Defeito: o ">" no código. Falha: a recusa na tela.', 'Tudo é bug, são sinônimos.', 'Falha: o engano. Erro: o código. Defeito: a tela.', 'Defeito: o engano. Falha: o código. Erro: a tela.'], certa: 0, porque: 'A pessoa erra, o erro vira defeito no código e o defeito, quando executado, causa a falha. Defeito pode existir sem falha, se aquele trecho nunca rodar.' },
            { texto: 'O teste é escrito ANTES do código: ele falha, você escreve o mínimo para passar, depois melhora o código.', opcoes: ['Teste de aceitação', 'Teste de regressão', 'Teste caixa-branca', 'TDD (vermelho, verde, refatorar)'], certa: 3, porque: 'TDD: vermelho (teste falha), verde (passa com o mínimo), refatorar (limpa sem quebrar).' },
            { texto: 'Depois de corrigir um bug, rodar de novo os testes antigos para ver se nada que funcionava quebrou.', opcoes: ['Teste de regressão', 'Teste de fumaça', 'Teste de estresse', 'Teste unitário'], certa: 0, porque: 'Regressão: garante que a mudança não estragou o que já funcionava. Por isso costuma ser automatizado.' },
            { texto: '"Estamos construindo o produto certo?" é uma pergunta de:', opcoes: ['Verificação', 'Validação', 'Depuração', 'Inspeção'], certa: 1, porque: 'Validação: produto certo (atende o cliente). Verificação: produto feito certo (segue a especificação). Frase de Boehm, cai muito.' }
        ]
    }
];

// Ordem dos itens embaralhada à mão, para a resposta certa não seguir um padrão (A, B, C, A, B, C...).
const ORDEM = { 'es-1': [2, 1, 0, 7, 5, 3, 4, 6], 'es-3': [2, 0, 3, 1], 'es-4': [2, 4, 0, 3, 1] };
MISSOES_ES.forEach(m => { const o = ORDEM[m.id]; if (o) m.itens = o.map(i => m.itens[i]); });
