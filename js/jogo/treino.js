// ============================================================
// js/jogo/treino.js - Plantão de TI: treino de mira (sub-rede em 60 segundos) (v297, 22/12/2026)
// ============================================================
// Como o treino de mira do Valorant: rodada curta para afiar o básico. Perguntas geradas na hora
// (mesma rede?, endereço de rede, broadcast, hosts válidos), só com /24 a /30 para a conta caber de cabeça.
// Puro: recebe o sorteio (rand) para dar para testar.
import { calcular, ipParaNumero, numeroParaIp } from '../lab/ipv4.js';

export const DURACAO = 60;
const PREF = [24, 25, 26, 27, 28, 29, 30];
const tam = (p) => 2 ** (32 - p);

function sorteador(rand) {
    const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
    const pick = (l) => l[int(0, l.length - 1)];
    return { int, pick };
}
function embaralhar(lista, rand) {
    const l = lista.slice();
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
}
const blocoTxt = (c) => `.${c.rede.split('.')[3]} a .${c.broadcast.split('.')[3]}`;

/** Uma pergunta: { tipo, texto, opcoes, certa, porque }. */
export function gerarPergunta(rand = Math.random) {
    const { int, pick } = sorteador(rand);
    const tipo = pick(['mesma', 'mesma', 'rede', 'broadcast', 'hosts']);
    // rede e broadcast com /24 seriam óbvios (.0 e .255): ficam de /25 a /30
    const p = pick(tipo === 'rede' || tipo === 'broadcast' ? PREF.slice(1) : PREF);
    const base = `192.168.${int(1, 60)}`;
    const ip = `${base}.${int(1, 254)}`;
    const c = calcular(ip, p);
    const t = tam(p);
    if (tipo === 'mesma') {
        const mesma = rand() < 0.5;
        const n0 = ipParaNumero(c.rede);
        let outroN;
        if (mesma) outroN = n0 + int(0, t - 1);
        else {
            const ini = n0 % 256;
            const podeAntes = ini - t >= 0, podeDepois = ini + t <= 255;
            const vizinho = podeAntes && (!podeDepois || rand() < 0.5) ? n0 - t : n0 + t;
            outroN = vizinho + int(0, t - 1);
        }
        const outro = numeroParaIp(outroN);
        const c2 = calcular(outro, p);
        const certo = c2.rede === c.rede;
        return {
            tipo, texto: `${ip}/${p} e ${outro} estão na mesma rede?`, opcoes: ['Sim', 'Não'], certa: certo ? 0 : 1,
            porque: `/${p} = blocos de ${t}. O ${ip.split('.')[3]} está no bloco ${blocoTxt(c)}${certo ? ', e o outro também.' : `; o ${outro.split('.')[3]} está no bloco ${blocoTxt(c2)}.`}`
        };
    }
    if (tipo === 'rede' || tipo === 'broadcast') {
        const certo = tipo === 'rede' ? c.rede : c.broadcast;
        const n = ipParaNumero(certo);
        const candidatos = [n - t, n + t, tipo === 'rede' ? ipParaNumero(c.broadcast) : ipParaNumero(c.rede), n - 2 * t, n + 2 * t, ipParaNumero(`${base}.0`), ipParaNumero(`${base}.255`)]
            .filter((x) => x >= ipParaNumero(`${base}.0`) && x <= ipParaNumero(`${base}.255`)).map(numeroParaIp)
            .filter((x, i, l) => x !== certo && l.indexOf(x) === i);
        const opcoes = embaralhar([certo, ...candidatos.slice(0, 3)], rand);
        return {
            tipo, texto: `Qual é o endereço ${tipo === 'rede' ? 'de rede' : 'de broadcast'} de ${ip}/${p}?`, opcoes, certa: opcoes.indexOf(certo),
            porque: `/${p} = blocos de ${t}. O ${ip.split('.')[3]} está no bloco ${blocoTxt(c)}: ${tipo === 'rede' ? 'o primeiro é a rede' : 'o último é o broadcast'} (${certo}).`
        };
    }
    const certo = t - 2;
    const opcoes = embaralhar([certo, t, t * 2 - 2, Math.max(1, t / 2 - 2)].filter((x, i, l) => l.indexOf(x) === i).map(String), rand);
    return {
        tipo, texto: `Quantos hosts válidos cabem numa rede /${p}?`, opcoes, certa: opcoes.indexOf(String(certo)),
        porque: `2^(32 − ${p}) = ${t} endereços, menos o de rede e o de broadcast: ${certo}.`
    };
}
