// ============================================================
// js/lab/rlm-missoes.js - Laboratório de Raciocínio Lógico, parte 1: lógica proposicional (v296, 18/12/2026)
// ============================================================
// Pedido do Nathan (18/12): o próximo laboratório é o de RLM (estava em 0,3× do que a prova pede).
// Duas formas de etapa:
//   tabela  → o aluno preenche as colunas de "preencher" (V/F), linha a linha, e confere;
//   escolha → uma pergunta com opções, no jeito do Cebraspe (equivalência, negação, contagem de linhas).
// Os valores das tabelas saem do motor (js/lab/rlm-logica.js): nada digitado à mão.
import { v, nao, e, ou, se, sse, oux } from './rlm-logica.js';

const P = v('P'), Q = v('Q'), R = v('R');
const G = 'Raciocínio Lógico · Parte 1 · Lógica proposicional';

export const RESUMOS = {
    con: [['Os conectivos', ['<b>∧ (e)</b>: V só quando os dois são V', '<b>∨ (ou)</b>: F só quando os dois são F', '<b>¬ (não)</b>: troca V por F']],
        ['Como ler a tabela', ['Cada linha é um cenário possível', 'Com 2 proposições: 4 linhas; com 3: 8 (2ⁿ)', 'Ordem: P = V V F F, Q = V F V F']]],
    cond: [['Condicional P → Q', ['F só em <b>V → F</b> (a "Vera Fischer")', 'Se P é F, a condicional é V (não prometeu nada)', 'P → Q ≡ <b>¬P ∨ Q</b>']],
        ['Bicondicional e ou exclusivo', ['<b>↔</b>: V quando os dois são iguais', '<b>⊻</b> ("ou... ou..."): V quando são diferentes', 'P ⊻ Q é a negação de P ↔ Q']]],
    neg: [['Negações (De Morgan)', ['¬(P ∧ Q) ≡ <b>¬P ∨ ¬Q</b> (troca "e" por "ou")', '¬(P ∨ Q) ≡ <b>¬P ∧ ¬Q</b> (troca "ou" por "e")', '¬(P → Q) ≡ <b>P ∧ ¬Q</b> (mantém o 1º, nega o 2º)']],
        ['Na prova', ['A negação de uma condicional <b>não</b> é outra condicional', '"Não é verdade que..." pede De Morgan']]],
    equiv: [['Equivalências da condicional', ['P → Q ≡ <b>¬Q → ¬P</b> (contrapositiva: inverte e nega)', 'P → Q ≡ <b>¬P ∨ Q</b>', '<b>Q → P</b> (recíproca) NÃO é equivalente', '<b>¬P → ¬Q</b> (inversa) NÃO é equivalente']]],
    taut: [['Tipos de proposição', ['<b>Tautologia</b>: V em todas as linhas', '<b>Contradição</b>: F em todas as linhas', '<b>Contingência</b>: tem V e F']],
        ['Linhas da tabela', ['n proposições simples → <b>2ⁿ</b> linhas', 'Conte as letras <b>diferentes</b>, não as repetidas']]]
};

export const MISSOES_RLM = [
    {
        id: 'rlm-0', grupo: G, tema: 'con', titulo: 'Tutorial: "e", "ou" e "não"', tipo: 'tutorial',
        historia: 'A tabela-verdade testa a proposição em todos os cenários. Toque em cada célula da coluna em branco para marcar V ou F, depois confira.',
        etapas: [
            { tipo: 'tabela', preencher: [e(P, Q)], porque: '"P e Q" só é verdadeira quando as duas partes são verdadeiras: só na 1ª linha.' },
            { tipo: 'tabela', preencher: [ou(P, Q)], porque: '"P ou Q" só é falsa quando as duas partes são falsas: só na última linha.' },
            { tipo: 'tabela', preencher: [nao(P), e(nao(P), Q)], porque: 'Primeiro negue P (troca V por F). Depois aplique o "e" entre ¬P e Q: V só na 3ª linha.' },
            { tipo: 'escolha', texto: 'Sabe-se que a proposição "O sistema está online ou o backup está atualizado" é falsa. Então:', opcoes: ['O sistema está offline e o backup está desatualizado', 'O sistema está online e o backup está desatualizado', 'Pelo menos uma das duas partes é verdadeira', 'Não é possível concluir nada'], certa: 0, porque: '"Ou" só é falso quando as duas partes são falsas. Então as duas são falsas.' }
        ]
    },
    {
        id: 'rlm-1', grupo: G, tema: 'cond', titulo: 'Condicional: o "se... então"', tipo: 'tabela',
        historia: 'A condicional é a mais cobrada. Ela é uma promessa: só é quebrada quando a condição acontece (V) e o prometido não acontece (F).',
        etapas: [
            { tipo: 'tabela', preencher: [se(P, Q)], porque: 'Única linha falsa: P verdadeira e Q falsa (V → F). Nas linhas em que P é F, a condicional é V.' },
            { tipo: 'tabela', preencher: [nao(P), ou(nao(P), Q)], porque: 'Compare com a tabela de P → Q: é a mesma coluna (V F V V). Por isso P → Q ≡ ¬P ∨ Q.' },
            { tipo: 'escolha', texto: '"Se chover, então levo o guarda-chuva." Não choveu, e eu levei o guarda-chuva. A proposição é:', opcoes: ['Verdadeira', 'Falsa', 'Nem verdadeira nem falsa'], certa: 0, porque: 'A condição (chover) é F. Com antecedente F, a condicional é sempre V: a promessa não foi testada.' },
            { tipo: 'escolha', texto: 'Em qual situação a proposição "Se o servidor caiu, então o alerta tocou" é falsa?', opcoes: ['O servidor caiu e o alerta não tocou', 'O servidor não caiu e o alerta tocou', 'O servidor não caiu e o alerta não tocou', 'O servidor caiu e o alerta tocou'], certa: 0, porque: 'Só V → F torna a condicional falsa: caiu (V) e o alerta não tocou (F).' }
        ]
    },
    {
        id: 'rlm-2', grupo: G, tema: 'cond', titulo: 'Bicondicional e "ou... ou..."', tipo: 'tabela',
        historia: '"Se e somente se" exige que as duas partes andem juntas. "Ou... ou..." (ou exclusivo) exige que sejam diferentes. Uma é a negação da outra.',
        etapas: [
            { tipo: 'tabela', preencher: [sse(P, Q)], porque: 'P ↔ Q é V quando P e Q têm o mesmo valor (VV ou FF).' },
            { tipo: 'tabela', preencher: [oux(P, Q)], porque: 'P ⊻ Q é V quando P e Q têm valores diferentes: exatamente uma das duas é verdadeira.' },
            { tipo: 'escolha', texto: '"Ou Ana viaja, ou Bruno viaja" é verdadeira, e Ana viajou. Então:', opcoes: ['Bruno não viajou', 'Bruno viajou', 'Não dá para saber se Bruno viajou'], certa: 0, porque: 'No "ou... ou...", exatamente um é verdadeiro. Se Ana viajou, Bruno não viajou.' },
            { tipo: 'escolha', texto: 'A negação de "P se e somente se Q" é equivalente a:', opcoes: ['Ou P, ou Q (P ⊻ Q)', '¬P ↔ ¬Q', 'P → ¬Q', '¬P ∧ ¬Q'], certa: 0, porque: 'P ↔ Q é V quando são iguais; P ⊻ Q é V quando são diferentes. Uma é exatamente a negação da outra. (¬P ↔ ¬Q é equivalente a P ↔ Q, não à negação.)' }
        ]
    },
    {
        id: 'rlm-3', grupo: G, tema: 'neg', titulo: 'Negação: De Morgan e a condicional', tipo: 'tabela',
        historia: 'Negar não é colocar um "não" na frente de tudo. No "e" e no "ou", nega as duas partes e troca o conectivo. Na condicional, mantém a 1ª parte e nega a 2ª.',
        etapas: [
            { tipo: 'tabela', fixas: [e(P, Q)], preencher: [nao(e(P, Q)), ou(nao(P), nao(Q))], porque: '¬(P ∧ Q) e ¬P ∨ ¬Q dão a mesma coluna (F V V V): é a lei de De Morgan.' },
            { tipo: 'tabela', fixas: [se(P, Q)], preencher: [nao(se(P, Q)), e(P, nao(Q))], porque: 'A negação de P → Q é V só onde P → Q era F (V e F). É exatamente P ∧ ¬Q.' },
            { tipo: 'escolha', texto: 'A negação de "João é analista e Maria é auditora" é:', opcoes: ['João não é analista ou Maria não é auditora', 'João não é analista e Maria não é auditora', 'Se João não é analista, então Maria não é auditora', 'João é analista ou Maria é auditora'], certa: 0, porque: 'De Morgan: nega as duas partes e troca "e" por "ou".' },
            { tipo: 'escolha', texto: 'A negação de "Se estudo, então sou aprovado" é:', opcoes: ['Estudo e não sou aprovado', 'Se não estudo, então não sou aprovado', 'Não estudo e sou aprovado', 'Se estudo, então não sou aprovado'], certa: 0, porque: '¬(P → Q) ≡ P ∧ ¬Q: mantém a condição e nega o resultado. A negação de uma condicional não é outra condicional.' }
        ]
    },
    {
        id: 'rlm-4', grupo: G, tema: 'equiv', titulo: 'Equivalências da condicional', tipo: 'tabela',
        historia: 'A banca reescreve a condicional e pergunta se ficou equivalente. Só duas trocas valem: a contrapositiva (¬Q → ¬P) e o "não P ou Q".',
        etapas: [
            { tipo: 'tabela', fixas: [se(P, Q)], preencher: [se(nao(Q), nao(P))], porque: 'A contrapositiva tem a mesma coluna (V F V V): inverteu E negou as duas partes.' },
            { tipo: 'tabela', fixas: [se(P, Q)], preencher: [se(Q, P)], porque: 'A recíproca dá V V F V: diferente na 2ª e na 3ª linhas. Inverter sem negar NÃO mantém a equivalência.' },
            { tipo: 'escolha', texto: '"Se o código passou nos testes, então ele vai para produção" é equivalente a:', opcoes: ['Se o código não vai para produção, então ele não passou nos testes', 'Se o código vai para produção, então ele passou nos testes', 'Se o código não passou nos testes, então ele não vai para produção', 'O código passou nos testes e vai para produção'], certa: 0, porque: 'Contrapositiva: inverte e nega (¬Q → ¬P). As outras são a recíproca, a inversa e uma conjunção.' },
            { tipo: 'escolha', texto: '"Se há falha, então o sistema reinicia" é equivalente a:', opcoes: ['Não há falha ou o sistema reinicia', 'Há falha e o sistema reinicia', 'Não há falha e o sistema não reinicia', 'Há falha ou o sistema não reinicia'], certa: 0, porque: 'P → Q ≡ ¬P ∨ Q: nega a 1ª parte, mantém a 2ª e troca por "ou".' }
        ]
    },
    {
        id: 'rlm-5', grupo: G, tema: 'taut', titulo: 'Tautologia, contradição e linhas', tipo: 'tabela',
        historia: 'Algumas proposições são verdadeiras em qualquer cenário (tautologia), outras nunca (contradição). E a quantidade de linhas depende só de quantas proposições simples diferentes existem.',
        etapas: [
            { tipo: 'tabela', preencher: [nao(P), ou(P, nao(P))], porque: 'P ∨ ¬P é V nas duas linhas: tautologia ("chove ou não chove").' },
            { tipo: 'tabela', fixas: [e(P, Q)], preencher: [se(e(P, Q), P)], porque: '(P ∧ Q) → P é V nas 4 linhas: tautologia. Nunca acontece V → F, porque se P ∧ Q é V, P também é.' },
            { tipo: 'escolha', texto: 'A proposição "Se P e Q, então R ou S, ou não P" tem quantas linhas na tabela-verdade?', opcoes: ['16', '8', '32', '5'], certa: 0, porque: 'Proposições simples diferentes: P, Q, R e S (P repete). São 4, então 2⁴ = 16 linhas.' },
            { tipo: 'escolha', texto: 'A proposição P ∧ ¬P é:', opcoes: ['Contradição', 'Tautologia', 'Contingência'], certa: 0, porque: 'P e ¬P nunca são verdadeiras ao mesmo tempo: F em todas as linhas.' }
        ]
    },
    {
        id: 'rlm-6', grupo: G, tema: 'equiv', titulo: 'Três proposições: 8 linhas', tipo: 'tabela',
        historia: 'Com três letras, a tabela tem 8 linhas. Resolva por partes: primeiro o parêntese, depois o conectivo principal.',
        etapas: [
            { tipo: 'tabela', preencher: [e(P, Q), se(e(P, Q), R)], porque: 'P ∧ Q é V só nas duas primeiras linhas. A condicional só é F quando P ∧ Q é V e R é F: a 2ª linha.' },
            { tipo: 'tabela', preencher: [se(Q, R), se(P, se(Q, R))], porque: 'Q → R é F onde Q é V e R é F (2ª e 6ª linhas). P → (Q → R) só é F onde P é V e Q → R é F: a 2ª linha. Igual à tabela anterior: (P ∧ Q) → R ≡ P → (Q → R).' },
            { tipo: 'escolha', texto: '"Se o pedido foi aprovado e pago, então será enviado" é equivalente a:', opcoes: ['Se o pedido foi aprovado, então, se foi pago, será enviado', 'Se o pedido será enviado, então foi aprovado e pago', 'O pedido foi aprovado e pago, e não será enviado', 'Se o pedido não foi aprovado, então não será enviado'], certa: 0, porque: 'As duas tabelas que você preencheu mostram: (P ∧ Q) → R ≡ P → (Q → R).' }
        ]
    }
];
