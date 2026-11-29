// ============================================================
// js/lab/es-missoes.js - Laboratório de Engenharia de Software, parte 1: requisitos (FocoPro, 29/11/2026)
// ============================================================
// Cada missão tem itens: uma frase de requisito e opções. O aluno escolhe ANTES de ver a resposta;
// o app explica o porquê de cada acerto e erro. Gabaritos revisados à mão (conceitos: Sommerville, IEEE 830).

const G = 'ES · Parte 1 · Requisitos';
const CLASSES = ['Funcional (o que o sistema FAZ)', 'Não funcional (QUÃO BEM ou sob qual restrição)', 'Regra de negócio (regra da EMPRESA)'];
const DEFEITOS = ['Vago: não dá para testar', 'Composto: são vários requisitos num só', 'Diz COMO fazer, não O QUE', 'Está bom: claro, único e testável'];

export const MISSOES_ES = [
    {
        id: 'es-0', grupo: G, titulo: 'Tutorial: funcional, não funcional ou regra?', tipo: 'tutorial',
        historia: 'Todo requisito cai em um destes três grupos. Funcional diz o que o sistema faz. Não funcional diz quão bem ele faz (velocidade, segurança, usabilidade). Regra de negócio vem da empresa ou da lei e existiria mesmo sem o software. Classifique cada frase.',
        itens: [
            { texto: 'O sistema deve permitir que o cliente cancele um pedido.', opcoes: CLASSES, certa: 0, porque: 'É uma função: o usuário faz algo e o sistema responde. Funcional.' },
            { texto: 'O sistema deve responder a qualquer consulta em até 2 segundos.', opcoes: CLASSES, certa: 1, porque: 'Não é uma função nova: é quão rápido ela deve ser. Desempenho é o exemplo mais cobrado de requisito não funcional.' },
            { texto: 'Pedidos acima de R$ 500 precisam da aprovação do gerente.', opcoes: CLASSES, certa: 2, porque: 'É política da empresa. Ela valeria mesmo com pedidos em papel. O sistema só a aplica, e por isso vira funcionalidade depois. A origem é a regra.' },
            { texto: 'Os dados do cartão devem trafegar criptografados.', opcoes: CLASSES, certa: 1, porque: 'Segurança é atributo de qualidade, não função do usuário. Não funcional.' }
        ]
    },
    {
        id: 'es-1', grupo: G, titulo: 'Classificar: loja virtual', tipo: 'classificar',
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
        id: 'es-2', grupo: G, titulo: 'Achar o defeito do requisito', tipo: 'defeito',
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
];
