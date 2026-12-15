// Checagens de js/sincronia.js (v284: estado de estudo na nuvem) (node testes/e2e/sincronia.mjs, na pasta do app)
// Simula dois aparelhos (celular e computador) com uma "nuvem" que segue a mesma regra da função sincronizar_estado.
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const S = await import(new URL('../../js/sincronia.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));

// nuvem
const nuvem = new Map(); let relogio = 0; let foraDoAr = false;
const ler = async (cursor) => (foraDoAr ? null : [...nuvem.values()].filter(l => !cursor || l.atualizado_em > cursor).sort((a, b) => a.atualizado_em.localeCompare(b.atualizado_em)));
const enviar = async (itens) => {
    if (foraDoAr) return false;
    itens.forEach((x) => {
        const k = `${x.chave}|${x.item}`; const atual = nuvem.get(k);
        if (atual && atual.em > x.em) return;
        relogio++; nuvem.set(k, { ...x, atualizado_em: `2026-12-14T00:00:${String(relogio).padStart(5, '0')}` });
    });
    return true;
};
// aparelhos: cada um tem seu localStorage
const aparelhos = { cel: {}, pc: {} };
function usar(nome) { Object.keys(mem).forEach(k => delete mem[k]); Object.assign(mem, aparelhos[nome]); }
function guardar(nome) { aparelhos[nome] = { ...mem }; }
async function sync(nome) { usar(nome); const r = await S.sincronizar('u1', { ler, enviar }); guardar(nome); return r; }
const loja = (nome, chave) => JSON.parse(aparelhos[nome][S.LOJAS[chave]] || '{}');
function mexer(nome, chave, fn) { usar(nome); const v = JSON.parse(mem[S.LOJAS[chave]] || '{}'); fn(v); mem[S.LOJAS[chave]] = JSON.stringify(v); guardar(nome); }

// 1. celular estuda, sobe; computador recebe
mexer('cel', 'cartoes', v => { v.c1 = { n: 1, prox: '2026-12-17', visto: '2026-12-14', hist: [{ d: '2026-12-14', r: 'lembrei', nAntes: 0 }], em: 1000 }; });
mexer('cel', 'provas', v => { v.p1 = { dia: '2026-12-13', nome: 'Bacen', itens: 120, certos: 70, errados: 30, em: 900 }; });
let r = await sync('cel');
t('celular sobe 2 itens', [r.ok, r.enviados], [true, 2]);
r = await sync('cel');
t('sem mudança: não sobe de novo', r.enviados, 0);
r = await sync('pc');
t('computador recebe os 2', [r.recebidos, loja('pc', 'cartoes').c1.n, loja('pc', 'provas').p1.certos], [2, 1, 70]);
r = await sync('pc');
t('computador não devolve o que recebeu', r.enviados, 0);

// 2. os dois mexem no mesmo cartão: fica o mais novo
mexer('pc', 'cartoes', v => { v.c1 = { ...v.c1, n: 2, em: 3000 }; });
mexer('cel', 'cartoes', v => { v.c1 = { ...v.c1, n: 0, em: 2000 }; });
await sync('pc'); await sync('cel');
t('celular (mais velho) fica com o do computador', loja('cel', 'cartoes').c1.n, 2);
t('nuvem ficou com o mais novo', nuvem.get('cartoes|c1').dados.n, 2);

// 3. causa de erro marcada no computador chega no celular
mexer('pc', 'causas', v => { v.q77 = { causa: 'distracao', em: 4000 }; });
await sync('pc'); await sync('cel');
t('causa chega no celular', loja('cel', 'causas').q77, { causa: 'distracao', em: 4000 });

// 4. apagar prova no celular apaga no computador
mexer('cel', 'provas', v => { delete v.p1; });
r = await sync('cel');
t('apagado sobe como null', [r.enviados, nuvem.get('provas|p1').dados], [1, null]);
await sync('pc');
t('computador apaga também', 'p1' in loja('pc', 'provas'), false);

// 4b. a nuvem relê o mesmo item (folga de 5 min) logo depois de apagar no aparelho: não ressuscita
mexer('cel', 'provas', v => { v.p2 = { dia: '2026-12-14', nome: 'Bacen 2', itens: 120, certos: 60, errados: 20, em: 4500 }; });
await sync('cel'); await sync('pc');
mexer('pc', 'provas', v => { delete v.p2; });
{ usar('pc'); const e = S.lerEspelho('u1'); S.aplicarDaNuvem([nuvem.get('provas|p2')], e); t('releitura não traz de volta o apagado', 'p2' in JSON.parse(mem[S.LOJAS.provas]), false);
  t('o apagado continua para subir', S.pendentesParaEnviar(e).map(x => [x.item, x.dados]), [['p2', null]]); }
// mas se o outro aparelho editou depois, a edição vale
mexer('cel', 'provas', v => { v.p2 = { ...v.p2, certos: 61, em: 4600 }; });
await sync('cel');
{ usar('pc'); const e = S.lerEspelho('u1'); S.aplicarDaNuvem([nuvem.get('provas|p2')], e); t('edição nova do outro aparelho volta', JSON.parse(mem[S.LOJAS.provas]).p2.certos, 61); }

// 5. sem internet: nada se perde, sobe depois
foraDoAr = true;
mexer('cel', 'lab_itens', v => { v['bd-1'] = { ultima: { certo: true, em: 5000 } }; });
r = await sync('cel');
t('sem rede: ok false', r.ok, false);
foraDoAr = false;
r = await sync('cel');
t('rede volta: sobe', [r.ok, r.enviados], [true, 1]);
await sync('pc');
t('item do lab chega pelo "ultima.em"', loja('pc', 'lab_itens')['bd-1'].ultima.em, 5000);

// 6. recência dos formatos antigos (sem "em")
t('cartão antigo usa o último dia do hist', S.recencia('cartoes', { hist: [{ d: '2026-12-10' }] }) > 0, true);
t('causa antiga usa ultima.em', S.recencia('causas', { ultima: { em: 77 } }), 77);
t('vazio = 0', S.recencia('provas', null), 0);

// 7. outro usuário no mesmo aparelho começa do zero (não reaproveita o espelho)
usar('cel'); t('espelho de outro usuário vem vazio', S.lerEspelho('u2').itens, {});

console.log(`sincronia.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
