// v294: questões de prova real (js/questoes-prova.js). Rodar da pasta do app: node testes/e2e/questoesprova.mjs
import { separarBanco, ehReservada, primeiraResposta, termometro, provasDoBanco, sessaoDeProva, assuntosParaLiberar, nomeDaProva } from '../../js/questoes-prova.js';
let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome); } };
const P = (id, materia, assunto, extra = {}) => ({ id, origem: 'prova', materia, assunto, banca: 'CEBRASPE', ano: 2024, orgao: 'Bacen', cargo: 'Analista - TI', tipo: 'certo_errado', ...extra });
const A = (id, materia, assunto) => ({ id, origem: 'autoral', materia, assunto, banca: 'FocoPro' });
const banco = [
    P('p1', 'Redes', 'OSI'), P('p2', 'Redes', 'OSI'), P('p3', 'BD', 'SQL'), P('p4', 'BD', 'Normalização'),
    P('t1', 'Redes', 'OSI', { ano: 2026, orgao: 'Tribunal de Contas da União (TCU)' }), P('t2', 'Português', 'Crase', { ano: 2026, orgao: 'Tribunal de Contas da União (TCU)' }),
    P('f1', 'BD', 'SQL', { banca: 'FGV', ano: 2022, orgao: 'CGU', tipo: 'multipla_escolha' }),
    A('a1', 'Redes', 'OSI'), A('a2', 'BD', 'SQL'), A('a3', 'BD', 'SQL')
];
const reg = (rec, tent = rec.length, extra = {}) => ({ tentativas: tent, recentes: rec, ...extra });
const hist = { p1: reg([1]), p3: reg([0, 1]), f1: reg([1, 1, 1, 1, 1, 1], 7), a1: reg([1]), a2: reg([0]), a3: reg([1, 0], 2, { primeira: 1 }) };
const estudado = (m, a) => !(m === 'Português' || a === 'Normalização');

// separar
const { treino, provas } = separarBanco(banco, hist);
t('provas = 7', provas.length === 7);
t('treino sem reservadas', treino.map((q) => q.id).join() === 'p1,p3,f1,a1,a2,a3');
t('reservada nunca respondida', ehReservada(banco[1], hist) && !ehReservada(banco[0], hist));
t('autoral nunca é reservada', !ehReservada(banco[8], {}));

// primeira resposta
t('primeira do campo', primeiraResposta({ tentativas: 3, primeira: 0, recentes: [1, 1, 1] }).ok === false);
t('primeira dos recentes', primeiraResposta(reg([0, 1])).ok === false);
t('mais de 5 sem campo = null', primeiraResposta(hist.f1) === null);
t('nunca respondida = null', primeiraResposta(undefined) === null);

// termômetro
const tm = termometro(banco, hist);
t('prova: 2 com primeira (p1 ok, p3 erro)', tm.prova.n === 2 && tm.prova.x === 1 && tm.prova.pct === 50);
t('líquida C/E: 1 − 1 = 0 em 2', tm.prova.liquida === 0 && tm.prova.ce === 2);
t('app: a1 ok, a2 erro, a3 ok (campo)', tm.app.n === 3 && tm.app.x === 2);
t('pouca base', tm.prova.base === false && tm.prova.naMeta === null);

// provas do banco
const pv = provasDoBanco(provas, hist, estudado);
t('3 provas, mais nova primeiro', pv.map((p) => p.nome).join() === 'TCU 2026,Bacen 2024,CGU 2022');
const bc = pv[1];
t('Bacen: 4, 2 feitas, 1 liberada, 1 guardada', bc.total === 4 && bc.feitas === 2 && bc.liberadas === 1 && bc.guardadas === 1 && bc.ids.join() === 'p2');
t('Bacen 50% na 1ª', bc.pct === 50);
t('TCU: 1 liberada (Redes) e 1 guardada (Português)', pv[0].liberadas === 1 && pv[0].guardadas === 1);
t('CGU: feita sem primeira conhecida → pct null', pv[2].feitas === 1 && pv[2].pct === null);

// sessão
const s = sessaoDeProva(provas, hist, estudado, { n: 10, dia: '2026-12-17' });
t('sessão só liberadas', s.slice().sort().join() === 'p2,t1');
t('sessão respeita n', sessaoDeProva(provas, hist, estudado, { n: 1, dia: 'x' }).length === 1);
t('mesmo dia, mesma ordem', sessaoDeProva(provas, hist, estudado, { dia: 'd' }).join() === sessaoDeProva(provas, hist, estudado, { dia: 'd' }).join());
t('por prova na ordem da prova', sessaoDeProva(provas, {}, () => true, { chave: 'CEBRASPE|2024|Bacen|Analista - TI', n: 0 }).join() === 'p1,p2,p3,p4');
// matérias intercaladas: 4 de Redes e 4 de BD alternam
const mix = [...'1234'].flatMap((i) => [P('r' + i, 'Redes', 'OSI'), P('b' + i, 'BD', 'SQL')]);
const sm = sessaoDeProva(mix, {}, () => true, { n: 8, dia: 'z' });
t('intercala matérias', sm.every((id, i) => i === 0 || id[0] !== sm[i - 1][0]));

// para liberar
const lib = assuntosParaLiberar(provas, hist, estudado);
t('para liberar: Normalização e Crase', lib.assuntos === 2 && lib.questoes === 2);

// nomes
t('nome Bacen', nomeDaProva('Banco Central do Brasil (BACEN)', 2013) === 'Bacen 2013');
t('nome TRT', nomeDaProva('Tribunal Regional do Trabalho da 10ª Região (TRT 10)', 2025) === 'TRT 10 2025');
t('nome CGU', nomeDaProva('CGU', 2022) === 'CGU 2022');

console.log(`questoesprova.mjs: ${ok} ok, ${falhas} falha(s)`);
if (falhas) process.exit(1);
