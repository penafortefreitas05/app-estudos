// Checagens de js/semana-metas.js (v288: metas da semana) (node testes/e2e/metas.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const M = await import(new URL('../../js/semana-metas.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));

t('segunda da terça', M.segundaDa('2026-12-15'), '2026-12-14');
t('segunda do domingo', M.segundaDa('2026-12-20'), '2026-12-14');
t('segunda da segunda', M.segundaDa('2026-12-21'), '2026-12-21');

const plano = [['2026-12-14', 'novo'], ['2026-12-15', 'erros'], ['2026-12-16', 'novo'], ['2026-12-17', 'reteste'], ['2026-12-18', 'novo'], ['2026-12-19', 'simulado'], ['2026-12-20', 'leve']].map(([dia, tipo]) => ({ dia, tipo }));
const A = (materia, assunto, nCartoes = 5, nQuestoes = 10) => ({ materia, assunto, nCartoes, nQuestoes });
const assuntos = [A('Redes', 'Fundamentos'), A('Redes', 'Roteamento'), A('Redes', 'Protocolos'), A('Português', 'Crase'), A('Português', 'Interpretação'),
    A('RLM', 'Proposições'), A('BD', 'SGBD'), A('Vazia', 'Sem nada', 0, 0)];
const ordem = { Redes: ['Fundamentos', 'Roteamento', 'Protocolos'], 'Português': ['Interpretação', 'Crase'] };
const estudados = new Set(['Redes|Fundamentos', 'Português|Interpretação']);
const base = {
    hoje: '2026-12-15', plano, assuntos, ordem, pesos: { Redes: 10, 'Português': 15, RLM: 8, BD: 12 },
    atrasadas: [{ materia: 'RLM', razao: 0 }, { materia: 'Português', razao: 0.2 }],
    estudado: (m, a) => estudados.has(`${m}|${a}`),
    regra3: [{ materia: 'Redes', assunto: 'Fundamentos', estado: 'repete' }, { materia: 'BD', assunto: 'SGBD', estado: 'avanca' }, { materia: 'Português', assunto: 'Interpretação', estado: 'teoria' }],
    quedas: [{ materia: 'SO', queda: 40 }],
    errosAbertos: (m, a) => ({ 'Redes|Fundamentos': 4, 'SO|': 6, 'Português|Interpretação': 2, 'RLM|': 0 })[`${m}|${a || ''}`] || 0,
    respostasPorDia: [20, 0, 30, 0, 10, 0, 0, 40, 0, 0, 20, 0, 0, 20],   // 140 em 14 dias = 10/dia
    ultimoSimulado: 58,
};
const p = M.proporSemana(base);
t('semana e período', [p.semana, p.inicio, p.fim, p.confirmada], ['2026-12-14', '2026-12-15', '2026-12-20', false]);
t('2 dias de assunto novo (qua e sex)', p.novos.map(x => x.dia), ['2026-12-16', '2026-12-18']);
t('atrasadas primeiro, 1 por matéria, ordem didática', p.novos.map(x => `${x.materia}|${x.assunto}`), ['RLM|Proposições', 'Português|Crase']);
t('reforçar: queda, depois Regra 3 por atrasada', p.reforcar.map(x => [x.materia, x.assunto, x.motivo, x.erros]), [['SO', null, 'queda', 6], ['Português', 'Interpretação', 'teoria', 2], ['Redes', 'Fundamentos', 'repete', 4]]);
t('avança não entra no reforço', p.reforcar.some(x => x.materia === 'BD'), false);
t('questões: média 10/dia × 6 dias', p.questoes, { meta: 60, novas: 20 });
t('meta nunca abaixo das novas + 10', M.proporSemana({ ...base, respostasPorDia: [] }).questoes.meta, 30);
const cad = M.proporSemana({ ...base, quedas: [], regra3: [], errosPorAssunto: [{ materia: 'BD', assunto: 'SGBD', n: 2 }, { materia: 'Redes', assunto: 'Protocolos', n: 5 }] });
t('Caderno entra no reforço com 3+ erros', cad.reforcar.map(x => [x.materia, x.motivo]), [['Redes', 'caderno'], ['RLM', 'atrasada'], ['Português', 'atrasada']]);
t('simulado alvo = último + 5', p.simulado, { dia: '2026-12-19', alvo: 63 });

// sábado: só o simulado e o domingo
const sab = M.proporSemana({ ...base, hoje: '2026-12-19', respostasPorDia: [] });
t('sábado sem assunto novo', sab.novos.length, 0);
t('mínimo de questões', sab.questoes.meta, 20);
t('sem simulado anterior: 60', M.proporSemana({ ...base, ultimoSimulado: null }).simulado.alvo, 60);
t('alvo no teto 85', M.proporSemana({ ...base, ultimoSimulado: 95 }).simulado.alvo, 85);

// todas as matérias estudadas menos Redes: repete matéria
const so = M.proporSemana({ ...base, atrasadas: [], assuntos: [A('Redes', 'Fundamentos'), A('Redes', 'Roteamento'), A('Redes', 'Protocolos')] });
t('repete matéria quando só ela tem', so.novos.map(x => x.assunto), ['Roteamento', 'Protocolos']);

// o que vai saber
const saber = M.oQueVaiSaber({ minuto: 'Crase é a fusão da preposição a com o artigo a. Ex.: vou à praia. Mais texto.', naoConfundir: [{ conceito: 'Crase' }, { conceito: 'Acento agudo' }] }, []);
t('saber com conteúdo', saber, ['Explicar: Crase é a fusão da preposição a com o artigo a.', 'Não confundir Crase com Acento agudo.', 'Acertar 75% das questões novas do assunto.']);
t('saber só com cartões', M.oQueVaiSaber(null, [{ conceito: 'P' }, { conceito: 'Q' }, { conceito: 'R' }, { conceito: 'S' }])[0], 'Explicar P, Q, R e mais 1 conceito.');

// trocar / tirar / guardar
let s = M.trocarNovo(p, 1, 'BD', 'SGBD');
t('trocou o de sexta', s.novos[1], { materia: 'BD', assunto: 'SGBD', dia: '2026-12-18' });
s = M.tirarReforco(s, 0);
t('tirou a queda', s.reforcar.map(x => x.materia), ['Português', 'Redes']);
M.guardarSemana({ ...s, confirmada: true }, 1000);
t('guardou e lê pela data', M.semanaDe('2026-12-17').confirmada, true);
t('outra semana: nada', M.semanaDe('2026-12-22'), null);
t('novo do dia', M.novoDoDia(M.semanaDe('2026-12-16'), '2026-12-16').materia, 'RLM');

// andamento
const sem = M.semanaDe('2026-12-15');
const dias = {
    '2026-12-14': { n: 99, iN: 99 },   // antes do início: não conta
    '2026-12-15': { n: 25, iN: 8, m: { 'Português': [10, 7] }, ia: { 'Português|Interpretação': [5, 4] } },
    '2026-12-16': { n: 20, iN: 6, ia: { 'Redes|Fundamentos': [4, 2] } },
};
const quando = (m, a) => (m === 'RLM' ? { ms: Date.parse('2026-12-16T10:00:00') } : m === 'BD' ? { dia: '2026-12-10' } : {});
let an = M.andamento(sem, { hoje: '2026-12-16', quandoEstudou: quando, errosAbertos: (m, a) => ({ 'Português|Interpretação': 0, 'Redes|Fundamentos': 3 })[`${m}|${a}`] || 0, estadoR3: () => 'repete', dias, simulados: [] });
t('RLM estudado na semana; BD (antes) não', an.novos.map(x => x.feito), [true, false]);
t('Português: erros fechados + sessão 80% = feito', [an.reforcar[0].fechados, an.reforcar[0].sessao, an.reforcar[0].feito], [2, 80, true]);
t('Redes: 1 de 4 fechados, sessão 50% = não', [an.reforcar[1].fechados, an.reforcar[1].sessao, an.reforcar[1].feito], [1, 50, false]);
t('questões desde o início', [an.questoes.feitas, an.questoes.novas], [45, 14]);
t('total de metas', [an.cumpridas, an.total], [2, 6]);
an = M.andamento(sem, { hoje: '2026-12-19', quandoEstudou: quando, errosAbertos: () => 0, estadoR3: () => 'avanca', dias, simulados: [{ em: '2026-12-19T15:00:00', total: 60, acertos: 39 }] });
t('simulado 65% ≥ 63', [an.simulado.pct, an.simulado.ok], [65, true]);
t('BD de sexta ficou para trás', an.novos[1].atrasado, true);
t('Regra 3 já avançou e sem erros = feito', an.reforcar[1].feito, true);

// ----- v289: como vai ser a semana -----
const pc = M.proporSemana({ ...base, horasPerfil: 2, labVoltando: {} });
t('padrão: casa e equilibrado, sem metas extras', [pc.contexto.onde, pc.contexto.foco, pc.extras.length, pc.horasDia], ['casa', 'equilibrado', 0, 2]);
t('área sugerida pela matéria atrasada (Português tem Lab desde a v295)', pc.base.area, 'pt');
t('área: item voltando vence', M.proporSemana({ ...base, labVoltando: { es: 2 } }).base.area, 'es');
t('área: matéria atrasada com lab', M.areaLabSugerida({}, [{ materia: 'RLM' }, { materia: 'Redes & Segurança da Informação' }]), 'redes');
let cx = M.aplicarContexto(pc, { onde: 'navio', foco: 'equilibrado' });
t('navio: 1 h e metade das questões', [cx.horasDia, cx.questoes.meta], [1, 30]);
cx = M.aplicarContexto(pc, { onde: 'casa', foco: 'lab', area: 'so' });
t('Laboratório: meta de missões da área', cx.extras, [{ tipo: 'lab', area: 'so', meta: 3 }]);
cx = M.aplicarContexto(pc, { onde: 'celular', foco: 'lab' });
t('celular não combina com Laboratório', [cx.contexto.foco, cx.extras.map(x => x.tipo)], ['equilibrado', ['bolso']]);
t('celular: missões de bolso, uma por dia', cx.extras[0].meta, 6);
cx = M.aplicarContexto(pc, { onde: 'casa', foco: 'cartoes' });
t('cartões: 15 por dia', cx.extras, [{ tipo: 'cartoes', meta: 90 }]);
cx = M.aplicarContexto(pc, { onde: 'casa', foco: 'questoes' });
t('questões: +30% e +10 novas', [cx.questoes.meta, cx.questoes.novas], [80, 30]);
const trocada = M.aplicarContexto(M.trocarNovo(pc, 0, 'BD', 'SGBD'), { onde: 'navio', foco: 'cartoes' });
t('contexto mantém as trocas', trocada.novos[0].assunto, 'SGBD');
t('ajuste do dia só com a semana confirmada', M.ajusteDoDia(trocada), null);
t('ajuste do dia', M.ajusteDoDia({ ...trocada, confirmada: true }), { celular: false, horas: 1, foco: 'cartoes', area: 'pt', onde: 'navio' });
const sx = { ...M.aplicarContexto(pc, { onde: 'celular', foco: 'cartoes' }), confirmada: true };
const anx = M.andamento(sx, { hoje: '2026-12-17', dias: {}, missoes: () => ({ lab: 1, bolso: 4, porArea: { bd: 1, bolso: 3, jogo: 1 } }), cartoes: () => 95 });
t('andamento das metas da prioridade', anx.extras.map(x => [x.tipo, x.feitas, x.feito]), [['cartoes', 95, true], ['bolso', 4, false]]);
t('extras contam no total', anx.total, 2 + 3 + 1 + 1 + 2);

// ----- v290: assuntos dentro da matéria no reforço -----
const f1 = M.focoDaMateria('ES', { fracos: [{ assunto: 'Scrum', a: 1, t: 4 }], regra3: [{ materia: 'ES', assunto: 'Testes', estado: 'repete' }, { materia: 'ES', assunto: 'Scrum', estado: 'teoria' }, { materia: 'BD', assunto: 'SQL', estado: 'repete' }], errosPorAssunto: [{ materia: 'ES', assunto: 'UML', n: 2 }, { materia: 'ES', assunto: 'Kanban', n: 1 }] });
t('foco: simulado, Regra 3, Caderno (3 no máximo, sem repetir)', f1, [{ assunto: 'Scrum', porque: 'acertou 1 de 4 no simulado' }, { assunto: 'Testes', porque: 'Regra 3: repetir com questões novas' }, { assunto: 'UML', porque: '2 erros abertos no Caderno' }]);
const f2 = M.focoDaMateria('Redes', { assuntos, ordem, estudado: (m, a) => a === 'Fundamentos', usados: new Set(['Redes|Roteamento']) });
t('foco sem sinais: próximo não estudado (fora os novos da semana)', f2, [{ assunto: 'Protocolos', porque: 'próximo assunto que você ainda não estudou', estudar: true }]);
const pq = M.proporSemana({ ...base, quedas: [{ materia: 'Redes', queda: 30, assuntos: [{ assunto: 'Roteamento', a: 0, t: 3 }] }] });
t('reforço da queda traz o foco', pq.reforcar[0].foco, [{ assunto: 'Roteamento', porque: 'acertou 0 de 3 no simulado' }, { assunto: 'Fundamentos', porque: 'Regra 3: repetir com questões novas' }]);
t('item com assunto não ganha foco', pq.reforcar.filter(x => x.assunto).every(x => !x.foco), true);
t('o campo fracos não fica guardado', 'fracos' in pq.reforcar[0], false);

console.log(`metas: ${ok} ok, ${falha} falha(s)`);
if (falha) process.exit(1);
