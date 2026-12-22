// v297: Plantão 2.0 (ferramentas, ações livres, explicação do erro, replay) e treino de mira.
// Rodar da pasta do app: node testes/e2e/jogo2.mjs
import * as M from '../../js/lab/motor.js';
import { MISSOES } from '../../js/lab/missoes.js';
import { MISSOES_BOLSO } from '../../js/lab/bolso-missoes.js';
import { EXTRAS } from '../../js/jogo/extras-redes.js';
import { ferramentasDo, destinosDoPing, acoesDo, aplicarAcao, ipDuplicado, explicarErro, avisoDepois, classificarReplay, estrelasV2, FERRAMENTAS, ACOES } from '../../js/jogo/acoes.js';
import { gerarPergunta } from '../../js/jogo/treino.js';
import { calcular } from '../../js/lab/ipv4.js';
let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome); } };
const rodada = (id, acoes) => {
    const mb = MISSOES_BOLSO.find((x) => x.id === id); const r = MISSOES.find((x) => x.id === mb.base).inicio();
    const res = acoes.map((a) => aplicarAcao(r, a));
    return { r, res, resolvido: !ipDuplicado(r) && mb.resolvido(r), dup: ipDuplicado(r), mb };
};
const ap = (r, n) => r.aparelhos.find((a) => a.nome === n);

// ferramentas e alvos
const r0 = MISSOES.find((x) => x.id === 'p1-chamado-outra-rede').inicio();
t('host: ipconfig e ping', ferramentasDo(ap(r0, 'PC3')).join() === 'ipconfig,ping');
t('switch: show interfaces status', ferramentasDo(ap(r0, 'SW-Escritorio')).join() === 'show interfaces status');
const donos = {}; r0.aparelhos.forEach((a) => M.interfaces(a).forEach((p) => { if (p.ip && !donos[p.ip]) donos[p.ip] = a.nome; }));
const alvos = destinosDoPing(donos, 'PC3');
t('ping: destinos sem o próprio aparelho, em ordem', alvos.length >= 3 && !alvos.some((x) => x.nome === 'PC3') && alvos[0].ip < alvos[alvos.length - 1].ip);
t('toda ferramenta tem para que serve e quando', Object.values(FERRAMENTAS).every((f) => f.serve && f.quando));
t('toda ação tem para que serve e quando', Object.values(ACOES).every((f) => f.serve && f.quando));
t('host: campos atuais', acoesDo(r0, ap(r0, 'PC3')).ip === '192.168.20.13');
t('switch: portas com estado', acoesDo(r0, ap(r0, 'SW-Escritorio')).portas.some((p) => p.liga === 'PC3'));

// chamado 1 (PC3 em outra rede)
t('c1: IP certo resolve', rodada('b1-outra-rede', [{ tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.13' }]).resolvido);
t('c1: outro IP livre da rede também resolve', rodada('b1-outra-rede', [{ tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.99' }]).resolvido);
const dup = rodada('b1-outra-rede', [{ tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.11' }]);
t('c1: IP do PC1 = duplicado, não aceita', !dup.resolvido && dup.dup && dup.dup[0] === '192.168.10.11');
t('c1: explicação do duplicado', explicarErro({ tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.11' }, EXTRAS['b1-outra-rede'].v2, dup.dup).titulo === 'IP duplicado');
const fora = explicarErro({ tipo: 'ip', aparelho: 'PC3', valor: '192.168.30.13' }, EXTRAS['b1-outra-rede'].v2, null);
t('c1: IP fora da rede explica', /fora da rede dos colegas \(192\.168\.10\.0\/24\)/.test(fora.porque));
t('c1: gateway não resolve', !rodada('b1-outra-rede', [{ tipo: 'gateway', aparelho: 'PC3', valor: '192.168.10.1' }]).resolvido);
t('c1: /16 não resolve (a volta falha)', !rodada('b1-outra-rede', [{ tipo: 'mascara', aparelho: 'PC3', valor: 16 }]).resolvido);
const eg = explicarErro({ tipo: 'gateway', aparelho: 'PC3', valor: '192.168.10.1' }, EXTRAS['b1-outra-rede'].v2);
t('c1: erro traz o específico, o para que serve e o quando', /nem existe roteador/.test(eg.porque) && eg.serve === ACOES.gateway.serve && eg.quando === ACOES.gateway.quando);
t('c1: mexer no aparelho errado aponta o alvo', /não está no PC1/.test(explicarErro({ tipo: 'ip', aparelho: 'PC1', valor: '192.168.10.50' }, EXTRAS['b1-outra-rede'].v2).porque));
// validação sem custo
const r1 = MISSOES.find((x) => x.id === 'p1-chamado-outra-rede').inicio();
t('IP inválido não muda nada', aplicarAcao(r1, { tipo: 'ip', aparelho: 'PC3', valor: '192.168.10' }).erro && ap(r1, 'PC3').portas[0].ip === '192.168.20.13');
t('IP de rede não serve para aparelho', /de rede/.test(aplicarAcao(r1, { tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.0' }).erro || ''));
t('mesmo valor = igual (sem custo)', aplicarAcao(r1, { tipo: 'ip', aparelho: 'PC3', valor: '192.168.20.13' }).igual === true);

// chamado 2 (máscara /30 no PC2)
t('c2: /24 no PC2 resolve', rodada('b1-mascara', [{ tipo: 'mascara', aparelho: 'PC2', valor: 24 }]).resolvido);
t('c2: /30 no PC1 não resolve', !rodada('b1-mascara', [{ tipo: 'mascara', aparelho: 'PC1', valor: 30 }]).resolvido);
t('c2: explicação do PC1 vem do chamado', /PC1 que fica num bloquinho/.test(explicarErro({ tipo: 'mascara', aparelho: 'PC1', valor: 30 }, EXTRAS['b1-mascara'].v2).porque));
const r23 = rodada('b1-mascara', [{ tipo: 'mascara', aparelho: 'PC2', valor: 23 }]);
t('c2: /23 funciona, mas com aviso de padronizar', r23.resolvido && /padronize/.test(avisoDepois(r23.r, { tipo: 'mascara', aparelho: 'PC2', valor: 23 }, EXTRAS['b1-mascara'].v2)));
t('c2: /24 sem aviso', avisoDepois(null, { tipo: 'mascara', aparelho: 'PC2', valor: 24 }, EXTRAS['b1-mascara'].v2) === '');

// chamado 3 (porta Fa0/3 em shutdown)
t('c3: ligar a Fa0/3 resolve', rodada('b1-porta', [{ tipo: 'ligar', aparelho: 'SW-Escritorio', porta: 'Fa0/3' }]).resolvido);
t('c3: trocar o IP do PC3 não resolve', !rodada('b1-porta', [{ tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.33' }]).resolvido);
t('c3: desligar outra porta não resolve', !rodada('b1-porta', [{ tipo: 'desligar', aparelho: 'SW-Escritorio', porta: 'Fa0/1' }]).resolvido);
t('c3: explicação do IP do PC3', /já estava certo/.test(explicarErro({ tipo: 'ip', aparelho: 'PC3', valor: '192.168.10.33' }, EXTRAS['b1-porta'].v2).porque));

// v2 dos 3 chamados: caminho curto só com comandos que existem; replay e estrelas
['b1-outra-rede', 'b1-mascara', 'b1-porta'].forEach((id) => {
    const v2 = EXTRAS[id].v2; const mb = MISSOES_BOLSO.find((x) => x.id === id);
    t(`${id}: caminho curto dentro dos comandos úteis`, v2.curto.every(([n, c]) => mb.comandos.some(([n2, c2]) => n2 === n && c2 === c)));
    t(`${id}: alvo existe`, Boolean(ap(MISSOES.find((x) => x.id === mb.base).inicio(), v2.alvo)));
});
const rep = classificarReplay([{ min: 0, tipo: 'ferramenta', de: 'PC3', cmd: 'ipconfig' }, { min: 2, tipo: 'ferramenta', de: 'PC2', cmd: 'ping 192.168.10.11' }], MISSOES_BOLSO[0].comandos);
t('replay: útil e não útil com nota', rep[0].util && !rep[1].util && /Não ajudou/.test(rep[1].nota) && /descobrir até onde/.test(rep[1].nota));
t('estrelas 2.0', estrelasV2({ erros: 0, investigacoes: 5, curto: 3 }) === 3 && estrelasV2({ erros: 0, investigacoes: 6, curto: 3 }) === 2 && estrelasV2({ erros: 2, investigacoes: 3, curto: 3 }) === 1);

// treino de mira: 2000 perguntas sorteadas, todas com a resposta certa conferida pela conta
let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
let ruins = 0; const tipos = {};
for (let i = 0; i < 2000; i++) {
    const q = gerarPergunta(rand); tipos[q.tipo] = (tipos[q.tipo] || 0) + 1;
    const unicas = new Set(q.opcoes).size === q.opcoes.length;
    let certo = false;
    const m1 = q.texto.match(/(\d+\.\d+\.\d+\.\d+)\/(\d+)/);
    if (q.tipo === 'mesma') { const o = q.texto.match(/e (\d+\.\d+\.\d+\.\d+) estão/)[1]; const mesma = calcular(m1[1], +m1[2]).rede === calcular(o, +m1[2]).rede; certo = q.opcoes[q.certa] === (mesma ? 'Sim' : 'Não'); }
    else if (q.tipo === 'rede') certo = q.opcoes[q.certa] === calcular(m1[1], +m1[2]).rede;
    else if (q.tipo === 'broadcast') certo = q.opcoes[q.certa] === calcular(m1[1], +m1[2]).broadcast;
    else { const p = +q.texto.match(/\/(\d+)/)[1]; certo = q.opcoes[q.certa] === String(2 ** (32 - p) - 2); }
    if (!certo || !unicas || q.certa < 0 || !q.porque || (q.tipo !== 'mesma' && q.opcoes.length < 3)) ruins++;
}
t('treino: 2000 perguntas corretas e com opções únicas', ruins === 0);
t('treino: os 4 tipos aparecem', ['mesma', 'rede', 'broadcast', 'hosts'].every((k) => tipos[k] > 100));
console.log(`jogo2.mjs: ${ok} ok, ${falhas} falha(s) · tipos ${JSON.stringify(tipos)}`);
if (falhas) process.exit(1);
