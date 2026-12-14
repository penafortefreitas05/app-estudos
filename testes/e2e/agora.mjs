// Checagens de js/agora.js (node testes/e2e/agora.mjs, na pasta do app)
const A = await import(new URL('../../js/agora.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const base = { hoje: '2026-12-14', diaSemana: 1, celular: false, horas: 2, tipoDia: 'novo', proximoPasso: { id: 'rever', titulo: 'Rever a teoria: Crase', acao: 'rever', botao: 'Abrir no Aprender' }, passosFeitos: 1, passosTotal: 5,
    fila: 12, cartoes: 8, misturadas: { total: 10, feitas: 0 }, teoria: [], repetir: [{ materia: 'BD', assunto: 'SQL' }], atrasadas: [{ materia: 'Português' }, { materia: 'Banco de Dados & Dados' }],
    labVoltando: {}, labPorMateria: { 'Banco de Dados & Dados': 'bd', 'Engenharia de Software & Agilidade': 'es' }, provaDoMesFeita: true };
const ids = (a) => [a.principal && a.principal.id, ...a.extras.map((x) => x.id)];
let a = A.montarAgora(base);
t('ordem do Protocolo: fila, assunto do dia, misturadas, cartões', ids(a), ['fila', 'passo-rever', 'misturadas', 'cartoes']);
t('fila: 2,5 min por questão', a.principal.minutos, 30);
t('cabe em 2 h', a.minutos <= 120, true);
a = A.montarAgora({ ...base, fila: 0 });
t('sem fila: o passo é o principal, com o botão do passo', [a.principal.id, a.principal.acao.bd, a.principal.botao], ['passo-rever', 'rever', 'Abrir no Aprender']);
a = A.montarAgora({ ...base, fila: 0, teoria: [{ materia: 'SO', assunto: 'Linux' }] });
t('Regra 3 "teoria" antes do assunto novo', ids(a).slice(0, 2), ['teoria', 'passo-rever']);
a = A.montarAgora({ ...base, fila: 0, tipoDia: 'erros', teoria: [{ materia: 'SO', assunto: 'Linux' }] });
t('em dia de erros, o passo vem antes da teoria', ids(a).slice(0, 2), ['passo-rever', 'misturadas']);
a = A.montarAgora({ ...base, horas: 0.5, fila: 0 });
t('dia curto (30 min): principal e um extra', [ids(a).length, a.minutos], [2, 50]);
a = A.montarAgora({ ...base, fila: 0, proximoPasso: null, misturadas: { total: 10, feitas: 10 }, cartoes: 0, repetir: [], atrasadas: [{ materia: 'Banco de Dados & Dados' }] });
t('computador + BD atrasada: Laboratório de BD', [a.principal.id, a.principal.titulo, a.principal.acao.area], ['lab', 'Laboratório de Banco de Dados', 'bd']);
a = A.montarAgora({ ...base, fila: 0, proximoPasso: null, misturadas: { total: 10, feitas: 10 }, cartoes: 0, repetir: [], celular: true, atrasadas: [{ materia: 'Banco de Dados & Dados' }] });
t('celular: sem Laboratório, com o jogo como extra leve', ids(a), ['jogo']);
a = A.montarAgora({ ...base, fila: 0, cartoes: 0, misturadas: { total: 10, feitas: 10 }, labVoltando: { es: 2 } });
t('itens de prova do Laboratório voltando: ES', a.extras.concat(a.principal).find((x) => x.id === 'lab')?.acao.area || ids(a).join(), 'es');
a = A.montarAgora({ ...base, diaSemana: 6, provaDoMesFeita: false });
t('fim de semana sem prova do mês: aparece como extra, nunca principal', [a.principal.id !== 'prova', ids(a).includes('prova')], [true, true]);
a = A.montarAgora({ ...base, fila: 0, proximoPasso: null, misturadas: { total: 10, feitas: 10 }, cartoes: 0, repetir: [], atrasadas: [] });
t('tudo feito', [a.tudoFeito, a.principal], [true, null]);
a = A.montarAgora({ ...base, misturadas: { total: 10, feitas: 4 } });
t('misturadas pela metade', a.extras.find((x) => x.id === 'misturadas').titulo, 'Misturadas do dia: faltam 6');
console.log(`agora.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
