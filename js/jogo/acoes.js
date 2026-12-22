// ============================================================
// js/jogo/acoes.js - Plantão de TI 2.0: ferramentas e ações livres (v297, 22/12/2026)
// ============================================================
// Pedido do Nathan (22/12): o jogo como investigação de verdade, no espírito do Valorant (kit de
// habilidades, rodada curta, rever o replay). Em vez de escolher a causa numa lista:
//   · INVESTIGAR com ferramentas (ipconfig, ping, show...) em qualquer aparelho; cada uso gasta tempo;
//   · CONSERTAR agindo no aparelho (trocar IP, máscara, gateway, ligar ou desligar porta);
//   · ação que não resolve explica o que ela faz, para que serve, quando usar e por que não aqui.
// Puro: sem tela. Mexe só na rede que recebe (o motor do jogo faz a cópia e desfaz).
import * as M from '../lab/motor.js';
import { ipParaNumero, calcular } from '../lab/ipv4.js';

const HOST = ['pc', 'notebook', 'servidor', 'impressora'];
export const ehHost = (a) => HOST.includes(a.tipo);

// ---------- ferramentas (investigar) ----------
export const FERRAMENTAS = {
    ipconfig: { nome: 'ipconfig', rotulo: 'Ver a configuração', serve: 'Mostra o IP, a máscara e o gateway do aparelho.', quando: 'Use no aparelho com problema e compare com um que funciona: a diferença costuma ser a causa.' },
    ping: { nome: 'ping', rotulo: 'Testar com ping', serve: 'Manda um pacote e espera a resposta: mostra se a ida e a volta funcionam.', quando: 'Use para descobrir até onde a comunicação vai e com quem ela falha.' },
    'show interfaces status': { nome: 'show interfaces status', rotulo: 'Estado das portas', serve: 'Lista as portas do switch: connected (funcionando), notconnect (sem cabo ou do outro lado desligado) ou disabled (desligada pelo administrador).', quando: 'Use quando um aparelho some da rede inteira, mesmo com o IP certo: pode ser a porta.' },
    'show ip interface brief': { nome: 'show ip interface brief', rotulo: 'Portas do roteador', serve: 'Mostra o IP e o estado de cada porta do roteador.', quando: 'Use quando o problema é sair da rede: confira se a porta do roteador está no ar e na rede certa.' },
    'show ip route': { nome: 'show ip route', rotulo: 'Tabela de rotas', serve: 'Mostra as redes que o roteador conhece (C = ligada nele, S = rota estática).', quando: 'Use quando o pacote chega ao roteador e não segue para a outra rede.' }
};

/** Ferramentas do aparelho: [{ chave, cmd? }] (o ping pede o destino). */
export function ferramentasDo(a) {
    if (ehHost(a)) return ['ipconfig', 'ping'];
    if (a.tipo === 'switch') return ['show interfaces status'];
    if (a.tipo === 'roteador') return ['show ip interface brief', 'show ip route', 'ping'];
    return [];
}
/** Destinos do ping: os endereços da rede (nome do dono e IP), sem o próprio aparelho. */
export function destinosDoPing(donos, de) {
    return Object.entries(donos).filter(([, nome]) => nome !== de).map(([ip, nome]) => ({ ip, nome }))
        .sort((x, y) => (ipParaNumero(x.ip) || 0) - (ipParaNumero(y.ip) || 0));
}

// ---------- ações (consertar) ----------
export const ACOES = {
    ip: { rotulo: 'Trocar o IP', serve: 'Muda o endereço do aparelho.', quando: 'Use quando o IP está em outra rede ou repetido em dois aparelhos.' },
    mascara: { rotulo: 'Trocar a máscara', serve: 'Muda o tamanho da rede do aparelho: quem ele considera vizinho.', quando: 'Use quando o IP está certo, mas só parte dos vizinhos responde.' },
    gateway: { rotulo: 'Definir o gateway', serve: 'Diz ao aparelho por onde sair da rede: o IP do roteador na rede dele.', quando: 'Use quando dentro da rede funciona e fora não. Sem roteador, não muda nada.' },
    ligar: { rotulo: 'Ligar a porta (no shutdown)', serve: 'Reativa uma porta desligada pelo administrador.', quando: 'Use quando a porta aparece disabled (ou administratively down).' },
    desligar: { rotulo: 'Desligar a porta (shutdown)', serve: 'Desliga a porta e isola o aparelho ligado nela.', quando: 'Serve para segurança ou manutenção. Nunca conserta comunicação: só corta.' }
};
export const PREFIXOS = [8, 16, 23, 24, 25, 26, 27, 28, 29, 30];
export const mascaraDe = (p) => calcular('0.0.0.0', p).mascara;

const ap = (rede, nome) => rede.aparelhos.find((x) => x.nome === nome);
const principal = (a) => a.portas[0];

/** O que dá para fazer no aparelho: para o host, os campos atuais; para o switch, as portas com cabo. */
export function acoesDo(rede, a) {
    if (ehHost(a)) {
        const p = principal(a);
        return { tipo: 'host', ip: p.ip || '', prefixo: p.prefixo || 24, gateway: a.gateway || '' };
    }
    if (a.tipo === 'switch' || a.tipo === 'roteador') {
        const portas = a.portas.filter((p) => M.caboDa(rede, a.id, p.nome) || !p.ligada).map((p) => {
            const cb = M.caboDa(rede, a.id, p.nome); const ponta = cb ? (cb.a.id === a.id ? cb.b : cb.a) : null;
            const outro = ponta ? M.aparelho(rede, ponta.id) : null;
            return { nome: p.nome, ligada: p.ligada, estado: M.estadoPorta(rede, a, p), liga: outro ? outro.nome : '-' };
        });
        return { tipo: 'portas', portas };
    }
    return { tipo: 'nada' };
}

/**
 * Aplica a ação na rede (muda a rede recebida).
 * acao: { tipo, aparelho, porta?, valor? } → { ok } | { erro } (entrada inválida, nada mudou) | { igual } (já estava assim)
 */
export function aplicarAcao(rede, acao) {
    const a = ap(rede, acao.aparelho); if (!a) return { erro: 'Aparelho não encontrado.' };
    if (acao.tipo === 'ip' || acao.tipo === 'gateway') {
        const v = String(acao.valor || '').trim();
        if (acao.tipo === 'gateway' && v === '') { if (!a.gateway) return { igual: true }; a.gateway = ''; return { ok: true }; }
        if (ipParaNumero(v) === null) return { erro: 'Digite um endereço no formato 192.168.10.13 (quatro números de 0 a 255).' };
        if (acao.tipo === 'ip') {
            const p = principal(a); if (p.ip === v) return { igual: true };
            const c = calcular(v, p.prefixo || 24);
            if (c.eRede || c.eBroadcast) return { erro: `${v} é o endereço ${c.eRede ? 'de rede' : 'de broadcast'} do bloco: não serve para aparelho.` };
            p.ip = v; return { ok: true };
        }
        if (a.gateway === v) return { igual: true };
        a.gateway = v; return { ok: true };
    }
    if (acao.tipo === 'mascara') {
        const p = principal(a); const n = Number(acao.valor);
        if (!PREFIXOS.includes(n)) return { erro: 'Escolha uma máscara da lista.' };
        if (p.prefixo === n) return { igual: true };
        p.prefixo = n; return { ok: true };
    }
    if (acao.tipo === 'ligar' || acao.tipo === 'desligar') {
        const p = M.porta(a, acao.porta); if (!p) return { erro: 'Porta não encontrada.' };
        const quer = acao.tipo === 'ligar'; if (p.ligada === quer) return { igual: true };
        p.ligada = quer; return { ok: true };
    }
    return { erro: 'Ação desconhecida.' };
}

/** Dois aparelhos com o mesmo IP? → [ip, nome1, nome2] ou null. */
export function ipDuplicado(rede) {
    const vistos = {};
    for (const a of rede.aparelhos) for (const p of M.interfaces(a)) {
        if (!p.ip) continue;
        if (vistos[p.ip] && vistos[p.ip] !== a.nome) return [p.ip, vistos[p.ip], a.nome];
        vistos[p.ip] = a.nome;
    }
    return null;
}

const descrever = (acao) => {
    const o = acao.tipo === 'ip' ? `IP do ${acao.aparelho} → ${acao.valor}` : acao.tipo === 'mascara' ? `Máscara do ${acao.aparelho} → /${acao.valor} (${mascaraDe(Number(acao.valor))})`
        : acao.tipo === 'gateway' ? `Gateway do ${acao.aparelho} → ${acao.valor || '(vazio)'}` : `${acao.tipo === 'ligar' ? 'Ligar' : 'Desligar'} a porta ${acao.porta} do ${acao.aparelho}`;
    return o;
};
export { descrever as descreverAcao };

/**
 * Por que a ação não resolveu: { escolha, titulo, porque, serve, quando }.
 * v2: { alvo, rede: { ip, prefixo }, acoes: { 'tipo' | 'tipo|Aparelho': texto } } do chamado.
 * dup: resultado de ipDuplicado depois da ação (ou null).
 */
export function explicarErro(acao, v2 = {}, dup = null) {
    const geral = ACOES[acao.tipo] || { serve: '', quando: '' };
    const esp = (v2.acoes || {})[`${acao.tipo}|${acao.aparelho}`] || (v2.acoes || {})[acao.tipo];
    let porque = esp;
    if (!porque && dup) porque = `Agora o ${dup[1]} e o ${dup[2]} têm o mesmo IP (${dup[0]}). Dois aparelhos com o mesmo endereço brigam por ele e a rede falha.`;
    if (!porque && acao.tipo === 'ip' && v2.rede && !calcularLocal(v2.rede, acao.valor)) porque = `${acao.valor} ainda está fora da rede dos colegas (${calcular(v2.rede.ip, v2.rede.prefixo).rede}/${v2.rede.prefixo}).`;
    if (!porque && v2.alvo && acao.aparelho !== v2.alvo) porque = `O defeito não está no ${acao.aparelho}. Compare quem funciona com quem não funciona e siga o caminho do pacote.`;
    if (!porque) porque = 'O teste continuou falhando. A rede voltou a como estava.';
    return { escolha: descrever(acao), titulo: dup ? 'IP duplicado' : 'Não resolveu', porque, serve: geral.serve, quando: geral.quando };
}
function calcularLocal(r, ip) {
    const a = calcular(r.ip, r.prefixo), b = calcular(ip, r.prefixo);
    return !a.erro && !b.erro && a.rede === b.rede;
}

/** Aviso quando resolveu, mas com algo fora do padrão (máscara diferente dos vizinhos). */
export function avisoDepois(rede, acao, v2 = {}) {
    if (acao.tipo !== 'mascara' || !v2.rede) return '';
    return Number(acao.valor) !== v2.rede.prefixo ? `Funcionou, mas o ${acao.aparelho} ficou com /${acao.valor} e os vizinhos usam /${v2.rede.prefixo}. Na vida real, padronize a máscara da rede inteira.` : '';
}

// ---------- replay e estrelas ----------
/**
 * Linha do tempo do chamado: cada evento { min, tipo: 'ferramenta'|'acao', texto, util, nota }.
 * Ferramenta útil = está entre os comandos do chamado; inútil leva a nota de quando ela ajuda.
 */
export function classificarReplay(eventos, comandos) {
    const uteis = new Set((comandos || []).map(([n, c]) => `${n}|${c}`));
    return eventos.map((e) => {
        if (e.tipo === 'acao') return e;
        const util = uteis.has(`${e.de}|${e.cmd}`);
        const chave = /^ping\s/i.test(e.cmd) ? 'ping' : e.cmd;
        return { ...e, util, nota: util ? '' : `Não ajudou neste chamado. ${(FERRAMENTAS[chave] || {}).quando || ''}`.trim() };
    });
}
export function estrelasV2({ erros, investigacoes, curto }) {
    if (erros === 0 && investigacoes <= curto + 2) return 3;
    if (erros <= 1) return 2;
    return 1;
}
