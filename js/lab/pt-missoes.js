// ============================================================
// js/lab/pt-missoes.js - Laboratório de Português Cebraspe, parte 1 (FocoPro, v295, 17/12/2026)
// ============================================================
// O item mais cobrado de Português no Cebraspe: "a reescrita mantém a correção gramatical e o sentido
// do texto?". Aqui o aluno julga a reescrita e diz POR QUE: mantém / muda o sentido / fica errada.
// Português pesa 25% da prova do Bacen e estava em 0,1× do que a prova pede (equilíbrio, 15/12).
// Gabaritos revisados à mão pela gramática normativa (Bechara, Cegalla) e pelo jeito do Cebraspe.
// Ficaram de fora casos em que gramáticos divergem (ex.: "apesar do prazo ser"), para não ensinar dúvida.

const G = 'Português · Parte 1 · Reescrita (Cebraspe)';
export const JULGAR = ['Mantém a correção e o sentido', 'Fica correta, mas muda o sentido', 'Fica com erro gramatical'];
const VALOR = ['Concessão (embora)', 'Oposição (mas)', 'Causa (porque)', 'Conclusão (portanto)', 'Condição (se)'];

export const RESUMOS = {
    reesc: [['Como julgar a reescrita', ['1º A frase nova está <b>correta</b>? (vírgula, crase, concordância, regência)', '2º Diz a <b>mesma coisa</b>? (sentido, tempo verbal, quem fez o quê)', 'Falhou em uma das duas: o item é <b>Errado</b>']],
        ['Onde a banca esconde a mudança', ['Conectivo com outro valor', 'Vírgula que troca restritiva por explicativa', 'Tempo verbal trocado', 'Informação que some ou aparece']]],
    conect: [['Valor dos conectivos', ['<b>Concessão</b> embora, conquanto, ainda que, mesmo que (+ subjuntivo); apesar de (+ infinitivo)', '<b>Oposição</b> mas, porém, contudo, todavia, entretanto, no entanto, não obstante', '<b>Causa</b> porque, porquanto, visto que, já que, como (no início)', '<b>Conclusão</b> portanto, logo, por isso, pois (depois do verbo)', '<b>Condição</b> se, caso, desde que (+ subjuntivo)']],
        ['Pegadinhas', ['<b>porquanto</b> = porque (não é "portanto")', '<b>pois</b> antes do verbo explica; depois do verbo conclui', '<b>embora</b> pede subjuntivo: "embora fosse"', '<b>caso</b> + presente (falhe); <b>se</b> + futuro (falhar)']]],
    virg: [['Restritiva × explicativa', ['<b>Sem vírgula</b>: restringe, só uma parte ("os servidores que trabalham à noite")', '<b>Entre vírgulas</b>: explica, vale para todos ("os servidores, que trabalham à noite,")', 'Pôr ou tirar essas vírgulas <b>muda o sentido</b>']],
        ['Vírgula proibida', ['Entre o <b>sujeito</b> e o <b>verbo</b>, mesmo com sujeito longo', 'Entre o <b>verbo</b> e o seu <b>complemento</b>']],
        ['Vírgula permitida', ['Adjunto adverbial deslocado (facultativa se for curto)', 'Intercalação: abre e fecha', 'Vocativo: sempre isolado']]],
    voz: [['Voz passiva', ['<b>Analítica</b>: ser + particípio ("O edital foi aprovado")', '<b>Sintética</b>: verbo + se ("Aprovou-se o edital")', 'Na troca, mantenha o <b>tempo verbal</b> e <b>quem fez</b> a ação']],
        ['O "se"', ['<b>Apassivador</b>: verbo com objeto direto; concorda ("Vendem-se casas")', '<b>Indeterminador</b>: verbo com preposição; fica no singular ("Precisa-se de técnicos", "Trata-se de casos")']]],
    crase: [['Crase = a + a', ['Preposição <b>a</b> (pedida pelo verbo ou nome) + artigo <b>a</b> (palavra feminina)', 'Teste: troque por uma palavra masculina; se virar "ao", tem crase']],
        ['Nunca', ['Antes de verbo ("começou a trabalhar")', 'Antes de pronome pessoal ("a ela")', 'Antes de cidade sem artigo ("a Brasília": teste "volto de Brasília")']],
        ['Sempre', ['Horas exatas ("às 8 h")', 'Locução feminina ("à vista", "às vezes")', 'Par "das... às" (artigo dos dois lados)']]]
};

export const MISSOES_PT = [
    {
        id: 'pt-0', grupo: G, titulo: 'Tutorial: como o Cebraspe cobra a reescrita', tipo: 'tutorial', tema: 'reesc',
        historia: 'O item de reescrita pergunta duas coisas de uma vez: a frase nova continua correta? E diz a mesma coisa? Basta falhar em uma para o item ser Errado. Para cada reescrita, escolha: mantém, muda o sentido ou fica errada.',
        itens: [
            { texto: 'Caso o sistema falhe, o backup será restaurado.', reescrita: 'Se o sistema falhar, o backup será restaurado.', opcoes: JULGAR, certa: 0, porque: '"Caso" pede o presente do subjuntivo (falhe); "se" pede o futuro do subjuntivo (falhar). As duas expressam a mesma condição.' },
            { texto: 'Os servidores que trabalham à noite recebem adicional.', reescrita: 'Os servidores, que trabalham à noite, recebem adicional.', opcoes: JULGAR, certa: 1, porque: 'Sem vírgulas, só os que trabalham à noite recebem. Entre vírgulas, a frase passa a dizer que todos trabalham à noite e todos recebem. Está correta, mas é outra informação.' },
            { texto: 'Os candidatos aprovados serão convocados em janeiro.', reescrita: 'Os candidatos aprovados, serão convocados em janeiro.', opcoes: JULGAR, certa: 2, porque: 'Vírgula entre o sujeito ("Os candidatos aprovados") e o verbo ("serão convocados") é erro, por mais longo que o sujeito seja.' },
            { texto: 'O relatório foi entregue ontem, e a diretoria ainda não o leu.', reescrita: 'A diretoria ainda não leu o relatório, que foi entregue ontem.', opcoes: JULGAR, certa: 0, porque: 'Mudou a ordem, mas as duas informações continuam: o relatório foi entregue ontem e não foi lido. A oração entre vírgulas só acrescenta.' }
        ]
    },
    {
        id: 'pt-1', tema: 'conect', grupo: G, titulo: 'Qual é o valor do conectivo?', tipo: 'classificar',
        historia: 'Antes de julgar uma troca de conectivo, é preciso saber o que cada um faz. Escolha o valor do conectivo destacado pela frase.',
        itens: [
            { texto: 'Embora o prazo fosse curto, a equipe entregou o projeto.', opcoes: VALOR, certa: 0, porque: 'Concessão: um obstáculo que não impediu o fato. "Embora" pede o verbo no subjuntivo (fosse).' },
            { texto: 'O sistema é rápido, mas consome muita memória.', opcoes: VALOR, certa: 1, porque: 'Oposição entre duas ideias: rápido × consome muita memória. "Mas" é a adversativa típica.' },
            { texto: 'O servidor caiu, porquanto a fonte de energia falhou.', opcoes: VALOR, certa: 2, porque: '"Porquanto" é "porque": dá a causa. A semelhança com "portanto" é a pegadinha favorita da banca.' },
            { texto: 'Os testes passaram; o código pode, pois, ir para produção.', opcoes: VALOR, certa: 3, porque: '"Pois" depois do verbo, entre vírgulas, é conclusivo: equivale a "portanto".' },
            { texto: 'O código pode ir para produção, pois os testes passaram.', opcoes: VALOR, certa: 2, porque: '"Pois" no início da oração explica o motivo: equivale a "porque". A posição decide o valor.' },
            { texto: 'Conquanto tivesse experiência, o analista errou a estimativa.', opcoes: VALOR, certa: 0, porque: '"Conquanto" = embora = ainda que. Concessão, com o verbo no subjuntivo (tivesse).' },
            { texto: 'Desde que o backup esteja atualizado, a migração pode começar.', opcoes: VALOR, certa: 4, porque: '"Desde que" com o verbo no subjuntivo (esteja) é condição: só começa se o backup estiver atualizado.' },
            { texto: 'A meta não foi atingida; não obstante, a equipe recebeu o bônus.', opcoes: VALOR, certa: 1, porque: 'Aqui "não obstante" liga duas orações e equivale a "contudo": oposição. Seguido de um nome ("não obstante a crise"), seria concessão.' }
        ]
    },
    {
        id: 'pt-2', tema: 'conect', grupo: G, titulo: 'Troca de conectivo: mantém?', tipo: 'julgar',
        historia: 'Agora a banca troca o conectivo. Confira duas coisas: o valor continua o mesmo? E o verbo ficou no modo que o conectivo novo pede?',
        itens: [
            { texto: 'Embora o prazo fosse curto, a equipe entregou o projeto.', reescrita: 'Apesar de o prazo ser curto, a equipe entregou o projeto.', opcoes: JULGAR, certa: 0, porque: 'As duas expressões são concessivas. "Embora" pede subjuntivo (fosse); "apesar de" pede infinitivo (ser).' },
            { texto: 'Embora o prazo fosse curto, a equipe entregou o projeto.', reescrita: 'Embora o prazo era curto, a equipe entregou o projeto.', opcoes: JULGAR, certa: 2, porque: '"Embora" exige o subjuntivo: "fosse". Com o indicativo ("era"), a frase fica errada.' },
            { texto: 'O sistema é rápido, mas consome muita memória.', reescrita: 'O sistema é rápido; consome, no entanto, muita memória.', opcoes: JULGAR, certa: 0, porque: '"No entanto" também é adversativo e pode ir no meio da oração, entre vírgulas. Mesma oposição.' },
            { texto: 'O servidor caiu porque a fonte falhou.', reescrita: 'O servidor caiu, portanto a fonte falhou.', opcoes: JULGAR, certa: 1, porque: 'Inverteu causa e consequência: agora a queda do servidor seria a razão para concluir que a fonte falhou. A frase é correta, mas diz outra coisa.' },
            { texto: 'Como a rede estava lenta, o upload foi adiado.', reescrita: 'Visto que a rede estava lenta, o upload foi adiado.', opcoes: JULGAR, certa: 0, porque: '"Como" no início da frase é causal, igual a "visto que" e "já que".' },
            { texto: 'Se o cliente aprovar, o projeto começa em março.', reescrita: 'Caso o cliente aprove, o projeto começa em março.', opcoes: JULGAR, certa: 0, porque: '"Se" + futuro do subjuntivo (aprovar) = "caso" + presente do subjuntivo (aprove). Mesma condição.' },
            { texto: 'O analista revisou o código, mas o erro persistiu.', reescrita: 'O analista revisou o código, porque o erro persistiu.', opcoes: JULGAR, certa: 1, porque: '"Mas" opõe (revisou, e mesmo assim o erro ficou). "Porque" dá a causa (revisou por causa do erro). Outra informação.' },
            { texto: 'Ainda que chova, a obra continuará.', reescrita: 'Mesmo que chova, a obra continuará.', opcoes: JULGAR, certa: 0, porque: '"Ainda que" e "mesmo que" são concessivos e pedem o mesmo subjuntivo (chova).' }
        ]
    },
    {
        id: 'pt-3', tema: 'virg', grupo: G, titulo: 'Vírgula que muda o sentido', tipo: 'julgar',
        historia: 'A oração com "que", "cujo" ou "onde" pode restringir (sem vírgula: só uma parte) ou explicar (entre vírgulas: vale para todos). Pôr ou tirar essas vírgulas é a troca mais cobrada.',
        itens: [
            { texto: 'Os servidores que tomaram a vacina foram liberados.', reescrita: 'Os servidores, que tomaram a vacina, foram liberados.', opcoes: JULGAR, certa: 1, porque: 'Antes: só os vacinados foram liberados. Depois: todos tomaram a vacina e todos foram liberados.' },
            { texto: 'Os funcionários, que estavam em greve, voltaram ao trabalho.', reescrita: 'Os funcionários que estavam em greve voltaram ao trabalho.', opcoes: JULGAR, certa: 1, porque: 'Antes: todos estavam em greve. Depois: só uma parte estava, e só essa parte voltou.' },
            { texto: 'Os relatórios que chegaram atrasados não serão analisados.', reescrita: 'Não serão analisados os relatórios que chegaram atrasados.', opcoes: JULGAR, certa: 0, porque: 'Só mudou a ordem. A oração continua sem vírgula, restringindo do mesmo jeito.' },
            { texto: 'A diretora, cuja equipe bateu a meta, foi promovida.', reescrita: 'A diretora cuja equipe bateu a meta foi promovida.', opcoes: JULGAR, certa: 1, porque: 'Sem vírgulas, a oração passa a separar esta diretora de outras: "a diretora (das várias) cuja equipe bateu a meta". Antes era só uma explicação.' },
            { texto: 'Ele mora em Brasília, onde fica a sede do banco.', reescrita: 'Ele mora em Brasília, cidade em que fica a sede do banco.', opcoes: JULGAR, certa: 0, porque: '"Onde" retoma lugar e equivale a "em que". "Cidade em que" diz o mesmo, sem erro.' },
            { texto: 'O Brasil, que tem dimensões continentais, enfrenta desafios logísticos.', reescrita: 'O Brasil que tem dimensões continentais enfrenta desafios logísticos.', opcoes: JULGAR, certa: 1, porque: 'Sem vírgulas, a oração restringe, como se existisse outro Brasil sem dimensões continentais. Com nome único, a oração tem de ser explicativa.' }
        ]
    },
    {
        id: 'pt-4', tema: 'virg', grupo: G, titulo: 'Vírgula: proibida ou permitida?', tipo: 'julgar',
        historia: 'Duas regras resolvem quase tudo: nunca separe o sujeito do verbo nem o verbo do seu complemento; o adjunto adverbial pode mudar de lugar, com vírgula.',
        itens: [
            { texto: 'Os técnicos do setor de TI instalaram o novo servidor.', reescrita: 'Os técnicos do setor de TI, instalaram o novo servidor.', opcoes: JULGAR, certa: 2, porque: 'Vírgula entre o sujeito ("Os técnicos do setor de TI") e o verbo ("instalaram"): erro.' },
            { texto: 'A equipe entregou o relatório na sexta-feira.', reescrita: 'Na sexta-feira, a equipe entregou o relatório.', opcoes: JULGAR, certa: 0, porque: 'O adjunto adverbial de tempo foi para o início. A vírgula é facultativa quando ele é curto; com ela, a frase continua certa.' },
            { texto: 'No ano passado a empresa contratou cem analistas.', reescrita: 'A empresa contratou, no ano passado, cem analistas.', opcoes: JULGAR, certa: 0, porque: 'Adjunto adverbial intercalado entre o verbo e o objeto: precisa das duas vírgulas, e elas estão lá.' },
            { texto: 'O gerente pediu que os dados fossem revisados.', reescrita: 'O gerente pediu, que os dados fossem revisados.', opcoes: JULGAR, certa: 2, porque: '"Que os dados fossem revisados" é o objeto de "pediu". Vírgula entre o verbo e o complemento: erro.' },
            { texto: 'Senhores candidatos, a prova começa às 9 h.', reescrita: 'Senhores candidatos a prova começa às 9 h.', opcoes: JULGAR, certa: 2, porque: 'Vocativo ("Senhores candidatos") é sempre isolado por vírgula. Sem ela, a frase fica errada e confusa.' },
            { texto: 'O sistema, sem dúvida, precisa de manutenção.', reescrita: 'Sem dúvida, o sistema precisa de manutenção.', opcoes: JULGAR, certa: 0, porque: 'A expressão foi para o início e continua isolada. Mesmo sentido, mesma correção.' },
            { texto: 'Os dados foram coletados em 2025; a análise, porém, só começou em 2026.', reescrita: 'Os dados foram coletados em 2025, porém a análise só começou em 2026.', opcoes: JULGAR, certa: 0, porque: '"Porém" pode ficar no início da oração (depois da vírgula) ou no meio (entre vírgulas). A oposição é a mesma.' }
        ]
    },
    {
        id: 'pt-5', tema: 'voz', grupo: G, titulo: 'Voz passiva e o "se"', tipo: 'julgar',
        historia: 'Passar da voz ativa para a passiva é reescrita certa, desde que o tempo verbal e quem fez a ação não mudem. E o "se" decide a concordância: apassivador concorda, indeterminador fica no singular.',
        itens: [
            { texto: 'A comissão aprovou o edital.', reescrita: 'O edital foi aprovado pela comissão.', opcoes: JULGAR, certa: 0, porque: 'Ativa → passiva analítica, no mesmo tempo (pretérito perfeito: aprovou / foi aprovado) e com o agente (pela comissão).' },
            { texto: 'A comissão aprovou o edital.', reescrita: 'O edital tinha sido aprovado pela comissão.', opcoes: JULGAR, certa: 1, porque: '"Tinha sido aprovado" é o mais-que-perfeito: algo anterior a outro fato passado. O tempo mudou, e com ele o sentido.' },
            { texto: 'Vendem-se computadores usados.', reescrita: 'Vende-se computadores usados.', opcoes: JULGAR, certa: 2, porque: '"Se" apassivador: "computadores usados são vendidos". O sujeito é plural, então o verbo vai para o plural: "vendem-se".' },
            { texto: 'Precisa-se de técnicos em redes.', reescrita: 'Precisam-se de técnicos em redes.', opcoes: JULGAR, certa: 2, porque: '"Precisar de" tem complemento com preposição: o "se" indetermina o sujeito e o verbo fica no singular.' },
            { texto: 'Analisaram-se os contratos.', reescrita: 'Os contratos foram analisados.', opcoes: JULGAR, certa: 0, porque: 'Passiva sintética → passiva analítica, no mesmo tempo. Mesmo sentido.' },
            { texto: 'Os técnicos consertaram o roteador.', reescrita: 'Consertou-se o roteador.', opcoes: JULGAR, certa: 1, porque: 'A frase está correta, mas perdeu quem consertou (os técnicos). Informação que some também é mudança para a banca.' },
            { texto: 'Trata-se de questões complexas.', reescrita: 'Tratam-se de questões complexas.', opcoes: JULGAR, certa: 2, porque: '"Tratar-se de" tem complemento com preposição: o verbo fica sempre no singular.' }
        ]
    },
    {
        id: 'pt-6', tema: 'crase', grupo: G, titulo: 'Crase na reescrita', tipo: 'julgar',
        historia: 'Crase é a preposição "a" somada ao artigo "a". Se não há preposição, ou se a palavra não aceita artigo, não há crase. O teste mais rápido: troque por uma palavra masculina.',
        itens: [
            { texto: 'O relatório foi enviado para a diretoria.', reescrita: 'O relatório foi enviado à diretoria.', opcoes: JULGAR, certa: 0, porque: 'Enviar a + a diretoria = à. Teste: "enviado ao diretor". Mesmo sentido de "para a".' },
            { texto: 'Ele começou a trabalhar cedo.', reescrita: 'Ele começou à trabalhar cedo.', opcoes: JULGAR, certa: 2, porque: 'Verbo não aceita artigo, então não há crase antes de verbo.' },
            { texto: 'A reunião será de 14 h a 16 h.', reescrita: 'A reunião será das 14 h às 16 h.', opcoes: JULGAR, certa: 0, porque: 'As duas formas estão certas: sem artigo dos dois lados (de... a) ou com artigo dos dois lados (das... às).' },
            { texto: 'Entregou o documento a ela.', reescrita: 'Entregou o documento à ela.', opcoes: JULGAR, certa: 2, porque: 'Pronome pessoal não aceita artigo: não há crase antes de "ela".' },
            { texto: 'Os servidores foram a Brasília.', reescrita: 'Os servidores foram à Brasília.', opcoes: JULGAR, certa: 2, porque: 'Brasília não aceita artigo. Teste: "volto de Brasília" (e não "da Brasília"). Sem artigo, sem crase.' },
            { texto: 'O pagamento será feito à vista.', reescrita: 'O pagamento será feito a vista.', opcoes: JULGAR, certa: 2, porque: '"À vista" é locução adverbial feminina: pela norma, leva o acento grave.' },
            { texto: 'O plantão começa às 8 horas.', reescrita: 'O plantão começa as 8 horas.', opcoes: JULGAR, certa: 2, porque: 'Hora exata leva crase: "começa às 8 horas" (a + as). Sem o acento, a frase fica errada.' }
        ]
    }
];
