// ============================================================
// js/lab/es-missoes.js - Laboratório de Engenharia de Software, parte 1: requisitos (FocoPro, 29/11/2026)
// ============================================================
// Cada missão tem itens: uma frase de requisito e opções. O aluno escolhe ANTES de ver a resposta;
// o app explica o porquê de cada acerto e erro. Gabaritos revisados à mão (conceitos: Sommerville, IEEE 830).

const G = 'ES · Parte 1 · Requisitos';
const CLASSES = ['Funcional (o que o sistema FAZ)', 'Não funcional (QUÃO BEM ou sob qual restrição)', 'Regra de negócio (regra da EMPRESA)'];
const G2 = 'ES · Parte 2 · Histórias de usuário';
const G3 = 'ES · Parte 3 · Padrões de projeto';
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
        ['Dica de prova', ['Leia o PROBLEMA, não o nome. Pergunte: o que muda, e o que deve ficar igual?']]]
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
    }
];

// Ordem dos itens embaralhada à mão, para a resposta certa não seguir um padrão (A, B, C, A, B, C...).
const ORDEM = { 'es-1': [2, 1, 0, 7, 5, 3, 4, 6], 'es-3': [2, 0, 3, 1], 'es-4': [2, 4, 0, 3, 1] };
MISSOES_ES.forEach(m => { const o = ORDEM[m.id]; if (o) m.itens = o.map(i => m.itens[i]); });
