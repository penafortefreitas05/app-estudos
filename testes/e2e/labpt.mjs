// v295: Laboratório de Português (conteúdo). Rodar da pasta do app: node testes/e2e/labpt.mjs
import { MISSOES_PT, RESUMOS, JULGAR } from '../../js/lab/pt-missoes.js';
import { ITENS, MATERIA_DA_AREA } from '../../js/lab/itens-prova.js';
let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome); } };
const ids = MISSOES_PT.map((m) => m.id);
t('7 missões, ids únicos', ids.length === 7 && new Set(ids).size === 7);
t('ids pt-0..pt-6', ids.join() === 'pt-0,pt-1,pt-2,pt-3,pt-4,pt-5,pt-6');
let itens = 0; const porResposta = [0, 0, 0];
MISSOES_PT.forEach((m) => {
    t(`${m.id}: tema com resumo`, Boolean(RESUMOS[m.tema]));
    t(`${m.id}: história`, m.historia && m.historia.length > 40);
    t(`${m.id}: 2 itens de prova (1 certo, 1 errado)`, ITENS[m.id] && ITENS[m.id].length === 2 && ITENS[m.id].filter((x) => x.c).length === 1);
    m.itens.forEach((it, i) => {
        itens++;
        t(`${m.id}#${i}: certa dentro das opções`, Number.isInteger(it.certa) && it.certa >= 0 && it.certa < it.opcoes.length);
        t(`${m.id}#${i}: porquê`, it.porque && it.porque.length > 20);
        if (it.reescrita) { t(`${m.id}#${i}: reescrita diferente`, it.reescrita !== it.texto); t(`${m.id}#${i}: opções de julgar`, it.opcoes === JULGAR); porResposta[it.certa]++; }
    });
});
t('pelo menos 40 itens', itens >= 40);
t('as três respostas aparecem bastante (não dá para chutar sempre a mesma)', porResposta.every((n) => n >= 8));
t('matéria da área pt', MATERIA_DA_AREA.pt === 'Português');
console.log(`labpt.mjs: ${ok} ok, ${falhas} falha(s) · ${itens} itens · julgar: ${porResposta.join('/')}`);
if (falhas) process.exit(1);
