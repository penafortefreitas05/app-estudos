// Checagens de js/regra-simulado.js (v285: matéria que caiu 10+ pontos no simulado) (node testes/e2e/regrasimulado.mjs, na pasta do app)
const R = await import(new URL('../../js/regra-simulado.js', import.meta.url));
const A = await import(new URL('../../js/agora.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const em = (dia, h = 12) => new Date(`${dia}T${String(h).padStart(2, '0')}:00:00`).toISOString();
const pm = (t, a, s) => ({ t, a, s: s || {} });
// os simulados reais dele (05/12 e 12/12)
const s1205 = { em: em('2026-12-05', 10), porMateria: { 'Sistemas Operacionais & Hardware': pm(20, 18), 'Engenharia de Software & Agilidade': pm(20, 17), 'Banco de Dados & Dados': pm(10, 9), 'Redes & Segurança da Informação': pm(10, 9), 'Raciocínio Lógico & Matemática': pm(7, 7) } };
const s1212 = { em: em('2026-12-12', 20), porMateria: {
    'Banco de Dados & Dados': pm(8, 5), 'Sistemas Operacionais & Hardware': pm(8, 4), 'Desenvolvimento & POO': pm(8, 6),
    'Engenharia de Software & Agilidade': pm(8, 3, { 'Scrum': { t: 3, a: 0 }, 'Testes': { t: 3, a: 1 }, 'UML': { t: 2, a: 2 } }),
    'Redes & Segurança da Informação': pm(8, 3) } };
const s1123 = { em: em('2026-11-23', 16), porMateria: { 'Sistemas Operacionais & Hardware': pm(30, 29) } };

const q = R.quedasDoUltimo([s1123, s1212, s1205]);
t('4 quedas, maior primeiro', q.map((x) => [x.materia.slice(0, 5), x.antes, x.depois, x.queda]), [['Redes', 90, 38, 52], ['Engen', 85, 38, 47], ['Siste', 90, 50, 40], ['Banco', 90, 63, 27]]);
t('dia, anterior e prazo', [q[0].dia, q[0].diaAntes, q[0].ate], ['2026-12-12', '2026-12-05', '2026-12-19']);
t('Dev sem simulado anterior: fora', q.some((x) => x.materia.startsWith('Desen')), false);
t('assuntos fracos (100% fora)', q[1].assuntos.map((x) => [x.assunto, x.pct]), [['Scrum', 0], ['Testes', 33]]);
t('menos de 8 questões não conta', R.quedasDoUltimo([{ em: em('2026-12-12'), porMateria: { X: pm(7, 0) } }, { em: em('2026-12-05'), porMateria: { X: pm(10, 10) } }]), []);
t('queda de 9 pontos não conta (91% → 82%)', R.quedasDoUltimo([{ em: em('2026-12-12'), porMateria: { X: pm(11, 9) } }, { em: em('2026-12-05'), porMateria: { X: pm(11, 10) } }]).length, 0);
t('queda de exatamente 10 pontos', R.quedasDoUltimo([{ em: em('2026-12-12'), porMateria: { X: pm(10, 7) } }, { em: em('2026-12-05'), porMateria: { X: pm(10, 8) } }]).map((x) => x.queda), [10]);
t('compara com o anterior que tem a matéria (pula o que não tem)', R.quedasDoUltimo([{ em: em('2026-12-12'), porMateria: { X: pm(10, 5) } }, { em: em('2026-12-08'), porMateria: { Y: pm(10, 5) } }, { em: em('2026-12-01'), porMateria: { X: pm(10, 9) } }]).map((x) => x.diaAntes), ['2026-12-01']);
t('subiu: nada', R.quedasDoUltimo([s1205, { em: em('2026-11-01'), porMateria: { 'Banco de Dados & Dados': pm(10, 5) } }]), []);
t('sem simulados', R.quedasDoUltimo([]), []);

// vale por 7 dias; sai com 15 respostas da matéria a partir do dia seguinte
const dias = { '2026-12-12': { m: { 'Redes & Segurança da Informação': [8, 3] } }, '2026-12-13': { m: { 'Redes & Segurança da Informação': [6, 5] } }, '2026-12-14': { m: { 'Redes & Segurança da Informação': [9, 7], 'Banco de Dados & Dados': [3, 2] } } };
const v14 = R.quedasValendo([s1212, s1205], dias, '2026-12-14');
t('Redes tratada (15 depois do simulado), as outras valem', v14.map((x) => [x.materia.slice(0, 5), x.falta]), [['Engen', 15], ['Siste', 15], ['Banco', 12]]);
t('o dia do simulado não conta como treino', R.treinoDepois(dias, 'Redes & Segurança da Informação', '2026-12-12', '2026-12-14').n, 15);
t('vale até o 7º dia', R.quedasValendo([s1212, s1205], {}, '2026-12-19').length, 4);
t('no 8º dia não vale mais', R.quedasValendo([s1212, s1205], {}, '2026-12-20').length, 0);

// questões do treino: assuntos fracos primeiro, novas antes, acertadas com certeza fora
const qs = [
    { id: 'a1', materia: 'Engenharia de Software & Agilidade', assunto: 'UML', nivel: 1 },
    { id: 'a2', materia: 'Engenharia de Software & Agilidade', assunto: 'Testes', nivel: 2 },
    { id: 'a3', materia: 'Engenharia de Software & Agilidade', assunto: 'Scrum', nivel: 2 },
    { id: 'a4', materia: 'Engenharia de Software & Agilidade', assunto: 'Scrum', nivel: 1 },
    { id: 'a5', materia: 'Engenharia de Software & Agilidade', assunto: 'Scrum', nivel: 1 },
    { id: 'a6', materia: 'Engenharia de Software & Agilidade', assunto: 'Testes', nivel: 1 },
    { id: 'b1', materia: 'Redes & Segurança da Informação', assunto: 'IP', nivel: 1 },
];
const hist = { a4: { tentativas: 1, ultimaResposta: 'errado', ultimaConfianca: 'duvida' }, a5: { tentativas: 2, ultimaResposta: 'certo', ultimaConfianca: 'certeza' }, a6: { tentativas: 1, ultimaResposta: 'certo', ultimaConfianca: 'duvida' } };
t('ordem do treino', R.treinoDaQueda(q[1], qs, hist), ['a3', 'a2', 'a4', 'a6', 'a1']);
t('limite', R.treinoDaQueda(q[1], qs, hist, 2), ['a3', 'a2']);

// no "Agora"
const base = { hoje: '2026-12-14', diaSemana: 1, horas: 2, celular: false, tipoDia: 'erros', proximoPasso: { id: 'erros-bloco', titulo: 'Erros do assunto', acao: 'erros-bloco', minutos: 15 }, passosFeitos: 1, passosTotal: 5, fila: 0, cartoes: 0, misturadas: { total: 10, feitas: 0 } };
const ag = A.montarAgora({ ...base, quedas: v14 });
const op = [ag.principal, ...ag.extras];
t('entra depois do passo do Bloco e antes das misturadas', op.map((o) => o.id), ['passo-erros-bloco', 'simulado-queda', 'misturadas']);
t('texto da queda', [op[1].titulo, op[1].botao, op[1].acao], ['Recuperar Engenharia de Software: caiu 47 pontos no simulado', 'Treinar Engenharia de Software', { tipo: 'queda', materia: 'Engenharia de Software & Agilidade' }]);
t('porquê com os números e o prazo', op[1].porque.includes('Simulado de 12/12: 38% (3 de 8); no de 05/12: 85%') && op[1].porque.includes('faltam 15 respostas, até 19/12') && op[1].porque.includes('Começa por: Scrum, Testes'), true);
t('sem queda: nada muda', A.montarAgora({ ...base, quedas: [] }).extras.some((o) => o.id === 'simulado-queda'), false);

console.log(`regrasimulado.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
