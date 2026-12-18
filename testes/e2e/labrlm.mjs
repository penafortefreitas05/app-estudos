// v296: Laboratório de Raciocínio Lógico (motor da tabela-verdade e conteúdo). node testes/e2e/labrlm.mjs
import { v, nao, e, ou, se, sse, oux, texto, valor, variaveis, linhas, tabela, classe, equivalentes, VF } from '../../js/lab/rlm-logica.js';
import { MISSOES_RLM, RESUMOS } from '../../js/lab/rlm-missoes.js';
import { ITENS, MATERIA_DA_AREA } from '../../js/lab/itens-prova.js';
let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome); } };
const P = v('P'), Q = v('Q'), R = v('R');
const col = (f) => tabela([f]).colunas[0].valores.map(VF).join('');
// motor
t('linhas P,Q: VV VF FV FF', linhas(['P', 'Q']).map((l) => VF(l.P) + VF(l.Q)).join(' ') === 'VV VF FV FF');
t('3 variáveis: 8 linhas, R alterna', linhas(['P', 'Q', 'R']).map((l) => VF(l.R)).join('') === 'VFVFVFVF');
t('∧', col(e(P, Q)) === 'VFFF'); t('∨', col(ou(P, Q)) === 'VVVF'); t('→', col(se(P, Q)) === 'VFVV');
t('↔', col(sse(P, Q)) === 'VFFV'); t('⊻', col(oux(P, Q)) === 'FVVF'); t('¬', col(nao(P)) === 'FV');
t('texto com parênteses', texto(se(e(P, Q), R)) === '(P ∧ Q) → R' && texto(nao(e(P, Q))) === '¬(P ∧ Q)' && texto(se(nao(Q), nao(P))) === '¬Q → ¬P');
t('variáveis em ordem e sem repetir', variaveis(se(e(Q, P), ou(R, nao(P)))).join() === 'P,Q,R');
t('De Morgan', equivalentes(nao(e(P, Q)), ou(nao(P), nao(Q))) && equivalentes(nao(ou(P, Q)), e(nao(P), nao(Q))));
t('negação da condicional', equivalentes(nao(se(P, Q)), e(P, nao(Q))));
t('contrapositiva sim, recíproca não', equivalentes(se(P, Q), se(nao(Q), nao(P))) && !equivalentes(se(P, Q), se(Q, P)));
t('¬(P↔Q) ≡ P⊻Q e ¬P↔¬Q ≡ P↔Q', equivalentes(nao(sse(P, Q)), oux(P, Q)) && equivalentes(sse(nao(P), nao(Q)), sse(P, Q)));
t('exportação', equivalentes(se(e(P, Q), R), se(P, se(Q, R))));
t('classes', classe(ou(P, nao(P))) === 'tautologia' && classe(e(P, nao(P))) === 'contradição' && classe(se(P, Q)) === 'contingência' && classe(se(e(P, Q), P)) === 'tautologia');
t('(P∧Q)→R falsa em 1 linha', tabela([se(e(P, Q), R)]).colunas[0].valores.filter((x) => !x).length === 1);
// conteúdo
const ids = MISSOES_RLM.map((m) => m.id);
t('7 missões rlm-0..rlm-6', ids.join() === 'rlm-0,rlm-1,rlm-2,rlm-3,rlm-4,rlm-5,rlm-6');
let tabelas = 0, escolhas = 0;
MISSOES_RLM.forEach((m) => {
    t(`${m.id}: resumo do tema`, Boolean(RESUMOS[m.tema]));
    t(`${m.id}: 2 itens de prova (1 C, 1 E)`, ITENS[m.id] && ITENS[m.id].length === 2 && ITENS[m.id].filter((x) => x.c).length === 1);
    m.etapas.forEach((et, i) => {
        t(`${m.id}#${i}: porquê`, et.porque && et.porque.length > 20);
        if (et.tipo === 'tabela') { tabelas++; const tb = tabela([...(et.fixas || []), ...et.preencher]); t(`${m.id}#${i}: tabela calcula`, tb.linhas.length >= 2 && tb.colunas.every((c) => c.valores.length === tb.linhas.length)); }
        else { escolhas++; t(`${m.id}#${i}: certa nas opções`, Number.isInteger(et.certa) && et.certa < et.opcoes.length && new Set(et.opcoes).size === et.opcoes.length); }
    });
});
t('15 tabelas e 12 perguntas', tabelas === 15 && escolhas === 12);
// as explicações das tabelas batem com o motor
const m1 = MISSOES_RLM[1].etapas[1]; t('rlm-1: ¬P ∨ Q = V F V V', col(m1.preencher[1]) === 'VFVV');
const m4 = MISSOES_RLM[4].etapas[1]; t('rlm-4: recíproca = V V F V', col(m4.preencher[0]) === 'VVFV');
const m3 = MISSOES_RLM[3].etapas[0]; t('rlm-3: ¬(P∧Q) = F V V V', col(m3.preencher[0]) === 'FVVV');
const m6 = MISSOES_RLM[6].etapas; t('rlm-6: as duas tabelas são iguais', col(m6[0].preencher[1]) === col(m6[1].preencher[1]));
t('matéria da área rlm', MATERIA_DA_AREA.rlm === 'Raciocínio Lógico & Matemática');
console.log(`labrlm.mjs: ${ok} ok, ${falhas} falha(s) · ${tabelas} tabelas, ${escolhas} perguntas`);
if (falhas) process.exit(1);
