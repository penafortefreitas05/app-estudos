// Checagens de js/causas-erro.js (node testes/e2e/causas.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const C = await import(new URL('../../js/causas-erro.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const ms = (d, h = 10) => { const [a, m, x] = d.split('-').map(Number); return new Date(a, m - 1, x, h).getTime(); };

t('causa inválida', C.registrarCausa('q1', 'preguica', ms('2026-12-12')), null);
t('registra', C.registrarCausa('q1', 'esqueci', ms('2026-12-12')).causa, 'esqueci');
C.registrarCausa('q1', 'li_errado', ms('2026-12-12', 15));
t('troca no mesmo dia substitui', C.lerCausas().q1.hist, [{ causa: 'li_errado', dia: '2026-12-12' }]);
C.registrarCausa('q1', 'nao_sabia', ms('2026-12-14'));
t('outro dia entra no histórico', C.lerCausas().q1.hist.length, 2);
t('causaDe', C.causaDe('q1').causa, 'nao_sabia');

// agenda pela causa
const hist = {
    q1: { ultimaResposta: 'errado', ultimaData: ms('2026-12-14'), revisaoEm: '2026-12-15' },       // não sabia: 1 dia
    q2: { ultimaResposta: 'errado', ultimaData: ms('2026-12-12'), revisaoEm: '2026-12-13' },       // esqueci: 3 dias
    q3: { ultimaResposta: 'certo', ultimaData: ms('2026-12-13'), revisaoEm: '2026-12-20' },        // acertou depois: não mexe
    q4: { ultimaResposta: 'errado', ultimaData: ms('2026-12-12'), revisaoEm: null, travada: true }, // travada: não mexe na agenda
    q5: { ultimaResposta: 'errado', ultimaData: ms('2026-12-15'), revisaoEm: '2026-12-16' },       // causa é de um erro antigo: não mexe
};
C.registrarCausa('q2', 'esqueci', ms('2026-12-12'));
C.registrarCausa('q3', 'chute', ms('2026-12-12'));
C.registrarCausa('q4', 'li_errado', ms('2026-12-12'));
C.registrarCausa('q5', 'chute', ms('2026-12-12'));
const n = C.aplicarCausas(hist);
t('não sabia volta em 1 dia', hist.q1.revisaoEm, '2026-12-15');
t('esqueci volta em 3 dias', hist.q2.revisaoEm, '2026-12-15');
t('causa fica no registro', hist.q2.causaErro, 'esqueci');
t('acerto posterior intacto', [hist.q3.revisaoEm, hist.q3.causaErro], ['2026-12-20', undefined]);
t('travada sem agenda', hist.q4.revisaoEm, null);
t('erro novo sem causa intacto', hist.q5.revisaoEm, '2026-12-16');
t('conta só as mudadas', n, 1);
t('reaplicar não muda nada', C.aplicarCausas(hist), 0);
// chute: 2 dias, li errado: 3
const h6 = { q6: { ultimaResposta: 'errado', ultimaData: ms('2026-12-12'), revisaoEm: '2026-12-13' } };
C.registrarCausa('q6', 'chute', ms('2026-12-12')); C.aplicarCausas(h6);
t('chute volta em 2 dias', h6.q6.revisaoEm, '2026-12-14');

// contagem e leitura
t('contar 12/12', C.contarCausas('2026-12-12', '2026-12-12'), { nao_sabia: 0, esqueci: 1, li_errado: 2, chute: 3 });
t('contar a semana', C.contarCausas('2026-12-07', '2026-12-14').nao_sabia, 1);
t('menos de 5: sem leitura', C.leituraDasCausas({ nao_sabia: 1, esqueci: 1, li_errado: 1, chute: 1 }), null);
t('leitura com causa dominante', C.leituraDasCausas({ nao_sabia: 1, esqueci: 6, li_errado: 1, chute: 2 }).causa, 'esqueci');
t('espalhado', C.leituraDasCausas({ nao_sabia: 3, esqueci: 3, li_errado: 2, chute: 2 }).causa, null);
console.log(`causas.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
