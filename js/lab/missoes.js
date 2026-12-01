// Laboratório FocoPro, fase 2: missões com verificação automática (Projeto 1, escritório da Ana).
// Cada missão: começa de uma rede pronta (ou vazia), lista objetivos que o app confere sozinho
// e termina com uma pergunta de "por quê", no estilo da prova.
import * as M from './motor.js';
import { calcular, ipParaNumero } from './ipv4.js';

// ---------- redes de partida ----------
export function redeEscritorio(ajuste) {
    const r = M.novaRede();
    const sw = M.adicionarAparelho(r, 'switch', 320, 220); sw.nome = 'SW-Escritorio';
    [[90, 90, 'PC1', '192.168.10.11'], [90, 220, 'PC2', '192.168.10.12'], [90, 350, 'PC3', '192.168.10.13']].forEach(([x, y, n, ip], i) => {
        const p = M.adicionarAparelho(r, 'pc', x, y); p.nome = n; p.portas[0].ip = ip; M.ligar(r, p.id, 'Fa0', sw.id, `Fa0/${i + 1}`);
    });
    const imp = M.adicionarAparelho(r, 'impressora', 495, 220); imp.nome = 'Impressora'; imp.portas[0].ip = '192.168.10.20';
    M.ligar(r, imp.id, 'Fa0', sw.id, 'Fa0/4');
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}


// Projeto 2: Administrativo (192.168.10.0/24) em cima, Financeiro (192.168.20.0/24) embaixo.
// comRoteador=false: os dois setores prontos, sem roteador e sem gateway (o aluno liga).
export function redeDoisSetores(comRoteador = true, ajuste) {
    const r = M.novaRede();
    const sa = M.adicionarAparelho(r, 'switch', 250, 125); sa.nome = 'SW-Adm';
    const sf = M.adicionarAparelho(r, 'switch', 250, 315); sf.nome = 'SW-Fin';
    const host = (tipo, x, y, nome, ip, sw, porta, gw) => { const h = M.adicionarAparelho(r, tipo, x, y); h.nome = nome; h.portas[0].ip = ip; h.gateway = comRoteador ? gw : ''; M.ligar(r, h.id, 'Fa0', sw.id, porta); return h; };
    host('pc', 60, 30, 'Adm1', '192.168.10.11', sa, 'Fa0/1', '192.168.10.1');
    host('pc', 440, 30, 'Adm2', '192.168.10.12', sa, 'Fa0/2', '192.168.10.1');
    host('pc', 60, 400, 'Fin1', '192.168.20.11', sf, 'Fa0/1', '192.168.20.1');
    host('servidor', 440, 400, 'Servidor', '192.168.20.10', sf, 'Fa0/2', '192.168.20.1');
    if (comRoteador) {
        const ro = M.adicionarAparelho(r, 'roteador', 250, 220); ro.nome = 'R1';
        ro.portas[0].ip = '192.168.10.1'; ro.portas[1].ip = '192.168.20.1';
        M.ligar(r, sa.id, 'Fa0/8', ro.id, 'Gi0/0'); M.ligar(r, sf.id, 'Fa0/8', ro.id, 'Gi0/1');
    }
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}


// Projeto 3: Matriz (192.168.10.0/24) à esquerda, Filial (192.168.30.0/24) à direita,
// roteadores ligados por um link 10.0.0.0/30. opcoes: { link, rotas } controlam o que já vem pronto.
export function redeDuasFiliais(opcoes = {}, ajuste) {
    const { link = true, rotas = true } = opcoes;
    const r = M.novaRede();
    const sm = M.adicionarAparelho(r, 'switch', 95, 200); sm.nome = 'SW-Matriz';
    const sf = M.adicionarAparelho(r, 'switch', 400, 200); sf.nome = 'SW-Filial';
    const rm = M.adicionarAparelho(r, 'roteador', 150, 350); rm.nome = 'R-Matriz';
    const rf = M.adicionarAparelho(r, 'roteador', 350, 350); rf.nome = 'R-Filial';
    const host = (tipo, x, y, nome, ip, sw, porta, gw) => { const h = M.adicionarAparelho(r, tipo, x, y); h.nome = nome; h.portas[0].ip = ip; h.gateway = gw; M.ligar(r, h.id, 'Fa0', sw.id, porta); return h; };
    host('pc', 10, 50, 'M1', '192.168.10.11', sm, 'Fa0/1', '192.168.10.1');
    host('servidor', 170, 50, 'Servidor', '192.168.10.10', sm, 'Fa0/2', '192.168.10.1');
    host('pc', 330, 50, 'F1', '192.168.30.11', sf, 'Fa0/1', '192.168.30.1');
    host('pc', 480, 50, 'F2', '192.168.30.12', sf, 'Fa0/2', '192.168.30.1');
    rm.portas[0].ip = '192.168.10.1'; rf.portas[0].ip = '192.168.30.1';
    M.ligar(r, sm.id, 'Fa0/8', rm.id, 'Gi0/0'); M.ligar(r, sf.id, 'Fa0/8', rf.id, 'Gi0/0');
    if (link) {
        rm.portas[1].ip = '10.0.0.1'; rm.portas[1].prefixo = 30; rf.portas[1].ip = '10.0.0.2'; rf.portas[1].prefixo = 30;
        M.ligar(r, rm.id, 'Gi0/1', rf.id, 'Gi0/1');
    }
    if (rotas) {
        rm.rotas = [{ rede: '192.168.30.0', prefixo: 24, proximo: '10.0.0.2' }];
        rf.rotas = [{ rede: '192.168.10.0', prefixo: 24, proximo: '10.0.0.1' }];
    }
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}


// Projeto 4 (DHCP): o escritório da Ana com um servidor DHCP (192.168.10.5) na Fa0/5.
// opcoes: { servico, pool: [inicio, fim], pcsDhcp, notebook } — o que já vem pronto.
export function redeDhcp(opcoes = {}, ajuste) {
    const { servico = true, pool = ['192.168.10.100', '192.168.10.150'], pcsDhcp = true, notebook = false } = opcoes;
    const r = redeEscritorio();
    const n = nome => r.aparelhos.find(a => a.nome === nome);
    const sw = n('SW-Escritorio');
    const sv = M.adicionarAparelho(r, 'servidor', 320, 400); sv.nome = 'Servidor'; sv.portas[0].ip = '192.168.10.5';
    M.ligar(r, sv.id, 'Fa0', sw.id, 'Fa0/5');
    sv.servicoDhcp = { ativo: servico, pools: pool ? [{ inicio: pool[0], fim: pool[1], prefixo: 24, gateway: '', dns: '' }] : [], concessoes: {} };
    ['PC1', 'PC2', 'PC3'].forEach(x => { const h = n(x); h.portas[0].ip = ''; h.dhcp = pcsDhcp; });
    if (notebook) { const nb = M.adicionarAparelho(r, 'notebook', 495, 400); nb.nome = 'Note-Ana'; nb.dhcp = true; M.ligar(r, nb.id, 'Fa0', sw.id, 'Fa0/6'); }
    if (ajuste) ajuste(r, n, 'antes');
    const est = M.novoEstado();
    r.aparelhos.filter(a => a.dhcp && a.nome !== 'Note-Ana').forEach(a => M.obterIp(r, est, a.id));
    if (ajuste) ajuste(r, n, 'depois');
    const nb = n('Note-Ana'); if (nb) M.obterIp(r, est, nb.id);
    return r;
}
// Projeto 4, segunda parte: os dois setores do Projeto 2 com o servidor DHCP no Financeiro.
export function redeDhcpSetores(opcoes = {}, ajuste) {
    const { poolAdm = false, helper = false, gwAdm = '192.168.10.1' } = opcoes;
    const r = redeDoisSetores(true);
    const n = nome => r.aparelhos.find(a => a.nome === nome);
    const sv = n('Servidor');
    sv.servicoDhcp = { ativo: true, pools: [{ inicio: '192.168.20.100', fim: '192.168.20.150', prefixo: 24, gateway: '192.168.20.1', dns: '' }], concessoes: {} };
    if (poolAdm) sv.servicoDhcp.pools.push({ inicio: '192.168.10.100', fim: '192.168.10.150', prefixo: 24, gateway: gwAdm, dns: '' });
    if (helper) n('R1').portas[0].helper = '192.168.20.10';
    ['Adm1', 'Adm2', 'Fin1'].forEach(x => { const h = n(x); h.dhcp = true; h.portas[0].ip = ''; h.gateway = ''; });
    if (ajuste) ajuste(r, n);
    const est = M.novoEstado();
    ['Fin1', 'Adm1', 'Adm2'].forEach(x => M.obterIp(r, est, n(x).id));
    return r;
}


// Projeto 5 (VLAN): um switch só, Administrativo (VLAN 10, 192.168.10.0/24) e Financeiro (VLAN 20, 192.168.20.0/24).
// opcoes: { vlans, roteador, trunk, subs } — o que já vem pronto.
export function redeVlan(opcoes = {}, ajuste) {
    const { vlans = true, roteador = true, trunk = true, subs = true } = opcoes;
    const r = M.novaRede();
    const sw = M.adicionarAparelho(r, 'switch', 290, 230); sw.nome = 'SW-Empresa';
    const host = (x, y, nome, ip, porta, gw) => { const h = M.adicionarAparelho(r, 'pc', x, y); h.nome = nome; h.portas[0].ip = ip; h.gateway = gw; M.ligar(r, h.id, 'Fa0', sw.id, porta); return h; };
    host(60, 60, 'Adm1', '192.168.10.11', 'Fa0/1', '192.168.10.1');
    host(60, 230, 'Adm2', '192.168.10.12', 'Fa0/2', '192.168.10.1');
    host(500, 60, 'Fin1', '192.168.20.11', 'Fa0/3', '192.168.20.1');
    host(500, 230, 'Fin2', '192.168.20.12', 'Fa0/4', '192.168.20.1');
    if (vlans) { [10, 10, 20, 20].forEach((v, i) => { sw.portas[i].vlan = v; }); }
    if (roteador) {
        const ro = M.adicionarAparelho(r, 'roteador', 290, 400); ro.nome = 'R1';
        M.ligar(r, ro.id, 'Gi0/0', sw.id, 'Fa0/8');
        if (trunk) sw.portas[7].modo = 'trunk';
        if (subs) ro.portas[0].subs = [{ nome: 'Gi0/0.10', vlan: 10, ip: '192.168.10.1', prefixo: 24 }, { nome: 'Gi0/0.20', vlan: 20, ip: '192.168.20.1', prefixo: 24 }];
    }
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}


// Projeto 6 (NAT e DNS): escritório 192.168.10.0/24 → R-Empresa → link 200.10.10.0/30 → R-Provedor → "internet" 8.8.8.0/24.
// O R-Provedor NÃO conhece redes privadas (como na internet de verdade). opcoes: { nat, dns, rotaPadrao }.
export function redeInternet(opcoes = {}, ajuste) {
    const { nat = true, dns = true, rotaPadrao = true } = opcoes;
    const r = M.novaRede();
    const sw = M.adicionarAparelho(r, 'switch', 170, 190); sw.nome = 'SW-Escritorio';
    const host = (x, y, nome, ip, porta) => { const h = M.adicionarAparelho(r, 'pc', x, y); h.nome = nome; h.portas[0].ip = ip; h.gateway = '192.168.10.1'; h.dns = dns ? '8.8.8.8' : ''; M.ligar(r, h.id, 'Fa0', sw.id, porta); return h; };
    host(20, 50, 'PC1', '192.168.10.11', 'Fa0/1'); host(20, 330, 'PC2', '192.168.10.12', 'Fa0/2');
    const re = M.adicionarAparelho(r, 'roteador', 330, 190); re.nome = 'R-Empresa';
    re.portas[0].ip = '192.168.10.1'; re.portas[1].ip = '200.10.10.2'; re.portas[1].prefixo = 30;
    if (nat) { re.nat = true; re.portas[0].nat = 'inside'; re.portas[1].nat = 'outside'; }
    if (rotaPadrao) re.rotas = [{ rede: '0.0.0.0', prefixo: 0, proximo: '200.10.10.1' }];
    const rp = M.adicionarAparelho(r, 'roteador', 490, 190); rp.nome = 'R-Provedor';
    rp.portas[1].ip = '200.10.10.1'; rp.portas[1].prefixo = 30; rp.portas[0].ip = '8.8.8.1';
    const sv = M.adicionarAparelho(r, 'servidor', 490, 340); sv.nome = 'Servidor-Internet'; sv.portas[0].ip = '8.8.8.8'; sv.gateway = '8.8.8.1';
    sv.servicoDns = { ativo: true, registros: { 'www.focopro.com.br': '8.8.8.8', 'www.exemplo.com': '8.8.8.8' } };
    M.ligar(r, sw.id, 'Fa0/8', re.id, 'Gi0/0'); M.ligar(r, re.id, 'Gi0/1', rp.id, 'Gi0/1'); M.ligar(r, rp.id, 'Gi0/0', sv.id, 'Fa0');
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}


// Projeto 7 (sub-redes): rede 192.168.10.0 dividida em blocos /26 (passo 64). Vendas .0/26 e Estoque .64/26.
export function redeSubredes(configurada = true, ajuste) {
    const r = M.novaRede();
    const sv = M.adicionarAparelho(r, 'switch', 130, 170); sv.nome = 'SW-Vendas';
    const se = M.adicionarAparelho(r, 'switch', 420, 170); se.nome = 'SW-Estoque';
    const ro = M.adicionarAparelho(r, 'roteador', 275, 330); ro.nome = 'R1';
    const host = (x, y, nome, sw, porta, ip, gw) => { const h = M.adicionarAparelho(r, 'pc', x, y); h.nome = nome; M.ligar(r, h.id, 'Fa0', sw.id, porta); if (configurada) { h.portas[0].ip = ip; h.portas[0].prefixo = 26; h.gateway = gw; } return h; };
    host(20, 30, 'Vendas1', sv, 'Fa0/1', '192.168.10.10', '192.168.10.1');
    host(190, 30, 'Vendas2', sv, 'Fa0/2', '192.168.10.11', '192.168.10.1');
    host(350, 30, 'Estoque1', se, 'Fa0/1', '192.168.10.70', '192.168.10.65');
    host(500, 30, 'Estoque2', se, 'Fa0/2', '192.168.10.71', '192.168.10.65');
    M.ligar(r, sv.id, 'Fa0/8', ro.id, 'Gi0/0'); M.ligar(r, se.id, 'Fa0/8', ro.id, 'Gi0/1');
    if (configurada) { ro.portas[0].ip = '192.168.10.1'; ro.portas[0].prefixo = 26; ro.portas[1].ip = '192.168.10.65'; ro.portas[1].prefixo = 26; }
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}


// Projeto 8 (diagnóstico): a rede do Projeto 3 com o Servidor da Matriz (192.168.10.10) fazendo DNS e DHCP,
// e relay no R-Filial. Todos os PCs usam esse servidor como DNS. opcoes: { notebook, helper, poolFilial }.
export function redeDiagnostico(opcoes = {}, ajuste) {
    const { notebook = false, helper = true, poolFilial = true } = opcoes;
    const r = redeDuasFiliais();
    const n = nome => r.aparelhos.find(a => a.nome === nome);
    ['M1', 'F1', 'F2'].forEach(x => { n(x).dns = '192.168.10.10'; });
    const sv = n('Servidor');
    sv.servicoDns = { ativo: true, registros: { 'www.matriz.local': '192.168.10.10' } };
    sv.servicoDhcp = { ativo: true, pools: [{ inicio: '192.168.10.100', fim: '192.168.10.150', prefixo: 24, gateway: '192.168.10.1', dns: '192.168.10.10' }], concessoes: {} };
    if (poolFilial) sv.servicoDhcp.pools.push({ inicio: '192.168.30.100', fim: '192.168.30.150', prefixo: 24, gateway: '192.168.30.1', dns: '192.168.10.10' });
    if (helper) n('R-Filial').portas[0].helper = '192.168.10.10';
    if (notebook) { const nb = M.adicionarAparelho(r, 'notebook', 495, 320); nb.nome = 'Note-Filial'; nb.dhcp = true; M.ligar(r, nb.id, 'Fa0', n('SW-Filial').id, 'Fa0/3'); }
    if (ajuste) ajuste(r, n);
    const nb = n('Note-Filial'); if (nb) M.obterIp(r, M.novoEstado(), nb.id);
    return r;
}


// Projeto 9 (portas e ACL): Escritório 192.168.10.0/24 (PC-Fin .11, PC-Visita .12) → R1 → Servidores 192.168.20.0/24 (Servidor .10).
// opcoes: { web, https, ssh } serviços escutando no Servidor.
export function redePortas(opcoes = {}, ajuste) {
    const { web = true, https = false, ssh = true } = opcoes;
    const r = M.novaRede();
    const se = M.adicionarAparelho(r, 'switch', 100, 200); se.nome = 'SW-Escritorio';
    const ss = M.adicionarAparelho(r, 'switch', 480, 200); ss.nome = 'SW-Servidores';
    const r1 = M.adicionarAparelho(r, 'roteador', 290, 330); r1.nome = 'R1';
    const host = (tipo, x, y, nome, ip, sw, porta, gw) => { const h = M.adicionarAparelho(r, tipo, x, y); h.nome = nome; h.portas[0].ip = ip; h.gateway = gw; M.ligar(r, h.id, 'Fa0', sw.id, porta); return h; };
    host('pc', 30, 50, 'PC-Fin', '192.168.10.11', se, 'Fa0/1', '192.168.10.1');
    host('pc', 180, 50, 'PC-Visita', '192.168.10.12', se, 'Fa0/2', '192.168.10.1');
    const sv = host('servidor', 480, 50, 'Servidor', '192.168.20.10', ss, 'Fa0/1', '192.168.20.1');
    sv.servicos = { web, https, ssh };
    r1.portas[0].ip = '192.168.10.1'; r1.portas[1].ip = '192.168.20.1';
    M.ligar(r, se.id, 'Fa0/8', r1.id, 'Gi0/0'); M.ligar(r, ss.id, 'Fa0/8', r1.id, 'Gi0/1');
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}

// Projeto 10: três switches em triângulo. MACs fixos: com prioridade padrão a raiz é o SW-B (menor MAC).
export function redeStp(opcoes = {}, ajuste) {
    const { stp = true } = opcoes;
    const r = M.novaRede();
    const sw = (nome, x, y, mac) => { const a = M.adicionarAparelho(r, 'switch', x, y); a.nome = nome; a.macBase = mac; a.stp = stp; return a; };
    const core = sw('SW-Core', 290, 90, '00:1A:2B:00:00:30'), A = sw('SW-A', 110, 300, '00:1A:2B:00:00:20'), B = sw('SW-B', 470, 300, '00:1A:2B:00:00:10');
    M.ligar(r, core.id, 'Fa0/1', A.id, 'Fa0/1'); M.ligar(r, core.id, 'Fa0/2', B.id, 'Fa0/1'); M.ligar(r, A.id, 'Fa0/2', B.id, 'Fa0/2');
    const host = (tipo, x, y, nome, ip, s) => { const h = M.adicionarAparelho(r, tipo, x, y); h.nome = nome; h.portas[0].ip = ip; M.ligar(r, h.id, 'Fa0', s.id, 'Fa0/3'); return h; };
    host('pc', 40, 450, 'PC1', '192.168.1.11', A); host('pc', 540, 450, 'PC2', '192.168.1.12', B); host('servidor', 470, 40, 'Servidor', '192.168.1.10', core);
    if (ajuste) ajuste(r, nome => r.aparelhos.find(a => a.nome === nome));
    return r;
}
// Dois switches com cabo duplicado (missão 58)
export function redeCaboDuplo() {
    const r = M.novaRede();
    const A = M.adicionarAparelho(r, 'switch', 150, 200); A.nome = 'SW-Sala1'; A.stp = false;
    const B = M.adicionarAparelho(r, 'switch', 430, 200); B.nome = 'SW-Sala2'; B.stp = false;
    M.ligar(r, A.id, 'Fa0/1', B.id, 'Fa0/1'); M.ligar(r, A.id, 'Fa0/2', B.id, 'Fa0/2');
    const host = (x, nome, ip, s) => { const h = M.adicionarAparelho(r, 'pc', x, 400); h.nome = nome; h.portas[0].ip = ip; M.ligar(r, h.id, 'Fa0', s.id, 'Fa0/3'); };
    host(100, 'PC1', '192.168.1.11', A); host(480, 'PC2', '192.168.1.12', B);
    return r;
}

// ---------- verificações ----------
const hosts = r => r.aparelhos.filter(a => M.TIPOS[a.tipo].host);
const ipDe = a => (a.portas[0] || {}).ip || '';
// Testa em silêncio, com tabelas novas (não mexe no que o aluno vê no terminal).
function conversam(r, a, b) {
    if (!ipDe(b)) return false;
    const res = M.ping(r, M.novoEstado(), a.id, ipDe(b), 2);
    return res.ok > 0;
}
export function todosConversam(r) {
    const hs = hosts(r); if (hs.length < 2) return false;
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) if (!conversam(r, hs[i], hs[j]) || !conversam(r, hs[j], hs[i])) return false;
    return true;
}
function linkEntreRoteadores(r) {
    for (const c of r.cabos) {
        const A = M.aparelho(r, c.a.id), B = M.aparelho(r, c.b.id);
        if (A && B && A.tipo === 'roteador' && B.tipo === 'roteador') return [M.porta(A, c.a.porta), M.porta(B, c.b.porta)];
    }
    return null;
}
function temRotaUtil(r, nomeRoteador, destino) {
    const ro = r.aparelhos.find(a => a.nome === nomeRoteador); if (!ro) return false;
    const rt = M.rotaPara(ro, destino);
    return !rt.erro && rt.tipo !== 'conectada';
}
const servidorDhcp = r => r.aparelhos.find(a => a.servicoDhcp);
const noPool = (r, ip) => { const sv = servidorDhcp(r); if (!sv || !ip) return false; const n = ipParaNumero(ip); return (sv.servicoDhcp.pools || []).some(pl => n >= ipParaNumero(pl.inicio) && n <= ipParaNumero(pl.fim)); };
const pegouDhcp = (r, nome) => { const h = r.aparelhos.find(a => a.nome === nome); return !!h && !!h.dhcp && noPool(r, ipDe(h)) && !/^169\.254\./.test(ipDe(h)); };
const portaSw = (r, nome) => { const sw = r.aparelhos.find(a => a.tipo === 'switch'); return sw ? M.porta(sw, nome) : null; };
const vlanDaPorta = (r, nome) => { const p = portaSw(r, nome); return p && p.modo !== 'trunk' ? (Number(p.vlan) || 1) : null; };
const conversa = (r, de, para) => { const a = r.aparelhos.find(x => x.nome === de), b = r.aparelhos.find(x => x.nome === para); return !!a && !!b && conversam(r, a, b); };
// Desafios de conta (previsão antes de ver): campos com a resposta certa. 'final' aceita só o último número (.64, 64 ou o IP inteiro).
const desafioFeito = (acoes, i) => !!(acoes.desafios && acoes.desafios[i]);
const portaDoLado = (r, ro, nomeSw) => ro.portas.find(p => { const c = M.caboDa(r, ro.id, p.nome); if (!c) return false; const viz = c.a.id === ro.id ? c.b.id : c.a.id; return M.aparelho(r, viz).nome === nomeSw; });
const noBloco = (p, rede, pre) => !!p && ipParaNumero(p.ip) !== null && p.prefixo === pre && (() => { const c = calcular(p.ip, pre); return c.rede === rede && !c.eRede && !c.eBroadcast; })();
const setorOk = (r, nomes, rede, pre, gw) => nomes.every(x => { const h = r.aparelhos.find(a => a.nome === x); return !!h && noBloco(h.portas[0], rede, pre) && h.gateway === gw; });
function contaMascara(pre) { const c = calcular('192.168.10.70', pre); return [{ rotulo: 'Rede', certo: c.rede, tipo: 'final' }, { rotulo: 'Broadcast', certo: c.broadcast, tipo: 'final' }, { rotulo: 'Hosts', certo: String(c.hosts), tipo: 'numero' }]; }
const pingDe = (ctx, filtro) => ctx.comandos.some(c => c.cmd === 'ping' && filtro(c));
const ap = (r, nome) => r.aparelhos.find(a => a.nome === nome);
const cmdDe = (ctx, nome, filtro, desde = 0) => { const a = ap(ctx.rede, nome); return !!a && ctx.comandos.slice(desde).some(c => c.de === a.id && filtro(c)); };
// Marca o momento (nº de comandos) em que um conserto foi feito, para exigir um teste DEPOIS dele.
const marcar = (ctx, chave, feito) => { if (feito && ctx.acoes[chave] == null) ctx.acoes[chave] = ctx.comandos.length; return feito; };
const depois = (ctx, chave) => ctx.acoes[chave] == null ? Infinity : ctx.acoes[chave];
const nomeDoIp = (r, ip) => (hosts(r).find(h => ipDe(h) === ip) || {}).nome;


// Projeto 9: testa uma conexão TCP em silêncio (tabelas novas). Estados: aberta, recusada, bloqueada, sem-volta, sem-resposta.
const SRV = '192.168.20.10';
const tcp = (r, de, porta) => { const a = ap(r, de); return a ? M.conectar(r, M.novoEstado(), a.id, SRV, porta).estado : null; };
const tcpDe = (ctx, nome, porta, estado) => cmdDe(ctx, nome, c => (c.cmd === 'telnet' || c.cmd === 'curl') && c.porta === porta && (!estado || c.estado === estado));

const G9 = 'Projeto 9 · Portas e firewall (TCP, UDP e ACL)';

// Projeto 10: STP
const G10 = 'Projeto 10 · STP e laços entre switches';
const pingOk = (r, de, ip) => { const a = ap(r, de); return !!a && M.ping(r, M.novoEstado(), a.id, ip, 1).ok === 1; };
const raizNome = r => { const st = M.calcularStp(r); const x = Object.values(st.porSwitch)[0]; return x ? x.raiz.nome : null; };
const papelDe = (r, sw, porta) => { const a = ap(r, sw); return a ? M.calcularStp(r).papel[`${a.id}|${porta}`] : null; };
const stpTodos = (r, nomes) => nomes.every(n => ap(r, n).stp !== false);

// ---------- as missões ----------
export const MISSOES = [
    {
        id: 'p0-primeiros-passos', grupo: 'Comece aqui', titulo: 'Primeiros passos na bancada', tipo: 'tutorial',
        historia: 'Um passo por vez: o cartão mostra o que fazer agora. Cada passo vira ✓ quando você consegue.',
        inicio: () => M.novaRede(),
        objetivos: [
            { fixo: true, texto: 'Ponha um PC na bancada', como: 'Na coluna da esquerda, clique em "PC".', ok: ({ rede }) => rede.aparelhos.some(a => a.tipo === 'pc') },
            { fixo: true, texto: 'Arraste o PC para outro lugar', como: 'Clique no PC e, sem soltar o botão, leve para outro ponto da área escura.', ok: ({ acoes }) => !!acoes.moveu },
            { fixo: true, texto: 'Ponha um switch', como: 'Clique em "Switch" na esquerda. Ele é o aparelho que liga vários PCs numa rede local.', ok: ({ rede }) => rede.aparelhos.some(a => a.tipo === 'switch') },
            { fixo: true, texto: 'Ligue o PC ao switch com um cabo', como: 'Clique em 🔌 Cabo (no alto) → clique no PC → escolha Fa0 → clique no switch → escolha Fa0/1.', ok: ({ rede }) => rede.cabos.length >= 1 },
            { fixo: true, texto: 'Ponha um segundo PC e ligue no switch também', como: 'Clique em "PC" de novo, depois 🔌 Cabo: PC2 Fa0 → switch Fa0/2.', ok: ({ rede }) => rede.aparelhos.filter(a => a.tipo === 'pc' && M.caboDa(rede, a.id, 'Fa0')).length >= 2 },
            { fixo: true, texto: 'Dê um IP a cada PC, na mesma rede', como: 'Clique no PC1. À direita, em IP digite 192.168.1.1 e em Máscara /24, e aperte Tab. No PC2: 192.168.1.2 e /24.', ok: ({ rede }) => { const ps = rede.aparelhos.filter(a => a.tipo === 'pc' && a.portas[0].ip); if (ps.length < 2) return false; const c = ps.map(p => calcular(p.portas[0].ip, p.portas[0].prefixo)); return c[0].rede === c[1].rede && ps[0].portas[0].ip !== ps[1].portas[0].ip; } },
            { fixo: true, texto: 'Faça um ping de um PC para o outro', como: 'Com o PC1 selecionado, clique no terminal (embaixo à direita), digite ping 192.168.1.2 e Enter. "Reply from" = chegou e voltou.', ok: ({ comandos }) => comandos.some(c => c.cmd === 'ping' && c.ok > 0) },
            { fixo: true, texto: 'Desligue uma porta e veja a luz ficar vermelha', como: 'Clique no switch. Na porta Fa0/2, desmarque "ligada". Repare na luz do cabo. Rode o ping de novo no PC1: agora falha.', ok: ({ rede }) => rede.aparelhos.some(a => a.portas.some(p => !p.ligada)) },
            { fixo: true, texto: 'Ligue a porta de volta', como: 'No switch, marque "ligada" de novo na Fa0/2. A luz volta a ficar verde.', ok: ({ rede, feitos }) => feitos.has(7) && rede.aparelhos.every(a => a.portas.every(p => p.ligada)) },
            { fixo: true, texto: 'Veja o pacote andar no modo Simulação', como: 'No alto, clique em "Simulação". Rode o ping no PC1 e use "Próximo ▶" no painel que aparece embaixo.', ok: ({ sim }) => sim.vistos.length >= 2 }
        ],
        dicas: [],
        pergunta: { texto: 'Para que serve o switch nessa rede?', opcoes: ['Liga os aparelhos da mesma rede local e entrega cada quadro na porta certa, pelo MAC', 'Dá IP automático para os PCs', 'Liga a rede à internet'], certa: 0,
            explicacao: 'Switch = camada 2: junta os aparelhos da rede local e aprende em que porta está cada MAC. IP automático é DHCP; sair para outra rede ou para a internet é papel do roteador.' }
    },
    {
        id: 'p1-montar', grupo: 'Projeto 1 · Escritório da Ana', titulo: 'Montar o escritório', tipo: 'montar',
        historia: 'A Ana abriu um escritório com 3 computadores e 1 impressora. Monte a rede local para que todos conversem entre si. Rede combinada: 192.168.10.0/24.',
        inicio: () => M.novaRede(),
        objetivos: [
            { texto: 'Ponha na bancada 1 switch, 3 PCs e 1 impressora', ok: ({ rede }) => { const n = t => rede.aparelhos.filter(a => a.tipo === t).length; return n('switch') >= 1 && n('pc') >= 3 && n('impressora') >= 1; } },
            { texto: 'Ligue cada PC e a impressora a uma porta do switch', ok: ({ rede }) => { const hs = hosts(rede); return hs.length >= 4 && hs.every(h => { const c = M.caboDa(rede, h.id, h.portas[0].nome); if (!c) return false; const outro = c.a.id === h.id ? c.b.id : c.a.id; return M.aparelho(rede, outro).tipo === 'switch'; }); } },
            { texto: 'Dê a cada um um IP da rede 192.168.10.0/24, sem repetir', ok: ({ rede }) => { const hs = hosts(rede); if (hs.length < 4) return false; const ips = hs.map(ipDe); if (new Set(ips).size !== ips.length) return false; return hs.every(h => { const p = h.portas[0]; if (ipParaNumero(p.ip) === null) return false; const c = calcular(p.ip, p.prefixo); return p.prefixo === 24 && c.rede === '192.168.10.0' && !c.eRede && !c.eBroadcast; }); } },
            { texto: 'Todos conversam com todos (o app testa por você)', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: ping de um PC para a impressora, com resposta', ok: ({ rede, comandos }) => pingDe({ comandos }, c => { const o = M.aparelho(rede, c.de), d = hosts(rede).find(h => ipDe(h) === c.alvo); return o && o.tipo === 'pc' && d && d.tipo === 'impressora' && c.ok > 0; }) }
        ],
        dicas: ['Clique nos aparelhos à esquerda para pôr na bancada. Depois use 🔌 Cabo: clique no PC, escolha Fa0, clique no switch e escolha uma porta livre.',
            'IPs sugeridos: PCs .11, .12 e .13; impressora .20. Máscara 255.255.255.0 (ou /24). Gateway em branco: ninguém sai da rede.',
            'Selecione um PC e digite no terminal: ping 192.168.10.20'],
        pergunta: { texto: 'Por que neste projeto o gateway pode ficar em branco?', opcoes: ['Porque o switch faz o papel de gateway', 'Porque todos estão na mesma rede, e gateway só serve para sair para outra rede', 'Porque a impressora não aceita gateway'], certa: 1,
            explicacao: 'Gateway é a porta de saída para outras redes. Com todos em 192.168.10.0/24, o PC entrega direto pelo switch. O switch não é gateway: ele não olha IP, só MAC.' }
    },
    {
        id: 'p1-chamado-outra-rede', grupo: 'Projeto 1 · Escritório da Ana', titulo: 'Chamado: o PC3 não fala com ninguém', tipo: 'chamado',
        historia: 'A Ana reclama: "o PC3 não imprime e não acha os colegas". Os cabos parecem bons. Investigue no terminal, ache a causa e conserte.',
        inicio: () => redeEscritorio((r, n) => { n('PC3').portas[0].ip = '192.168.20.13'; }),
        objetivos: [
            { texto: 'Investigue: rode ipconfig ou ping no PC3', ok: ({ rede, comandos }) => { const pc3 = rede.aparelhos.find(a => a.nome === 'PC3'); return !!pc3 && comandos.some(c => c.de === pc3.id && (c.cmd === 'ping' || c.cmd === 'ipconfig')); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: ping do PC3 para a impressora, com resposta', ok: ({ rede, comandos }) => { const pc3 = rede.aparelhos.find(a => a.nome === 'PC3'); return !!pc3 && pingDe({ comandos }, c => c.de === pc3.id && nomeDoIp(rede, c.alvo) === 'Impressora' && c.ok > 0); } }
        ],
        dicas: ['Compare o ipconfig do PC3 com o de um PC que funciona. Os três primeiros números batem?', 'Com máscara /24, só o último número pode mudar. 192.168.20.x é outra rede.'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['Cabo do PC3 com defeito', 'O PC3 estava em outra rede (192.168.20.x) e, sem gateway, não tinha como sair', 'O switch não sabia o MAC do PC3'], certa: 1,
            explicacao: 'O PC faz a conta com a máscara: 192.168.20.13/24 é a rede 192.168.20.0, diferente de 192.168.10.0. Para ele, todos os colegas estão "fora", e sem gateway o ping nem sai (General failure). O cabo estava com luz verde: o problema era de camada 3.' }
    },
    {
        id: 'p1-chamado-mascara', grupo: 'Projeto 1 · Escritório da Ana', titulo: 'Chamado: o PC2 fala com uns e não com outros', tipo: 'chamado',
        historia: 'O PC2 (192.168.10.14) acessa o PC3, mas não acha o PC1 nem a impressora. E o PC1 também não consegue falar com o PC2. O IP do PC2 é válido. Descubra o que mais pode estar errado.',
        inicio: () => redeEscritorio((r, n) => { n('PC2').portas[0].ip = '192.168.10.14'; n('PC2').portas[0].prefixo = 30; }),
        objetivos: [
            { texto: 'Investigue: rode um ping a partir do PC2', ok: ({ rede, comandos }) => { const pc2 = rede.aparelhos.find(a => a.nome === 'PC2'); return !!pc2 && pingDe({ comandos }, c => c.de === pc2.id); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: ping do PC1 para o PC2, com resposta', ok: ({ rede, comandos }) => { const pc1 = rede.aparelhos.find(a => a.nome === 'PC1'); return !!pc1 && pingDe({ comandos }, c => c.de === pc1.id && nomeDoIp(rede, c.alvo) === 'PC2' && c.ok > 0); } }
        ],
        dicas: ['Selecione o PC2 e olhe a linha "Rede ... · broadcast ..." no painel. Quantos hosts cabem?', 'Com /30 (255.255.255.252), a rede do PC2 vai de .12 a .15. O .13 está dentro; o .11 e o .20 estão fora.'],
        pergunta: { texto: 'Por que o ping do PC1 para o PC2 falhava, se o PC1 estava certo?', opcoes: ['O pedido chegava, mas o PC2 achava que o PC1 era de outra rede e não sabia responder', 'O PC1 bloqueava o PC2', 'O switch só deixa passar redes /24'], certa: 0,
            explicacao: 'A comunicação depende da conta dos dois lados. O PC1 (/24) vê o PC2 na mesma rede e manda. O PC2 (/30) olha o .11, conclui que está fora e, sem gateway, não responde. Máscara errada em um lado só dá esse sintoma "meio funciona".' }
    },
    {
        id: 'p1-chamado-porta', grupo: 'Projeto 1 · Escritório da Ana', titulo: 'Chamado: o PC3 sumiu da rede', tipo: 'chamado',
        historia: 'Ontem tudo funcionava. Hoje o PC3 não responde a ninguém. Ninguém mexeu no IP dele. Investigue e conserte.',
        inicio: () => redeEscritorio((r, n) => { M.porta(n('SW-Escritorio'), 'Fa0/3').ligada = false; }),
        objetivos: [
            { texto: 'Investigue: ping para o PC3 ou tabela MAC do switch', ok: ({ comandos }) => comandos.some(c => (c.cmd === 'ping' && c.alvo === '192.168.10.13') || c.cmd === 'show-mac') },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Antes de olhar IP, olhe as luzes nos cabos. Verde = enlace ativo; vermelho = porta parada.', 'Selecione o switch: a porta Fa0/3 está "desligada (shutdown)". Marque "ligada" (no Packet Tracer: no shutdown).'],
        pergunta: { texto: 'Em que camada estava o problema?', opcoes: ['Camada 3: IP errado', 'Camada 1/2: a porta do switch estava desligada (shutdown)', 'Camada 7: a impressora travou'], certa: 1,
            explicacao: 'O IP estava certo; o que parou foi o enlace. Porta em shutdown não passa nada, e o cabo fica vermelho. Regra prática: olhe o cabo primeiro. Verde e não funciona → procure em IP e máscara; vermelho → físico/enlace.' }
    },
    {
        id: 'p1-por-dentro', grupo: 'Projeto 1 · Escritório da Ana', titulo: 'Ver por dentro: ARP e ICMP', tipo: 'simulacao',
        historia: 'Agora a rede funciona. Vamos ver em câmera lenta o que acontece num ping: quem pergunta, quem responde e por onde o switch manda cada quadro.',
        inicio: () => redeEscritorio(),
        objetivos: [
            { texto: 'Troque o modo para Simulação (botão no alto)', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No PC1, rode: ping 192.168.10.20', ok: ({ rede, comandos }) => { const pc1 = rede.aparelhos.find(a => a.nome === 'PC1'); return !!pc1 && pingDe({ comandos }, c => c.de === pc1.id && c.alvo === '192.168.10.20'); } },
            { texto: 'Avance até ver a resposta ARP da impressora', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'resposta') },
            { texto: 'Avance até o ICMP (o ping) chegar à impressora', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ICMP' && e.para === 'Impressora') }
        ],
        dicas: ['Use "Próximo ▶" para andar um passo por vez e leia o quadro acima da lista.', 'Repare: o primeiro ARP vai para FF:FF:FF:FF:FF:FF (todos). A resposta volta só para o PC1.'],
        pergunta: { texto: 'Por que o primeiro quadro do ping é um ARP em broadcast?', opcoes: ['Porque o PC1 sabia o IP da impressora, mas não o MAC, e precisa do MAC para montar o quadro Ethernet', 'Porque o switch exige um broadcast antes de cada ping', 'Porque o ICMP só funciona em broadcast'], certa: 0,
            explicacao: 'Na rede local, a entrega é por MAC (camada 2). O ARP traduz IP → MAC: "quem tem o 192.168.10.20?" vai para todos, e só a dona do IP responde. Depois disso o PC guarda na tabela ARP (veja com arp -a) e não precisa perguntar de novo.' }
    },

    {
        id: 'p2-ligar', grupo: 'Projeto 2 · Dois setores e um roteador', titulo: 'Ligar o Administrativo ao Financeiro', tipo: 'montar',
        historia: 'A empresa cresceu: o Administrativo usa 192.168.10.0/24 e o Financeiro 192.168.20.0/24. Cada setor já funciona sozinho. Ponha um roteador entre os dois para que todos conversem.',
        inicio: () => redeDoisSetores(false),
        objetivos: [
            { texto: 'Ponha um roteador e ligue uma porta em cada switch', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.tipo === 'roteador'); if (!ro) return false; const viz = ro.portas.map(p => M.caboDa(rede, ro.id, p.nome)).filter(Boolean).map(c => (c.a.id === ro.id ? c.b.id : c.a.id)); const nomes = viz.map(id => M.aparelho(rede, id).nome); return nomes.includes('SW-Adm') && nomes.includes('SW-Fin'); } },
            { texto: 'Dê ao roteador um IP em cada rede (uma porta para cada setor)', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.tipo === 'roteador'); if (!ro) return false; const redes = ro.portas.filter(p => p.ip).map(p => { const c = calcular(p.ip, p.prefixo); return c.erro ? '' : `${c.rede}/${p.prefixo}`; }); return redes.includes('192.168.10.0/24') && redes.includes('192.168.20.0/24'); } },
            { texto: 'Configure o gateway padrão de cada PC e do servidor', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.tipo === 'roteador'); if (!ro) return false; const ipsRo = ro.portas.map(p => p.ip).filter(Boolean); return hosts(rede).every(h => ipsRo.includes(h.gateway) && calcular(h.gateway, h.portas[0].prefixo).rede === calcular(ipDe(h), h.portas[0].prefixo).rede); } },
            { texto: 'Todos conversam com todos, nos dois setores', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: tracert do Adm1 para o Servidor', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Adm1'); return !!a && comandos.some(c => c.cmd === 'tracert' && c.de === a.id && c.alvo === '192.168.20.10'); } }
        ],
        dicas: ['Ponha um Roteador e use 🔌 Cabo: SW-Adm (porta livre) → roteador Gi0/0; SW-Fin → roteador Gi0/1.',
            'Selecione o roteador: Gi0/0 = 192.168.10.1 /24 e Gi0/1 = 192.168.20.1 /24. Cada porta do roteador fica numa rede.',
            'Gateway de cada aparelho = IP do roteador na rede DELE. Adm1 e Adm2: 192.168.10.1. Fin1 e Servidor: 192.168.20.1.'],
        pergunta: { texto: 'Por que agora o gateway não pode ficar em branco?', opcoes: ['Porque o switch só funciona com gateway', 'Porque o destino está em outra rede, e o PC entrega para o gateway (o roteador) levar até lá', 'Porque o servidor exige gateway para responder ping'], certa: 1,
            explicacao: 'O PC faz a conta com a máscara: se o destino é de outra rede, ele não entrega direto; manda para o gateway. O roteador tem uma perna em cada rede e repassa. Sem gateway: "General failure".' }
    },
    {
        id: 'p2-chamado-gateway', grupo: 'Projeto 2 · Dois setores e um roteador', titulo: 'Chamado: o Fin1 só fala com o próprio setor', tipo: 'chamado',
        historia: 'O Fin1 acessa o Servidor normalmente, mas não alcança ninguém do Administrativo. O resto da empresa funciona. Descubra por quê.',
        inicio: () => redeDoisSetores(true, (r, n) => { n('Fin1').gateway = '192.168.20.254'; }),
        objetivos: [
            { texto: 'Investigue no Fin1 (ipconfig, ping ou tracert)', ok: ({ rede, comandos }) => { const f = rede.aparelhos.find(a => a.nome === 'Fin1'); return !!f && comandos.some(c => c.de === f.id && ['ipconfig', 'ping', 'tracert'].includes(c.cmd)); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: ping do Fin1 para o Adm1, com resposta', ok: ({ rede, comandos }) => { const f = rede.aparelhos.find(a => a.nome === 'Fin1'); return !!f && comandos.some(c => c.cmd === 'ping' && c.de === f.id && c.alvo === '192.168.10.11' && c.ok > 0); } }
        ],
        dicas: ['Dentro do setor funciona, fora não. Quem leva o pacote para fora?', 'Compare o "Default Gateway" do ipconfig do Fin1 com o IP do roteador na porta Gi0/1.'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['Máscara errada no Fin1', 'Gateway apontando para um IP que não existe (192.168.20.254)', 'Porta do roteador desligada'], certa: 1,
            explicacao: 'Para o mesmo setor o PC entrega direto e nem usa o gateway; por isso funcionava. Para fora, o Fin1 pergunta via ARP "quem é 192.168.20.254?" e ninguém responde: Request timed out. Sintoma típico de gateway errado: local ok, fora não.' }
    },
    {
        id: 'p2-chamado-volta', grupo: 'Projeto 2 · Dois setores e um roteador', titulo: 'Chamado: o Servidor recebe, mas não responde', tipo: 'chamado',
        historia: 'O pessoal do Administrativo não alcança o Servidor. No Financeiro, o Fin1 usa o Servidor normalmente. O roteador parece bem. Investigue.',
        inicio: () => redeDoisSetores(true, (r, n) => { n('Servidor').gateway = ''; }),
        objetivos: [
            { texto: 'Investigue com ping do Adm1 para o Servidor', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Adm1'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id && c.alvo === '192.168.20.10'); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Leia a linha "Por quê:" do ping. O pedido chegou ao Servidor?', 'Para responder ao Adm1, o Servidor também precisa sair da rede dele. Olhe o gateway do Servidor.'],
        pergunta: { texto: 'Por que o ping falhava se o pedido chegava ao Servidor?', opcoes: ['A resposta precisa fazer o caminho de volta, e o Servidor sem gateway não sabia sair da rede dele', 'O roteador bloqueia respostas', 'O Servidor estava desligado'], certa: 0,
            explicacao: 'Ping é ida e volta. A ida usou o gateway do Adm1; a volta depende do gateway do Servidor. Sem ele, a resposta para 192.168.10.11 (outra rede) não sai. Lição: em comunicação entre redes, confira os dois lados.' }
    },
    {
        id: 'p2-chamado-roteador', grupo: 'Projeto 2 · Dois setores e um roteador', titulo: 'Chamado: ninguém do Financeiro sai do setor', tipo: 'chamado',
        historia: 'Depois de uma "manutenção" no roteador, ninguém do Financeiro alcança o Administrativo, e o Administrativo também não alcança o Financeiro. Dentro de cada setor, tudo normal. Os cabos estão verdes.',
        inicio: () => redeDoisSetores(true, (r, n) => { n('R1').portas[1].ip = '192.168.21.1'; }),
        objetivos: [
            { texto: 'Investigue no roteador: show ip interface brief ou show ip route', ok: ({ rede, comandos }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); return !!ro && comandos.some(c => c.de === ro.id && c.cmd === 'show'); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Cabos verdes descartam o físico. Selecione o R1 e rode show ip interface brief.', 'A porta do Financeiro (Gi0/1) precisa ter um IP da rede 192.168.20.0/24, o mesmo que os PCs usam como gateway.'],
        pergunta: { texto: 'Qual era o problema?', opcoes: ['A porta Gi0/1 do roteador estava em outra rede (192.168.21.1), então o gateway 192.168.20.1 não existia mais', 'Faltava uma rota estática para 192.168.20.0', 'O switch do Financeiro estava em shutdown'], certa: 0,
            explicacao: 'O roteador só conhece de cara as redes das suas portas (rotas "C - connected" no show ip route). Com 192.168.21.1, ele deixou de estar na rede do Financeiro, e o gateway 192.168.20.1 sumiu. Não falta rota estática: as duas redes são diretamente conectadas.' }
    },
    {
        id: 'p2-por-dentro', grupo: 'Projeto 2 · Dois setores e um roteador', titulo: 'Ver por dentro: o pacote atravessa o roteador', tipo: 'simulacao',
        historia: 'Com tudo funcionando, veja o que muda quando o destino está em outra rede: a quem o PC pergunta o MAC, e o que acontece com o TTL.',
        inicio: () => redeDoisSetores(true),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No Adm1, rode: ping 192.168.20.10', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Adm1'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id && c.alvo === '192.168.20.10'); } },
            { texto: 'Veja o ARP do Adm1 perguntando pelo gateway (192.168.10.1), não pelo Servidor', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'pedido' && e.alvoIp === '192.168.10.1') },
            { texto: 'Veja o ICMP chegar ao Servidor com TTL 127', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ICMP' && e.para === 'Servidor' && e.ttl === 127) }
        ],
        dicas: ['Avance com "Próximo ▶" e leia o quadro de cada passo: o alvo do ARP e o TTL.', 'São dois ARP: um no Administrativo (Adm1 → gateway) e outro no Financeiro (R1 → Servidor).'],
        pergunta: { texto: 'Por que o TTL chegou 127 e não 128?', opcoes: ['Cada roteador no caminho diminui o TTL em 1; aqui houve um roteador', 'O switch diminui o TTL', 'O Servidor diminui antes de ler'], certa: 0,
            explicacao: 'TTL (time to live) cai 1 a cada roteador. Serve para um pacote não rodar para sempre num laço: chegou a 0, é descartado. Switch não mexe no TTL: ele nem olha o IP. É por isso que o tracert consegue listar os saltos.' }
    },
    {
        id: 'p3-ligar', grupo: 'Projeto 3 · Matriz e Filial (rotas estáticas)', titulo: 'Ligar a Matriz à Filial', tipo: 'montar',
        historia: 'A empresa abriu uma filial em outra cidade. Cada lado tem sua rede e seu roteador (Matriz 192.168.10.0/24, Filial 192.168.30.0/24). Ligue os dois roteadores por um link 10.0.0.0/30 e ensine a cada um o caminho para a rede do outro.',
        inicio: () => redeDuasFiliais({ link: false, rotas: false }),
        objetivos: [
            { texto: 'Ligue um cabo entre os dois roteadores', ok: ({ rede }) => !!linkEntreRoteadores(rede) },
            { texto: 'Dê às duas pontas do link IPs da mesma rede /30', ok: ({ rede }) => { const l = linkEntreRoteadores(rede); if (!l) return false; const [pa, pb] = l; if (!pa.ip || !pb.ip || pa.ip === pb.ip || pa.prefixo !== 30 || pb.prefixo !== 30) return false; const ca = calcular(pa.ip, 30), cb = calcular(pb.ip, 30); return ca.rede === cb.rede && !ca.eRede && !ca.eBroadcast && !cb.eRede && !cb.eBroadcast; } },
            // v250 (relato do Nathan, 01/12): aceitava só destino 10.x; agora vale o IP da OUTRA ponta do link, qualquer /30
            { texto: 'Prove que os roteadores se enxergam: ping de um roteador para o outro', ok: ({ rede, comandos }) => { const l = linkEntreRoteadores(rede); if (!l) return false; const ips = l.map(p => p.ip).filter(Boolean); return comandos.some(c => { const de = M.aparelho(rede, c.de); return c.cmd === 'ping' && c.ok > 0 && !!de && de.tipo === 'roteador' && ips.includes(c.alvo) && !(de.portas || []).some(p => p.ip === c.alvo); }); } },
            { texto: 'R-Matriz: rota para 192.168.30.0/24', ok: ({ rede }) => temRotaUtil(rede, 'R-Matriz', '192.168.30.11') },
            { texto: 'R-Filial: rota para 192.168.10.0/24', ok: ({ rede }) => temRotaUtil(rede, 'R-Filial', '192.168.10.11') },
            { texto: 'Todos conversam com todos, nas duas cidades', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: tracert do M1 para o F1 (3 saltos)', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'M1'); return !!a && comandos.some(c => c.cmd === 'tracert' && c.de === a.id && c.alvo === '192.168.30.11'); } }
        ],
        dicas: ['🔌 Cabo: R-Matriz Gi0/1 → R-Filial Gi0/1 (o app escolhe cabo cruzado: mesmo tipo de aparelho nas duas pontas). Depois, no R-Matriz, Gi0/1 = 10.0.0.1 /30; no R-Filial, Gi0/1 = 10.0.0.2 /30 (ou outra /30 que você escolher, desde que as duas pontas fiquem na mesma rede).',
            'Teste o link antes das rotas: selecione o R-Matriz e rode ping no IP da outra ponta (ex.: 10.0.0.2). Se falhar aqui, rota nenhuma vai resolver.',
            'Rotas: no R-Matriz, rede 192.168.30.0, máscara /24, próximo salto 10.0.0.2. No R-Filial, rede 192.168.10.0, /24, próximo salto 10.0.0.1. (No Cisco: ip route 192.168.30.0 255.255.255.0 10.0.0.2)'],
        pergunta: { texto: 'Por que usar máscara /30 no link entre os roteadores?', opcoes: ['Porque /30 tem só 2 IPs utilizáveis: exatamente um para cada roteador, sem desperdício', 'Porque roteadores só aceitam /30', 'Porque /30 deixa o link mais rápido'], certa: 0,
            explicacao: '/30 = 4 endereços: rede (10.0.0.0), dois utilizáveis (.1 e .2) e broadcast (.3). Um link ponto a ponto só tem duas pontas, então /30 é o tamanho certo. Cai muito em prova junto com a conta de hosts: 2^(32−30) − 2 = 2.' }
    },
    {
        id: 'p3-chamado-volta', grupo: 'Projeto 3 · Matriz e Filial (rotas estáticas)', titulo: 'Chamado: a rota está lá, mas não funciona', tipo: 'chamado',
        historia: 'O técnico configurou a rota para a Filial no R-Matriz e jura que está certa (e está). Mesmo assim, o M1 não alcança o F1, e o pessoal da Filial também não alcança a Matriz. O link entre os roteadores responde ping.',
        inicio: () => redeDuasFiliais({}, (r, n) => { n('R-Filial').rotas = []; }),
        objetivos: [
            { texto: 'Investigue: ping do M1 para o F1 e show ip route nos roteadores', ok: ({ rede, comandos }) => comandos.some(c => c.cmd === 'show' && (M.aparelho(rede, c.de) || {}).tipo === 'roteador') },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Leia o "Por quê:" do ping do M1. O pedido chegou ao F1?', 'Compare o show ip route dos dois roteadores. Cada um precisa conhecer a rede do OUTRO lado.'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['Faltava a rota de volta no R-Filial (para 192.168.10.0/24)', 'A rota do R-Matriz estava errada', 'O link /30 estava com máscara errada'], certa: 0,
            explicacao: 'Roteamento é de mão dupla: a ida usa a tabela do R-Matriz, a volta usa a do R-Filial. Sem a rota de volta, a resposta morre no R-Filial e o M1 só vê "Request timed out". Sintoma clássico: o pedido chega, a resposta não volta.' }
    },
    {
        id: 'p3-chamado-digitacao', grupo: 'Projeto 3 · Matriz e Filial (rotas estáticas)', titulo: 'Chamado: depois da alteração, a Filial sumiu', tipo: 'chamado',
        historia: 'Ontem à noite alguém "revisou" as rotas do R-Matriz. Hoje a Matriz não alcança a Filial, e o ping mostra uma mensagem diferente de antes. O R-Filial não foi mexido.',
        inicio: () => redeDuasFiliais({}, (r, n) => { n('R-Matriz').rotas = [{ rede: '192.168.3.0', prefixo: 24, proximo: '10.0.0.2' }]; }),
        objetivos: [
            { texto: 'Investigue: show ip route no R-Matriz', ok: ({ rede, comandos }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Matriz'); return !!ro && comandos.some(c => c.de === ro.id && c.cmd === 'show'); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: ping do M1 para o F2, com resposta', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'M1'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id && c.alvo === '192.168.30.12' && c.ok > 0); } }
        ],
        dicas: ['"Destination host unreachable" vindo de 192.168.10.1 quer dizer: o próprio R-Matriz não sabe chegar lá.', 'Leia a rota S com calma, número por número, e compare com a rede da Filial. Remova a errada (✕) e crie a certa.'],
        pergunta: { texto: 'Por que a mensagem foi "Destination host unreachable" e não "Request timed out"?', opcoes: ['Porque o R-Matriz, na ida, não achou rota e avisou o M1 de volta', 'Porque o F1 estava desligado', 'Porque a máscara do M1 estava errada'], certa: 0,
            explicacao: 'O roteador compara o destino (192.168.30.x) com cada rota. 192.168.3.0/24 não casa, e não há rota padrão: ele descarta e avisa a origem ("unreachable"). Regra prática: unreachable = algum roteador na ida não tem rota; timed out = o pacote (ou a resposta) sumiu sem aviso.' }
    },
    {
        id: 'p3-rota-padrao', grupo: 'Projeto 3 · Matriz e Filial (rotas estáticas)', titulo: 'Simplificar a Filial com rota padrão', tipo: 'montar',
        historia: 'A Filial só tem uma saída: o link para a Matriz. Em vez de uma rota para cada rede da empresa, deixe no R-Filial apenas uma rota padrão. Tudo precisa continuar funcionando.',
        inicio: () => redeDuasFiliais(),
        objetivos: [
            { texto: 'R-Filial com rota padrão 0.0.0.0/0 apontando para o R-Matriz', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Filial'); return !!ro && (ro.rotas || []).some(r => r.prefixo === 0 && r.proximo === '10.0.0.1'); } },
            { texto: 'R-Filial sem nenhuma outra rota estática', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Filial'); return !!ro && (ro.rotas || []).length > 0 && ro.rotas.every(r => r.prefixo === 0); } },
            { texto: 'Todos continuam conversando com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Confira no R-Filial: show ip route (procure o S*)', ok: ({ rede, comandos }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Filial'); return !!ro && comandos.some(c => c.de === ro.id && c.cmd === 'show' && c.alvo === 'ip'); } }
        ],
        dicas: ['Selecione o R-Filial. Em "Rotas estáticas", crie: rede 0.0.0.0, máscara /0, próximo salto 10.0.0.1. (No Cisco: ip route 0.0.0.0 0.0.0.0 10.0.0.1)', 'Depois remova (✕) a rota para 192.168.10.0/24 e teste de novo.'],
        pergunta: { texto: 'Quando a rota padrão é a melhor escolha?', opcoes: ['Quando a rede tem uma única saída (rede "stub"): tudo que não é local vai pelo mesmo caminho', 'Sempre, em todos os roteadores, porque é mais rápida', 'Só quando não há switch'], certa: 0,
            explicacao: '0.0.0.0/0 casa com qualquer destino, mas é a menos específica: só é usada se nenhuma outra rota servir. Numa filial com uma única saída, uma linha resolve tudo. No Cisco ela aparece como S* e é o "gateway of last resort".' }
    },
    {
        id: 'p3-por-dentro', grupo: 'Projeto 3 · Matriz e Filial (rotas estáticas)', titulo: 'Ver por dentro: dois roteadores no caminho', tipo: 'simulacao',
        historia: 'Acompanhe um ping da Matriz até a Filial. Repare quantas vezes aparece ARP (um em cada trecho) e o que acontece com o TTL a cada roteador.',
        inicio: () => redeDuasFiliais(),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No M1, rode: ping 192.168.30.11', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'M1'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id && c.alvo === '192.168.30.11'); } },
            { texto: 'Veja o ARP no link: R-Matriz perguntando por 10.0.0.2', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'pedido' && e.alvoIp === '10.0.0.2') },
            { texto: 'Veja o ICMP chegar ao F1 com TTL 126', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ICMP' && e.para === 'F1' && e.ttl === 126) }
        ],
        dicas: ['Use "Próximo ▶" e leia a linha de camada 3 de cada passo: o TTL vai caindo.', 'São três trechos de rede (Matriz, link, Filial), e cada trecho tem seu próprio ARP: o MAC muda a cada salto, o IP de origem e destino não.'],
        pergunta: { texto: 'Ao atravessar os dois roteadores, o que muda no pacote?', opcoes: ['Os MACs mudam a cada trecho e o TTL cai 1 por roteador; os IPs de origem e destino continuam os mesmos', 'Os IPs mudam a cada roteador e os MACs continuam', 'Nada muda: o pacote é igual do início ao fim'], certa: 0,
            explicacao: 'IP = endereço fim a fim (quem mandou e quem vai receber). MAC = endereço do trecho atual (de quem para quem neste cabo). Cada roteador monta um quadro novo com MACs novos e diminui o TTL: 128 → 127 → 126.' }
    },
    {
        id: 'p4-montar', grupo: 'Projeto 4 · DHCP (IP automático)', titulo: 'Ligar o DHCP no escritório', tipo: 'montar',
        historia: 'A Ana cansou de configurar IP na mão em cada PC. O servidor (192.168.10.5) vai emprestar os IPs automaticamente. A impressora (.20) e o servidor continuam com IP fixo.',
        inicio: () => redeDhcp({ servico: false, pool: null, pcsDhcp: false }),
        objetivos: [
            { texto: 'No Servidor: serviço DHCP ligado, com um pool da rede 192.168.10.0/24', ok: ({ rede }) => { const sv = servidorDhcp(rede); return !!sv && sv.servicoDhcp.ativo && sv.servicoDhcp.pools.some(pl => calcular(pl.inicio, pl.prefixo).rede === '192.168.10.0' && pl.prefixo === 24); } },
            { texto: 'O pool não pode incluir os IPs fixos (servidor .5 e impressora .20)', ok: ({ rede }) => { const sv = servidorDhcp(rede); if (!sv || !sv.servicoDhcp.pools.length) return false; return sv.servicoDhcp.pools.every(pl => ['192.168.10.5', '192.168.10.20'].every(ip => { const x = ipParaNumero(ip); return x < ipParaNumero(pl.inicio) || x > ipParaNumero(pl.fim); })); } },
            { texto: 'PC1, PC2 e PC3 em DHCP, cada um com um IP do pool', ok: ({ rede }) => ['PC1', 'PC2', 'PC3'].every(x => pegouDhcp(rede, x)) },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Confira no terminal de um PC: ipconfig (procure "DHCP Enabled")', ok: ({ rede, comandos }) => comandos.some(c => c.cmd === 'ipconfig' && (M.aparelho(rede, c.de) || {}).dhcp) }
        ],
        dicas: ['Selecione o Servidor. Em "Serviço DHCP", marque ligado e crie um pool: primeiro IP 192.168.10.100, último 192.168.10.150, máscara /24. Gateway pode ficar vazio (rede sem saída).',
            'Em cada PC, clique em "DHCP" no topo do painel. O PC pede o IP na hora.',
            'Se um PC ficar com 169.254.x.x, o pedido não foi atendido: confira se o serviço está ligado e clique em "Pedir IP de novo".'],
        pergunta: { texto: 'Por que o primeiro pedido do PC (DHCP Discover) vai em broadcast?', opcoes: ['Porque o PC ainda não tem IP e não sabe qual é o IP do servidor: grita para a rede toda', 'Porque o switch exige broadcast', 'Porque o servidor só escuta broadcast por segurança'], certa: 0,
            explicacao: 'Sem IP (origem 0.0.0.0) e sem saber quem é o servidor, o PC manda para 255.255.255.255 e MAC FF:FF:FF:FF:FF:FF. Todo mundo da rede local recebe; só o servidor DHCP responde. São 4 mensagens: Discover, Offer, Request, Ack (DORA).' }
    },
    {
        id: 'p4-chamado-apipa', grupo: 'Projeto 4 · DHCP (IP automático)', titulo: 'Chamado: o notebook novo ficou com 169.254', tipo: 'chamado',
        historia: 'Chegou o notebook da Ana. Ela ligou no cabo e ele ficou com um IP 169.254.x.x e não acessa nada. Os PCs antigos continuam funcionando normalmente.',
        inicio: () => redeDhcp({ notebook: true }, (r, n, fase) => { if (fase === 'depois') n('Servidor').servicoDhcp.ativo = false; }),
        objetivos: [
            { texto: 'Investigue: ipconfig no Note-Ana', ok: ({ rede, comandos }) => { const nb = rede.aparelhos.find(a => a.nome === 'Note-Ana'); return !!nb && comandos.some(c => c.de === nb.id && c.cmd === 'ipconfig'); } },
            { texto: 'O Note-Ana recebe um IP do pool', ok: ({ rede }) => pegouDhcp(rede, 'Note-Ana') },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['169.254.x.x não vem de servidor nenhum: o próprio Windows inventa quando o DHCP não responde (APIPA).', 'Os PCs antigos ainda estão com o IP emprestado de antes. Olhe o painel do Servidor: o serviço está ligado? Depois, no notebook, "Pedir IP de novo" (ipconfig /renew).'],
        pergunta: { texto: 'O que um IP 169.254.x.x indica?', opcoes: ['Que o aparelho está em DHCP, mas nenhum servidor DHCP respondeu (APIPA)', 'Que o servidor DHCP deu um IP de outra rede', 'Que o aparelho está com IP fixo errado'], certa: 0,
            explicacao: 'APIPA (Automatic Private IP Addressing): sem resposta do DHCP, o Windows se dá um 169.254.x.x/16. Com isso ele só fala com outros aparelhos na mesma situação. Em prova: viu 169.254, pense "DHCP não respondeu".' }
    },
    {
        id: 'p4-chamado-pool', grupo: 'Projeto 4 · DHCP (IP automático)', titulo: 'Chamado: o DHCP está ligado, mas o notebook não pega IP', tipo: 'chamado',
        historia: 'Desta vez o serviço DHCP está ligado (confira!). Os três PCs pegaram IP sem problema. O notebook novo, não: 169.254 de novo.',
        inicio: () => redeDhcp({ notebook: true, pool: ['192.168.10.100', '192.168.10.102'] }),
        objetivos: [
            { texto: 'Investigue: olhe o pool e as concessões no Servidor', ok: ({ rede, comandos }) => { const nb = rede.aparelhos.find(a => a.nome === 'Note-Ana'); return !!nb && comandos.some(c => c.de === nb.id && (c.cmd === 'ipconfig' || c.cmd === 'dhcp')); } },
            { texto: 'O Note-Ana recebe um IP do pool', ok: ({ rede }) => pegouDhcp(rede, 'Note-Ana') },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Conte: quantos IPs cabem de .100 a .102? Quantos já estão em "Concessões"?', 'Remova o pool (✕) e crie um maior, por exemplo .100 a .150. Depois, no notebook, "Pedir IP de novo".'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['O pool tinha só 3 IPs e todos já estavam emprestados (pool esgotado)', 'O notebook não aceita DHCP', 'O cabo do notebook estava cruzado'], certa: 0,
            explicacao: 'O servidor só empresta o que está no pool. Com .100 a .102 cabem 3 aparelhos; o quarto fica sem resposta e cai no APIPA. Na vida real: dimensione o pool para o número de aparelhos (com folga) e lembre que celulares e visitantes também pedem IP.' }
    },
    {
        id: 'p4-relay', grupo: 'Projeto 4 · DHCP (IP automático)', titulo: 'Um servidor DHCP para os dois setores (relay)', tipo: 'montar',
        historia: 'Na rede do Projeto 2, o servidor DHCP fica no Financeiro e já atende o Fin1. O pessoal do Administrativo também está em DHCP, mas ficou com 169.254. Faça o mesmo servidor atender os dois setores.',
        inicio: () => redeDhcpSetores(),
        objetivos: [
            { texto: 'No Servidor: um pool para a rede 192.168.10.0/24 com gateway 192.168.10.1', ok: ({ rede }) => { const sv = servidorDhcp(rede); return !!sv && sv.servicoDhcp.pools.some(pl => calcular(pl.inicio, pl.prefixo).rede === '192.168.10.0' && pl.gateway === '192.168.10.1'); } },
            { texto: 'No R1, porta do Administrativo (Gi0/0): ip helper-address 192.168.20.10', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); return !!ro && ro.portas[0].helper === '192.168.20.10'; } },
            { texto: 'Adm1 e Adm2 recebem IP pelo DHCP', ok: ({ rede }) => pegouDhcp(rede, 'Adm1') && pegouDhcp(rede, 'Adm2') },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['O Discover é broadcast, e roteador não repassa broadcast. Por isso o pedido do Adm1 morre no R1.', 'Selecione o R1. Na porta Gi0/0 (lado do Administrativo), preencha "ip helper-address" com 192.168.20.10. No Cisco: interface g0/0 → ip helper-address 192.168.20.10.', 'O servidor também precisa de um pool para o Administrativo: .10.100 a .10.150, /24, gateway 192.168.10.1. Depois, em Adm1 e Adm2, "Pedir IP de novo".'],
        pergunta: { texto: 'Por que foi preciso o ip helper-address no roteador?', opcoes: ['Porque o Discover é broadcast e o roteador não repassa broadcast; o helper transforma o pedido em unicast até o servidor', 'Porque o servidor DHCP só atende roteadores', 'Porque sem ele o roteador apaga o gateway dos PCs'], certa: 0,
            explicacao: 'Broadcast fica preso na rede local: roteador separa domínios de broadcast. O relay (ip helper-address) escuta o Discover na porta do setor e o encaminha em unicast ao servidor, informando de qual rede veio. Assim o servidor sabe de qual pool tirar o IP.' }
    },
    {
        id: 'p4-chamado-gateway', grupo: 'Projeto 4 · DHCP (IP automático)', titulo: 'Chamado: pega IP, mas não sai do setor', tipo: 'chamado',
        historia: 'No Administrativo, Adm1 e Adm2 pegam IP pelo DHCP direitinho e conversam entre si. Mas ninguém do Administrativo alcança o Financeiro. Ninguém mexeu nos PCs.',
        inicio: () => redeDhcpSetores({ poolAdm: true, helper: true, gwAdm: '192.168.10.254' }),
        objetivos: [
            { texto: 'Investigue: ipconfig no Adm1', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Adm1'); return !!a && comandos.some(c => c.de === a.id && c.cmd === 'ipconfig'); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Adm1 e Adm2 continuam em DHCP', ok: ({ rede }) => pegouDhcp(rede, 'Adm1') && pegouDhcp(rede, 'Adm2') }
        ],
        dicas: ['O PC em DHCP recebe do servidor não só o IP, mas também a máscara e o gateway. Compare o gateway do ipconfig com o IP do R1.', 'O erro está no pool do Administrativo, no Servidor. Corrija (remova e crie de novo com gateway 192.168.10.1) e peça IP de novo nos dois PCs.'],
        pergunta: { texto: 'Por que consertar no Servidor, e não nos PCs?', opcoes: ['Porque o gateway errado vinha do pool do DHCP; corrigindo o pool, todos os PCs do setor recebem o certo', 'Porque PC em DHCP não tem gateway', 'Porque o roteador lê o gateway do servidor'], certa: 0,
            explicacao: 'DHCP entrega o pacote completo: IP, máscara, gateway e DNS. Um erro no pool se espalha para todos os aparelhos daquela rede, e o conserto também: corrige uma vez, e cada PC recebe o certo ao renovar.' }
    },
    {
        id: 'p4-por-dentro', grupo: 'Projeto 4 · DHCP (IP automático)', titulo: 'Ver por dentro: as 4 mensagens do DHCP (DORA)', tipo: 'simulacao',
        historia: 'Veja em câmera lenta como um PC sem IP conversa com o servidor DHCP: quem fala em broadcast, quem responde e em que ordem.',
        inicio: () => redeDhcp(),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No PC1, rode: ipconfig /renew', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC1'); return !!a && comandos.some(c => c.de === a.id && c.cmd === 'dhcp'); } },
            { texto: 'Veja o Discover e o Offer', ok: ({ sim }) => ['Discover', 'Offer'].every(op => sim.vistos.some(e => e.tipo === 'DHCP' && e.op === op)) },
            { texto: 'Veja o Request e o Ack chegando ao PC1', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'DHCP' && e.op === 'Request') && sim.vistos.some(e => e.tipo === 'DHCP' && e.op === 'Ack' && e.para === 'PC1') }
        ],
        dicas: ['Use "Próximo ▶". Repare na linha de camada 3: origem 0.0.0.0 e destino 255.255.255.255 no Discover.', 'O switch inunda o Discover e o Request (broadcast) para todas as portas. Offer e Ack vão direto ao PC1.'],
        pergunta: { texto: 'Qual é a ordem das mensagens do DHCP?', opcoes: ['Discover → Offer → Request → Ack', 'Request → Offer → Discover → Ack', 'Offer → Discover → Ack → Request'], certa: 0,
            explicacao: 'DORA: o cliente Descobre (Discover), o servidor Oferece (Offer), o cliente Requisita o que foi oferecido (Request) e o servidor Confirma (Ack). Discover e Request saem em broadcast porque o cliente ainda não tem IP.' }
    },
    {
        id: 'p5-separar', grupo: 'Projeto 5 · VLAN (setores no mesmo switch)', titulo: 'Separar os setores com VLANs', tipo: 'montar',
        historia: 'A empresa comprou um switch só para os dois setores. Hoje todo broadcast do Administrativo chega aos PCs do Financeiro, e vice-versa. Crie a VLAN 10 (Administrativo, portas Fa0/1 e Fa0/2) e a VLAN 20 (Financeiro, Fa0/3 e Fa0/4).',
        inicio: () => redeVlan({ vlans: false, roteador: false }),
        objetivos: [
            { texto: 'Antes: no modo Simulação, veja o ARP do Adm1 chegar ao Fin1 (mesmo domínio de broadcast)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'pedido' && e.para === 'Fin1') },
            { texto: 'Fa0/1 e Fa0/2 na VLAN 10', ok: ({ rede }) => vlanDaPorta(rede, 'Fa0/1') === 10 && vlanDaPorta(rede, 'Fa0/2') === 10 },
            { texto: 'Fa0/3 e Fa0/4 na VLAN 20', ok: ({ rede }) => vlanDaPorta(rede, 'Fa0/3') === 20 && vlanDaPorta(rede, 'Fa0/4') === 20 },
            { texto: 'Cada setor continua falando internamente (Adm1↔Adm2, Fin1↔Fin2)', ok: ({ rede }) => conversa(rede, 'Adm1', 'Adm2') && conversa(rede, 'Fin1', 'Fin2') },
            { texto: 'Confira no switch: show vlan brief', ok: ({ comandos }) => comandos.some(c => c.cmd === 'show-vlan') }
        ],
        dicas: ['Primeiro observe o problema: troque para Simulação, rode no Adm1 ping 192.168.10.12 e avance. Repare que o ARP (broadcast) chega até o Fin1 e o Fin2.', 'Selecione o SW-Empresa. Em Fa0/1 e Fa0/2, VLAN = 10; em Fa0/3 e Fa0/4, VLAN = 20 (aperte Tab). No Cisco: interface fa0/1 → switchport mode access → switchport access vlan 10.', 'Depois, no terminal do switch: show vlan brief.'],
        pergunta: { texto: 'O que a VLAN fez nessa rede?', opcoes: ['Dividiu um switch em dois domínios de broadcast: o broadcast de um setor não chega mais ao outro', 'Deixou a rede mais rápida trocando os cabos', 'Deu IP automático para cada setor'], certa: 0,
            explicacao: 'VLAN = switch "partido" em vários switches lógicos. Cada VLAN é um domínio de broadcast separado: ARP e DHCP de um setor ficam no setor. Ganhos: segurança, menos broadcast, organização. Custo: para um setor falar com o outro, agora é preciso um roteador (camada 3).' }
    },
    {
        id: 'p5-roas', grupo: 'Projeto 5 · VLAN (setores no mesmo switch)', titulo: 'Rotear entre as VLANs (router-on-a-stick)', tipo: 'montar',
        historia: 'Com as VLANs, os setores ficaram isolados. Mas o Administrativo precisa acessar o Financeiro. Use um roteador com UM cabo só até o switch: o trunk leva as duas VLANs, e o roteador tem uma subinterface para cada uma.',
        inicio: () => redeVlan({ trunk: false, subs: false }),
        objetivos: [
            { texto: 'No switch, a porta do roteador (Fa0/8) em modo trunk', ok: ({ rede }) => { const p = portaSw(rede, 'Fa0/8'); return !!p && p.modo === 'trunk'; } },
            { texto: 'No R1: subinterface da VLAN 10 com 192.168.10.1/24', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); return !!ro && M.interfaces(ro).some(x => Number(x.vlan) === 10 && x.ip === '192.168.10.1' && x.prefixo === 24); } },
            { texto: 'No R1: subinterface da VLAN 20 com 192.168.20.1/24', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); return !!ro && M.interfaces(ro).some(x => Number(x.vlan) === 20 && x.ip === '192.168.20.1' && x.prefixo === 24); } },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: tracert do Adm1 para o Fin1', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Adm1'); return !!a && comandos.some(c => c.cmd === 'tracert' && c.de === a.id && c.alvo === '192.168.20.11'); } }
        ],
        dicas: ['Selecione o SW-Empresa e mude o Modo da Fa0/8 para trunk. No Cisco: interface fa0/8 → switchport mode trunk.', 'Selecione o R1. Na porta Gi0/0, crie as subinterfaces: VLAN 10, IP 192.168.10.1, /24; depois VLAN 20, IP 192.168.20.1, /24. No Cisco: interface g0/0.10 → encapsulation dot1Q 10 → ip address 192.168.10.1 255.255.255.0.', 'O IP de cada subinterface é exatamente o gateway que os PCs daquele setor já usam.'],
        pergunta: { texto: 'Por que um cabo só basta para o roteador atender as duas VLANs?', opcoes: ['Porque no trunk cada quadro leva a etiqueta 802.1Q da sua VLAN, e o roteador entrega cada etiqueta à subinterface certa', 'Porque o roteador junta as duas VLANs numa só', 'Porque o switch converte a VLAN 20 em VLAN 10'], certa: 0,
            explicacao: 'Trunk = cabo que transporta várias VLANs; o 802.1Q põe no quadro a marca da VLAN. O roteador tem uma subinterface por VLAN (Gi0/0.10, Gi0/0.20), cada uma com o gateway daquele setor. Por isso o nome "router-on-a-stick": roteador num "palito", um cabo só.' }
    },
    {
        id: 'p5-chamado-porta', grupo: 'Projeto 5 · VLAN (setores no mesmo switch)', titulo: 'Chamado: o Fin2 ficou ilhado', tipo: 'chamado',
        historia: 'Depois de trocar o Fin2 de mesa, ele não fala com ninguém: nem com o Fin1, nem com o gateway. O IP e o gateway do Fin2 estão certos e o cabo está verde.',
        inicio: () => redeVlan({}, (r) => { const sw = r.aparelhos.find(a => a.tipo === 'switch'); M.porta(sw, 'Fa0/4').vlan = 10; }),
        objetivos: [
            { texto: 'Investigue: show vlan brief no switch', ok: ({ comandos }) => comandos.some(c => c.cmd === 'show-vlan') },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['O IP diz de que rede o PC acha que é. Mas quem decide em que VLAN ele está é a porta do switch.', 'No show vlan brief, procure a Fa0/4. Ela está na VLAN dos colegas dele?'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['A porta Fa0/4 estava na VLAN 10: o Fin2 (rede .20) ficou no domínio de broadcast do Administrativo', 'O Fin2 estava com máscara errada', 'O trunk do roteador estava desligado'], certa: 0,
            explicacao: 'VLAN é configuração da porta do switch, não do PC. Na VLAN 10, o ARP do Fin2 só chega ao pessoal do Administrativo, que não tem os IPs .20. Ninguém responde, e ele fica ilhado. Na prova: "PC não fala com ninguém, IP certo, cabo verde" → confira a VLAN da porta.' }
    },
    {
        id: 'p5-chamado-trunk', grupo: 'Projeto 5 · VLAN (setores no mesmo switch)', titulo: 'Chamado: ninguém sai do próprio setor', tipo: 'chamado',
        historia: 'Depois de uma "padronização" no switch, cada setor continua falando internamente, mas o Administrativo não alcança o Financeiro e vice-versa. O roteador não foi mexido.',
        inicio: () => redeVlan({}, (r) => { const sw = r.aparelhos.find(a => a.tipo === 'switch'); const p = M.porta(sw, 'Fa0/8'); p.modo = 'access'; p.vlan = 10; }),
        objetivos: [
            { texto: 'Investigue: show vlan brief no switch e show ip interface brief no R1', ok: ({ rede, comandos }) => comandos.some(c => c.cmd === 'show-vlan') && comandos.some(c => c.cmd === 'show' && (M.aparelho(rede, c.de) || {}).tipo === 'roteador') },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['O R1 tem as subinterfaces .10 e .20. Elas só funcionam se os quadros chegarem com etiqueta 802.1Q.', 'Olhe a Fa0/8 no show vlan brief: ela aparece como trunk ou como porta comum de uma VLAN?'],
        pergunta: { texto: 'Por que a porta do roteador precisa ser trunk?', opcoes: ['Porque ela leva as duas VLANs ao roteador; como access, ela só passa uma VLAN e sem etiqueta', 'Porque roteador só aceita cabo cruzado', 'Porque access desliga o roteador'], certa: 0,
            explicacao: 'Access = uma VLAN, quadros sem etiqueta (para PCs). Trunk = várias VLANs, com etiqueta 802.1Q (para outro switch ou roteador). Com a Fa0/8 em access, os quadros chegam ao R1 sem etiqueta, e nenhuma subinterface aceita. Resultado: ninguém alcança o gateway.' }
    },
    {
        id: 'p5-chamado-permitidas', grupo: 'Projeto 5 · VLAN (setores no mesmo switch)', titulo: 'Chamado: só o Financeiro ficou sem saída', tipo: 'chamado',
        historia: 'O Administrativo funciona normal, inclusive para sair da VLAN. Mas o Financeiro não alcança o gateway 192.168.20.1. O trunk está ligado e as subinterfaces do R1 existem.',
        inicio: () => redeVlan({}, (r) => { const sw = r.aparelhos.find(a => a.tipo === 'switch'); M.porta(sw, 'Fa0/8').permitidas = '10'; }),
        objetivos: [
            { texto: 'Investigue: ping do Fin1 para 192.168.20.1 e show vlan brief no switch', ok: ({ rede, comandos }) => { const f = rede.aparelhos.find(a => a.nome === 'Fin1'); return !!f && comandos.some(c => c.de === f.id && c.cmd === 'ping') && comandos.some(c => c.cmd === 'show-vlan'); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['No modo Simulação, o ping do Fin1 mostra onde o quadro é descartado e por quê.', 'Um trunk pode limitar quais VLANs passam. Veja "VLANs permitidas" na Fa0/8: a 20 está na lista?'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['O trunk só permitia a VLAN 10 (allowed vlan 10); os quadros da VLAN 20 eram descartados', 'A VLAN 20 não existia no roteador', 'O Fin1 estava na VLAN 10'], certa: 0,
            explicacao: 'No Cisco: switchport trunk allowed vlan 10 restringe o trunk à VLAN 10. Serve para não levar VLANs aonde não precisa, mas, se esquecer uma, aquela VLAN perde o caminho. Conserto: incluir a 20 (allowed vlan 10,20) ou deixar todas.' }
    },
    {
        id: 'p5-por-dentro', grupo: 'Projeto 5 · VLAN (setores no mesmo switch)', titulo: 'Ver por dentro: a etiqueta 802.1Q no trunk', tipo: 'simulacao',
        historia: 'Acompanhe um ping do Adm1 para o Fin1. O mesmo pacote sobe pelo trunk com a etiqueta de uma VLAN e desce com a etiqueta de outra.',
        inicio: () => redeVlan(),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No Adm1, rode: ping 192.168.20.11', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Adm1'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id && c.alvo === '192.168.20.11'); } },
            { texto: 'Veja o quadro subir para o R1 com etiqueta VLAN 10', ok: ({ sim }) => sim.vistos.some(e => e.vlan === 10 && e.para === 'R1') },
            { texto: 'Veja o R1 devolver ao switch com etiqueta VLAN 20', ok: ({ sim }) => sim.vistos.some(e => e.vlan === 20 && e.de === 'R1') },
            { texto: 'Confira: o ARP do Adm1 (procurando 192.168.10.1) não chega a nenhum PC do Financeiro', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'pedido' && e.alvoIp === '192.168.10.1' && e.para === 'Adm2') && !sim.vistos.some(e => e.tipo === 'ARP' && e.alvoIp === '192.168.10.1' && /^Fin/.test(e.para || '')) }
        ],
        dicas: ['Use "Próximo ▶". Quadros no cabo do trunk mostram uma etiqueta verde VLAN 10 ou VLAN 20.', 'Nos cabos dos PCs (portas access), o quadro vai sem etiqueta: o PC nem sabe que existe VLAN.'],
        pergunta: { texto: 'Onde a etiqueta 802.1Q aparece?', opcoes: ['Só nos cabos trunk (switch↔roteador ou switch↔switch); nos cabos access, até o PC, o quadro vai sem etiqueta', 'Em todos os cabos, inclusive o do PC', 'Só dentro do roteador'], certa: 0,
            explicacao: 'O switch põe a etiqueta ao mandar pelo trunk e tira ao entregar numa porta access. O PC nunca vê VLAN. O roteador lê a etiqueta para escolher a subinterface e, ao rotear para a outra rede, devolve com a etiqueta da VLAN de destino.' }
    },
    {
        id: 'p6-nat', grupo: 'Projeto 6 · Saída para a internet (NAT e DNS)', titulo: 'Por que a internet não responde? (NAT)', tipo: 'montar',
        historia: 'O escritório (192.168.10.0/24) ganhou um link com o provedor. A rota padrão já aponta para ele, mas nenhum PC consegue falar com o servidor na internet (8.8.8.8). Descubra por quê e ligue o NAT no R-Empresa.',
        inicio: () => redeInternet({ nat: false }),
        objetivos: [
            { texto: 'Teste primeiro: ping 8.8.8.8 no PC1 (e leia o "Por quê")', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC1'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id && c.alvo === '8.8.8.8'); } },
            { texto: 'R-Empresa: Gi0/0 como NAT inside e Gi0/1 como NAT outside', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Empresa'); return !!ro && ro.portas[0].nat === 'inside' && ro.portas[1].nat === 'outside'; } },
            { texto: 'R-Empresa: NAT com sobrecarga (PAT) ligado', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Empresa'); return !!ro && !!ro.nat; } },
            { texto: 'PC1 e PC2 alcançam 8.8.8.8', ok: ({ rede }) => conversa(rede, 'PC1', 'Servidor-Internet') && conversa(rede, 'PC2', 'Servidor-Internet') },
            { texto: 'Confira no R-Empresa: show ip nat translations', ok: ({ comandos }) => comandos.some(c => c.cmd === 'show-nat') }
        ],
        dicas: ['O "Por quê" do ping diz onde a resposta morre. O R-Provedor conhece a rede 192.168.10.0? Na internet de verdade, ninguém roteia IP privado.', 'Selecione o R-Empresa. Em Gi0/0, "NAT nesta porta" = inside; em Gi0/1 = outside. Depois marque "NAT com sobrecarga (PAT)" ligado.', 'Rode o ping de novo no PC1 e, no R-Empresa, show ip nat translations.'],
        pergunta: { texto: 'Por que foi preciso o NAT?', opcoes: ['Porque 192.168.x.x é IP privado e não é roteado na internet; o NAT troca a origem pelo IP público do roteador', 'Porque o servidor 8.8.8.8 bloqueia PCs sem NAT', 'Porque sem NAT o roteador não tem rota padrão'], certa: 0,
            explicacao: 'IPs privados (10/8, 172.16/12, 192.168/16, RFC 1918) se repetem em milhões de redes, então a internet não sabe voltar para eles. O NAT com sobrecarga (PAT) faz todos os PCs saírem com um único IP público, diferenciados pela porta. Na volta, o roteador consulta a tabela e devolve ao PC certo.' }
    },
    {
        id: 'p6-dns', grupo: 'Projeto 6 · Saída para a internet (NAT e DNS)', titulo: 'Acessar pelo nome (DNS)', tipo: 'montar',
        historia: 'A internet já funciona por IP. Mas ninguém decora 8.8.8.8: a Ana quer acessar www.focopro.com.br pelo nome. O Servidor-Internet também é um servidor DNS. Configure os PCs para usá-lo.',
        inicio: () => redeInternet({ dns: false }),
        objetivos: [
            { texto: 'Teste: ping www.focopro.com.br no PC1 (vai falhar: por quê?)', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC1'); return !!a && comandos.some(c => c.de === a.id && c.nome === 'www.focopro.com.br'); } },
            { texto: 'PC1 e PC2 com servidor DNS 8.8.8.8', ok: ({ rede }) => ['PC1', 'PC2'].every(x => (rede.aparelhos.find(a => a.nome === x) || {}).dns === '8.8.8.8') },
            { texto: 'No PC1: nslookup www.focopro.com.br com resposta', ok: ({ comandos }) => comandos.some(c => c.cmd === 'nslookup' && c.ok > 0) },
            { texto: 'No PC2: ping www.focopro.com.br com resposta', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC2'); return !!a && comandos.some(c => c.de === a.id && c.cmd === 'ping' && c.nome === 'www.focopro.com.br' && c.ok > 0); } }
        ],
        dicas: ['Sem DNS configurado, o PC não tem a quem perguntar o IP do nome: "could not find host".', 'Em cada PC, preencha "Servidor DNS" com 8.8.8.8 (aperte Tab). Num PC em DHCP, isso viria do pool.', 'Depois: nslookup www.focopro.com.br e ping www.focopro.com.br.'],
        pergunta: { texto: 'O que o DNS faz?', opcoes: ['Traduz nomes (www.focopro.com.br) em endereços IP', 'Dá IP automático para os PCs', 'Troca o IP privado pelo público'], certa: 0,
            explicacao: 'DNS = "lista telefônica" da internet: nome → IP (registro A). Usa a porta 53 (UDP nas consultas comuns). Não confunda: IP automático é DHCP; trocar privado por público é NAT.' }
    },
    {
        id: 'p6-chamado-dns', grupo: 'Projeto 6 · Saída para a internet (NAT e DNS)', titulo: 'Chamado: "a internet caiu" (mas só pelo nome)', tipo: 'chamado',
        historia: 'O PC1 reclama que nenhum site abre. Curiosamente, o PC2 navega normal. O técnico mediu: ping 8.8.8.8 no PC1 funciona.',
        inicio: () => redeInternet({}, (r, n) => { n('PC1').dns = '8.8.4.4'; }),
        objetivos: [
            { texto: 'Investigue no PC1: ping por IP, ping por nome e ipconfig', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC1'); return !!a && comandos.some(c => c.de === a.id && c.cmd === 'ipconfig') && comandos.some(c => c.de === a.id && c.cmd === 'ping' && c.nome); } },
            { texto: 'PC1 volta a acessar www.exemplo.com pelo nome', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC1'); return !!a && a.dns === '8.8.8.8' && comandos.some(c => c.de === a.id && c.cmd === 'ping' && c.nome && c.ok > 0); } }
        ],
        dicas: ['Por IP funciona e por nome não: a rede está boa, o problema é a tradução nome → IP.', 'Compare a linha "DNS Servers" do ipconfig do PC1 com a do PC2.'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['O PC1 apontava para um servidor DNS que não existe (8.8.4.4)', 'O NAT estava desligado', 'O cabo do PC1 estava ruim'], certa: 0,
            explicacao: 'Regra de suporte: "por IP funciona, por nome não" = DNS. Rede, gateway e NAT estavam certos (o ping por IP provou). O PC1 perguntava os nomes a um servidor DNS inexistente, e nenhum nome era resolvido.' }
    },
    {
        id: 'p6-chamado-nat', grupo: 'Projeto 6 · Saída para a internet (NAT e DNS)', titulo: 'Chamado: depois da troca do roteador, ninguém navega', tipo: 'chamado',
        historia: 'Trocaram o R-Empresa e copiaram a configuração "de cabeça". O NAT está ligado, a rota padrão existe, os cabos estão verdes. Mesmo assim, nenhum PC alcança a internet.',
        inicio: () => redeInternet({}, (r, n) => { const ro = n('R-Empresa'); ro.portas[0].nat = 'outside'; ro.portas[1].nat = 'inside'; }),
        objetivos: [
            { texto: 'Investigue: ping 8.8.8.8 no PC1 e show ip nat translations no R-Empresa', ok: ({ comandos }) => comandos.some(c => c.cmd === 'ping' && c.alvo === '8.8.8.8') && comandos.some(c => c.cmd === 'show-nat') },
            { texto: 'PC1 e PC2 alcançam 8.8.8.8', ok: ({ rede }) => conversa(rede, 'PC1', 'Servidor-Internet') && conversa(rede, 'PC2', 'Servidor-Internet') }
        ],
        dicas: ['A tabela NAT está vazia mesmo depois do ping? Então nada foi traduzido.', 'Inside = lado da rede interna (dos PCs). Outside = lado do provedor. Confira as duas portas do R-Empresa.'],
        pergunta: { texto: 'Por que a tabela NAT ficou vazia?', opcoes: ['Inside e outside estavam trocados: o tráfego dos PCs não ia de inside para outside, então nada era traduzido', 'O NAT só funciona com DHCP', 'Faltava uma rota para 192.168.10.0 no provedor'], certa: 0,
            explicacao: 'O NAT só traduz o que entra por uma porta inside e sai por uma outside. Invertidas, os pacotes saíram com o IP privado e a resposta morreu no provedor. "Colocar uma rota para 192.168.10.0 no provedor" não é solução: na internet real, você não controla o roteador do provedor.' }
    },
    {
        id: 'p6-chamado-rota', grupo: 'Projeto 6 · Saída para a internet (NAT e DNS)', titulo: 'Chamado: "Destination host unreachable" ao sair', tipo: 'chamado',
        historia: 'Os PCs falam entre si e com o gateway, o NAT está configurado certo, mas qualquer ping para a internet volta "Destination host unreachable", vindo do 192.168.10.1.',
        inicio: () => redeInternet({ rotaPadrao: false }),
        objetivos: [
            { texto: 'Investigue: show ip route no R-Empresa', ok: ({ rede, comandos }) => { const ro = rede.aparelhos.find(a => a.nome === 'R-Empresa'); return !!ro && comandos.some(c => c.de === ro.id && c.cmd === 'show'); } },
            { texto: 'PC1 e PC2 alcançam 8.8.8.8', ok: ({ rede }) => conversa(rede, 'PC1', 'Servidor-Internet') && conversa(rede, 'PC2', 'Servidor-Internet') }
        ],
        dicas: ['"Unreachable" vindo do 192.168.10.1 = o próprio R-Empresa não sabe para onde mandar.', 'A internet tem milhões de redes: não dá para criar uma rota para cada uma. Uma rota padrão (0.0.0.0 /0) para o provedor (200.10.10.1) resolve.'],
        pergunta: { texto: 'Qual é a rota típica de um roteador de empresa para a internet?', opcoes: ['Rota padrão 0.0.0.0/0 apontando para o roteador do provedor', 'Uma rota estática para cada site', 'Nenhuma: o NAT já sabe o caminho'], certa: 0,
            explicacao: 'Tudo que não é da rede interna vai para o provedor: é o caso clássico de rota padrão (S* no show ip route, "gateway of last resort"). NAT e rota são coisas diferentes: o NAT troca o endereço, a rota escolhe o caminho.' }
    },
    {
        id: 'p6-por-dentro', grupo: 'Projeto 6 · Saída para a internet (NAT e DNS)', titulo: 'Ver por dentro: o endereço trocado pelo NAT', tipo: 'simulacao',
        historia: 'Acompanhe um ping do PC1 até a internet e olhe o IP de origem em cada trecho. O servidor da internet nunca fica sabendo que o PC1 existe.',
        inicio: () => redeInternet(),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No PC1, rode: ping www.focopro.com.br', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC1'); return !!a && comandos.some(c => c.de === a.id && c.cmd === 'ping' && c.nome); } },
            { texto: 'Veja a consulta DNS sair antes do ping', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'DNS') },
            { texto: 'Veja o ICMP chegar ao servidor com origem 200.10.10.2 (não 192.168.10.11)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ICMP' && e.para === 'Servidor-Internet' && e.origemIp === '200.10.10.2') },
            { texto: 'Veja a resposta chegar ao PC1 com destino 192.168.10.11 (destraduzida)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ICMP' && e.para === 'PC1' && e.destinoIp === '192.168.10.11') }
        ],
        dicas: ['Use "Próximo ▶" (ou Tocar). Os passos com a etiqueta laranja NAT mostram a troca.', 'Primeiro vem o DNS (que também passa pelo NAT), depois o ICMP.'],
        pergunta: { texto: 'Na tabela NAT, o que é o "Inside global"?', opcoes: ['O IP público pelo qual o PC interno aparece na internet (aqui, 200.10.10.2)', 'O IP privado do PC (192.168.10.11)', 'O IP do servidor da internet'], certa: 0,
            explicacao: 'Inside local = IP do PC dentro da empresa (192.168.10.11). Inside global = como ele aparece lá fora (200.10.10.2:porta). Com PAT, vários PCs compartilham o mesmo inside global; a porta diferencia cada conversa.' }
    },
    {
        id: 'p7-contas', grupo: 'Projeto 7 · Sub-redes e máscara', titulo: 'Prever antes de ver: rede, broadcast e hosts', tipo: 'contas',
        historia: 'O PC Teste tem o IP 192.168.10.70. Para cada máscara, faça a conta no papel e escreva a previsão aqui no cartão. Só depois troque a máscara no painel e compare. Método: passo = 256 − último número da máscara.',
        inicio: () => { const r = M.novaRede(); const sw = M.adicionarAparelho(r, 'switch', 300, 220); sw.nome = 'SW'; const h = M.adicionarAparelho(r, 'pc', 80, 220); h.nome = 'Teste'; h.portas[0].ip = '192.168.10.70'; M.ligar(r, h.id, 'Fa0', sw.id, 'Fa0/1'); return r; },
        desafios: [26, 27, 28, 29, 30].map(pre => ({ titulo: `Previsão para 192.168.10.70 /${pre}`, campos: contaMascara(pre) })),
        objetivos: [
            { fixo: true, texto: 'Previsão certa para /26', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { fixo: true, texto: 'Previsão certa para /27', ok: ({ acoes }) => desafioFeito(acoes, 1) },
            { fixo: true, texto: 'Previsão certa para /28', ok: ({ acoes }) => desafioFeito(acoes, 2) },
            { fixo: true, texto: 'Previsão certa para /29', ok: ({ acoes }) => desafioFeito(acoes, 3) },
            { fixo: true, texto: 'Previsão certa para /30', ok: ({ acoes }) => desafioFeito(acoes, 4) },
            { texto: 'Por fim, ponha /30 no PC Teste e confira a conta no painel', ok: ({ rede }) => (rede.aparelhos.find(a => a.nome === 'Teste') || { portas: [{}] }).portas[0].prefixo === 30 }
        ],
        dicas: ['Passo = 256 − último número da máscara. /26 = 255.255.255.192 → passo 64. Os blocos começam em 0, 64, 128, 192.', 'Rede = início do bloco onde o .70 cai. Broadcast = início do próximo bloco − 1. Hosts = passo − 2.', '/27 → passo 32 (0, 32, 64, 96…). /28 → 16. /29 → 8. /30 → 4 (…64, 68, 72…).'],
        pergunta: { texto: 'Por que no /30 a rede do .70 virou .68, se nas outras máscaras era .64?', opcoes: ['Porque no /30 os blocos andam de 4 em 4 (64, 68, 72), e o .70 cai no bloco que começa em 68', 'Porque o /30 sempre soma 4 ao endereço', 'Porque o .64 vira broadcast no /30'], certa: 0,
            explicacao: 'Quanto maior o número depois da barra, menor o passo: 64, 32, 16, 8, 4. A rede é o início do bloco onde o IP cai. Com passo 4, os blocos são 64–67 e 68–71, e o .70 está no segundo. Por isso a rede é .68, o broadcast é .71 e sobram 2 hosts.' }
    },
    {
        id: 'p7-montar', grupo: 'Projeto 7 · Sub-redes e máscara', titulo: 'Dividir em Vendas e Estoque com /26', tipo: 'montar',
        historia: 'A Ana tem só a rede 192.168.10.0 e quer separar Vendas e Estoque sem comprar outra faixa. Use blocos /26: Vendas no primeiro (192.168.10.0/26) e Estoque no segundo (192.168.10.64/26). O roteador liga os dois.',
        inicio: () => redeSubredes(false),
        desafios: [{ titulo: 'Faixa de hosts de cada setor (/26)', campos: [{ rotulo: 'Vendas: 1º host', certo: '192.168.10.1', tipo: 'final' }, { rotulo: 'Vendas: último', certo: '192.168.10.62', tipo: 'final' }, { rotulo: 'Estoque: 1º host', certo: '192.168.10.65', tipo: 'final' }, { rotulo: 'Estoque: último', certo: '192.168.10.126', tipo: 'final' }] }],
        objetivos: [
            { fixo: true, texto: 'Antes de montar: acerte a faixa de hosts dos dois setores (no cartão)', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { texto: 'R1: porta de Vendas com IP do bloco .0/26, porta de Estoque com IP do bloco .64/26', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); return !!ro && noBloco(portaDoLado(rede, ro, 'SW-Vendas'), '192.168.10.0', 26) && noBloco(portaDoLado(rede, ro, 'SW-Estoque'), '192.168.10.64', 26); } },
            { texto: 'Vendas1 e Vendas2: IP do bloco de Vendas e gateway = R1 do lado de Vendas', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); const p = ro && portaDoLado(rede, ro, 'SW-Vendas'); return !!p && setorOk(rede, ['Vendas1', 'Vendas2'], '192.168.10.0', 26, p.ip); } },
            { texto: 'Estoque1 e Estoque2: IP do bloco de Estoque e gateway = R1 do lado de Estoque', ok: ({ rede }) => { const ro = rede.aparelhos.find(a => a.nome === 'R1'); const p = ro && portaDoLado(rede, ro, 'SW-Estoque'); return !!p && setorOk(rede, ['Estoque1', 'Estoque2'], '192.168.10.64', 26, p.ip); } },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) },
            { texto: 'Prove no terminal: tracert do Vendas1 para um PC do Estoque', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Vendas1'); return !!a && comandos.some(c => c.cmd === 'tracert' && c.de === a.id && /^192\.168\.10\.(6[5-9]|[7-9]\d|1[01]\d|12[0-6])$/.test(c.alvo)); } }
        ],
        dicas: ['Sugestão: R1 Gi0/0 = 192.168.10.1 /26 e Gi0/1 = 192.168.10.65 /26. Vendas1 .10, Vendas2 .11 (gateway .1). Estoque1 .70, Estoque2 .71 (gateway .65).', 'Máscara /26 = 255.255.255.192. Pode digitar /26 no campo.', 'Se um PC do Estoque não sai, confira se o gateway dele é .65 (e não .1).'],
        pergunta: { texto: 'Por que o gateway do Estoque é .65 e não .1?', opcoes: ['Porque o gateway precisa estar dentro do bloco do próprio setor; .1 é do bloco de Vendas', 'Porque o roteador só aceita números ímpares', 'Porque .1 é o broadcast do Estoque'], certa: 0,
            explicacao: 'O PC só entrega ao gateway se ele estiver na mesma rede, ou seja, no mesmo bloco. O bloco do Estoque é .64 a .127, e o .65 é o primeiro host desse bloco. O .1 fica no bloco de Vendas (.0 a .63): para um PC do Estoque, ele é "outra rede".' }
    },
    {
        id: 'p7-chamado-vizinho', grupo: 'Projeto 7 · Sub-redes e máscara', titulo: 'Chamado: dois PCs no mesmo switch e não se falam', tipo: 'chamado',
        historia: 'O PC-A (192.168.10.50) e o PC-B (192.168.10.70) estão no mesmo switch, cabos verdes, ambos com máscara /26 e sem gateway. Mesmo assim, um não alcança o outro.',
        inicio: () => { const r = M.novaRede(); const sw = M.adicionarAparelho(r, 'switch', 290, 220); sw.nome = 'SW'; [['PC-A', '192.168.10.50', 60, 'Fa0/1'], ['PC-B', '192.168.10.70', 500, 'Fa0/2']].forEach(([n, ip, x, pt]) => { const h = M.adicionarAparelho(r, 'pc', x, 220); h.nome = n; h.portas[0].ip = ip; h.portas[0].prefixo = 26; M.ligar(r, h.id, 'Fa0', sw.id, pt); }); return r; },
        desafios: [{ titulo: 'Em que bloco /26 cada um está? (início do bloco)', campos: [{ rotulo: 'Bloco do .50 começa em', certo: '192.168.10.0', tipo: 'final' }, { rotulo: 'Bloco do .70 começa em', certo: '192.168.10.64', tipo: 'final' }] }],
        objetivos: [
            { texto: 'Investigue: ping do PC-A para o PC-B (leia o "Por quê")', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'PC-A'); return !!a && comandos.some(c => c.cmd === 'ping' && c.de === a.id); } },
            { fixo: true, texto: 'Descubra o bloco de cada PC (no cartão)', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { texto: 'PC-A e PC-B voltam a conversar (sem roteador)', ok: ({ rede }) => conversa(rede, 'PC-A', 'PC-B') }
        ],
        dicas: ['Com /26 o passo é 64: blocos 0–63, 64–127, 128–191, 192–255.', 'Duas saídas valem: trocar o IP de um deles para o bloco do outro (ex.: PC-B .60) ou aumentar o bloco dos dois para /25 (0–127).'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['.50 e .70 ficam em blocos /26 diferentes: redes diferentes, mesmo no mesmo switch', 'O switch precisava de VLAN', 'Faltava cabo cruzado entre os PCs'], certa: 0,
            explicacao: 'O cabo e o switch não decidem a rede: quem decide é a máscara. Com /26, o .50 fica em 0–63 e o .70 em 64–127. Cada PC conclui que o outro está "fora" e, sem gateway, nem tenta. Vizinho no switch não é, necessariamente, vizinho de rede.' }
    },
    {
        id: 'p7-chamado-broadcast', grupo: 'Projeto 7 · Sub-redes e máscara', titulo: 'Chamado: o IP parece válido, mas a impressora sumiu', tipo: 'chamado',
        historia: 'O escritório agora usa /26 (192.168.10.0/26). Alguém configurou a impressora com 192.168.10.63 "porque é o último número da faixa". Ninguém consegue imprimir.',
        inicio: () => redeEscritorio((r, n) => { ['PC1', 'PC2', 'PC3', 'Impressora'].forEach(x => { n(x).portas[0].prefixo = 26; }); n('Impressora').portas[0].ip = '192.168.10.63'; }),
        objetivos: [
            { texto: 'Investigue: ping de um PC para 192.168.10.63 (leia o "Por quê")', ok: ({ comandos }) => comandos.some(c => c.cmd === 'ping' && c.alvo === '192.168.10.63') },
            { texto: 'Impressora com um IP de host válido do bloco', ok: ({ rede }) => noBloco((rede.aparelhos.find(a => a.nome === 'Impressora') || { portas: [] }).portas[0], '192.168.10.0', 26) },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Bloco /26 que começa em 0: vai de .0 a .63. Qual desses dois extremos é a rede, e qual é o broadcast?', 'Hosts válidos: .1 a .62. Use, por exemplo, .20 ou .62.'],
        pergunta: { texto: 'Por que .63 não serve para a impressora nesse bloco?', opcoes: ['Porque é o broadcast do bloco 0–63: o último endereço é reservado, não é de host', 'Porque números ímpares são reservados', 'Porque impressora só aceita IP abaixo de .50'], certa: 0,
            explicacao: 'Em todo bloco, o primeiro endereço é a rede e o último é o broadcast; nenhum dos dois vai em aparelho. No /26 que começa em 0, a rede é .0 e o broadcast é .63, então os hosts vão de .1 a .62. Pegadinha clássica: "último número da faixa" é o broadcast, não o último host.' }
    },
    {
        id: 'p7-chamado-gateway', grupo: 'Projeto 7 · Sub-redes e máscara', titulo: 'Chamado: o Estoque1 fala com o setor, mas não sai dele', tipo: 'chamado',
        historia: 'Na rede de Vendas e Estoque, o Estoque1 conversa com o Estoque2, mas não alcança nenhum PC de Vendas. O Estoque2 sai normalmente.',
        inicio: () => redeSubredes(true, (r, n) => { n('Estoque1').gateway = '192.168.10.1'; }),
        objetivos: [
            { texto: 'Investigue: ipconfig e ping no Estoque1', ok: ({ rede, comandos }) => { const a = rede.aparelhos.find(x => x.nome === 'Estoque1'); return !!a && comandos.some(c => c.de === a.id && c.cmd === 'ipconfig') && comandos.some(c => c.de === a.id && c.cmd === 'ping'); } },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Compare o gateway do Estoque1 com o do Estoque2.', 'Em que bloco /26 está o gateway 192.168.10.1? E o Estoque1 (.70)?'],
        pergunta: { texto: 'Por que o gateway .1 não funciona para o Estoque1?', opcoes: ['O .1 está no bloco de Vendas (0–63); o PC só usa gateway do próprio bloco (64–127)', 'O roteador estava desligado', 'O Estoque1 estava na VLAN errada'], certa: 0,
            explicacao: 'Antes de mandar, o PC confere se o gateway está na rede dele. O .1 fica fora do bloco 64–127, então o PC nem tenta. Diferente do chamado do Projeto 2, em que o gateway estava no bloco certo mas não existia: aqui ele existe, só que do outro lado.' }
    },
    {
        id: 'p7-por-dentro', grupo: 'Projeto 7 · Sub-redes e máscara', titulo: 'Ver por dentro: o PC faz a conta antes de mandar', tipo: 'simulacao',
        historia: 'O mesmo PC, dois destinos. Para um, ele pergunta direto pelo MAC do destino; para o outro, pergunta pelo gateway. A diferença está só na conta com a máscara.',
        inicio: () => redeSubredes(true),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No Vendas1, ping 192.168.10.11: veja o ARP perguntando pelo .11 (mesmo bloco)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'pedido' && e.alvoIp === '192.168.10.11') },
            { texto: 'No Vendas1, ping 192.168.10.70: veja o ARP perguntando pelo .1 (gateway), não pelo .70', ok: ({ sim, comandos }) => comandos.some(c => c.cmd === 'ping' && c.alvo === '192.168.10.70') && sim.vistos.some(e => e.tipo === 'ARP' && e.op === 'pedido' && e.alvoIp === '192.168.10.1') }
        ],
        dicas: ['Use "Próximo ▶" e leia o alvo do ARP no quadro de cada passo.', 'Vendas1 é .10/26 (bloco 0–63). O .11 está no mesmo bloco; o .70, não.'],
        pergunta: { texto: 'Como o PC decide se pergunta pelo destino ou pelo gateway?', opcoes: ['Aplica a máscara ao IP dele e ao do destino: mesmo bloco, ARP do destino; outro bloco, ARP do gateway', 'Pergunta sempre pelo gateway primeiro', 'Depende do switch'], certa: 0,
            explicacao: 'O PC faz a conta antes de mandar qualquer coisa. Mesmo bloco = entrega direta (ARP do destino). Outro bloco = entrega ao gateway (ARP do gateway). Por isso a máscara errada muda o comportamento mesmo com cabos e IPs "certos".' }
    },
    {
        id: 'p8-onde-quebra', grupo: 'Projeto 8 · Diagnóstico do caminho', titulo: 'Descobrir onde o caminho quebra', tipo: 'chamado',
        historia: 'De manhã, a Matriz perdeu a Filial inteira: o M1 não alcança nenhum PC de lá. Antes de sair mexendo, descubra ATÉ ONDE o pacote vai. Daqui em diante, siga sempre a mesma ordem: 1) luz do cabo, 2) ipconfig (IP, máscara, gateway), 3) ping no gateway, 4) tracert (em qual salto morre), 5) show ip route no roteador onde morreu (ida e volta), 6) por IP funciona e por nome não? (DNS).',
        inicio: () => redeDiagnostico({}, (r, n) => { M.porta(n('R-Filial'), 'Gi0/1').ligada = false; }),
        desafios: [{ titulo: 'Quem respondeu "Destination host unreachable"?', campos: [{ rotulo: 'IP de quem avisou', certo: '192.168.10.1', tipo: 'final' }], msg: 'Certo! Esse roteador recebeu o pacote e avisou que não tem caminho. Agora descubra por quê.' }],
        objetivos: [
            { texto: 'No M1: ping 192.168.30.11 (repare quem responde)', ok: ctx => cmdDe(ctx, 'M1', c => c.cmd === 'ping' && c.alvo === '192.168.30.11') },
            { texto: 'No M1: tracert 192.168.30.11 (em que salto morre?)', ok: ctx => cmdDe(ctx, 'M1', c => c.cmd === 'tracert' && c.alvo === '192.168.30.11') },
            { fixo: true, texto: 'Diga quem avisou que não há caminho (no cartão)', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { texto: 'No R-Matriz: show ip interface brief e show ip route', ok: ctx => cmdDe(ctx, 'R-Matriz', c => c.cmd === 'show') },
            { texto: 'Todos voltam a conversar com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['O tracert para no R-Matriz (192.168.10.1). Então o problema está entre ele e a Filial.', 'No show ip interface brief do R-Matriz, a Gi0/1 aparece "down / down" sem estar em shutdown: é a outra ponta do cabo que está desligada. E a rota para 192.168.30.0 depende dessa porta.', 'Selecione o R-Filial e ligue a Gi0/1 (no Cisco: interface g0/1 → no shutdown).'],
        pergunta: { texto: 'O que o tracert te mostrou que o ping não mostrou?', opcoes: ['Até onde o pacote chegou: ele passou pelo R-Matriz e morreu ali, no caminho para a Filial', 'A velocidade do link entre os roteadores', 'O MAC do PC de destino'], certa: 0,
            explicacao: 'O ping responde "chega ou não chega". O tracert responde "até onde chega", salto por salto. Aqui, o link caiu: com a outra ponta desligada, a Gi0/1 do R-Matriz fica down/down, a rota via 10.0.0.2 deixa de valer e o próprio R-Matriz avisa "Destination host unreachable". Na prova: unreachable = um roteador sabe que não tem caminho; timed out = ninguém respondeu.' }
    },
    {
        id: 'p8-chamado-dois', grupo: 'Projeto 8 · Diagnóstico do caminho', titulo: 'Chamado: "consertei e continua falhando"', tipo: 'chamado',
        historia: 'O F1 não acessa o Servidor da Matriz. O técnico anterior olhou rapidinho e disse: "é o gateway". Pode ser, mas confira o resto depois. Quando um conserto não resolve tudo, teste de novo e veja se o sintoma mudou.',
        inicio: () => redeDiagnostico({}, (r, n) => { n('F1').gateway = '192.168.30.254'; n('R-Matriz').rotas = []; }),
        objetivos: [
            { texto: 'No F1: ipconfig e ping 192.168.10.10', ok: ctx => cmdDe(ctx, 'F1', c => c.cmd === 'ipconfig') && cmdDe(ctx, 'F1', c => c.cmd === 'ping') },
            { fixo: true, texto: '1º defeito: F1 com o gateway certo', ok: ctx => marcar(ctx, 'gwF1', (ap(ctx.rede, 'F1') || {}).gateway === '192.168.30.1') },
            { fixo: true, texto: 'Teste de novo: tracert do F1 para 192.168.10.10 (o sintoma mudou?)', ok: ctx => cmdDe(ctx, 'F1', c => c.cmd === 'tracert' && c.alvo === '192.168.10.10', depois(ctx, 'gwF1')) },
            { texto: 'Investigue a volta: show ip route no R-Matriz', ok: ctx => cmdDe(ctx, 'R-Matriz', c => c.cmd === 'show') },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Passo 2 do método: compare o gateway do F1 com o do F2. Existe alguém com 192.168.30.254?', 'Depois do conserto, o tracert passa do R-Filial e do R-Matriz (o pedido chega ao servidor). Se a resposta não volta, quem precisa saber o caminho até 192.168.30.0?', 'Repare: o F2 também não chegava à Matriz. Então o 2º defeito não é do F1. No R-Matriz: rota 192.168.30.0/24 via 10.0.0.2.'],
        pergunta: { texto: 'Por que o primeiro conserto "não resolveu"?', opcoes: ['Havia dois defeitos: o gateway escondia o segundo (a rota de volta no R-Matriz), que só apareceu depois', 'O gateway certo era outro', 'O servidor estava desligado'], certa: 0,
            explicacao: 'Um defeito pode esconder outro. Com o gateway errado, o pacote nem saía da Filial. Depois do conserto, ele chegava ao servidor, mas a resposta morria no R-Matriz, que não sabia voltar para 192.168.30.0. Regra: consertou, teste de novo e compare o sintoma. Se mudou, você avançou; ainda não acabou.' }
    },
    {
        id: 'p8-chamado-dns', grupo: 'Projeto 8 · Diagnóstico do caminho', titulo: 'Chamado: resolve o nome, mas vai para o lugar errado', tipo: 'chamado',
        historia: 'Na Filial, o sistema interno www.matriz.local não abre. O F1 jura que o DNS funciona: "o nslookup responde!". Por IP (192.168.10.10), o servidor responde normalmente.',
        inicio: () => redeDiagnostico({}, (r, n) => { n('Servidor').servicoDns.registros['www.matriz.local'] = '192.168.10.100'; }),
        desafios: [{ titulo: 'Qual IP o DNS devolveu para www.matriz.local?', campos: [{ rotulo: 'IP devolvido', certo: '192.168.10.100', tipo: 'final' }], msg: 'Isso. Agora compare com o IP verdadeiro do Servidor (ipconfig nele, ou o painel).' }],
        objetivos: [
            { texto: 'No F1: nslookup www.matriz.local', ok: ctx => cmdDe(ctx, 'F1', c => c.cmd === 'nslookup') },
            { texto: 'No F1: ping www.matriz.local e ping 192.168.10.10 (compare)', ok: ctx => cmdDe(ctx, 'F1', c => c.cmd === 'ping' && c.nome === 'www.matriz.local') && cmdDe(ctx, 'F1', c => c.cmd === 'ping' && !c.nome && c.alvo === '192.168.10.10') },
            { fixo: true, texto: 'Leia o IP que o DNS devolveu (no cartão)', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { texto: 'Registro corrigido e ping www.matriz.local respondendo no F1', ok: ctx => { const sv = ap(ctx.rede, 'Servidor'); return !!sv && sv.servicoDns.registros['www.matriz.local'] === '192.168.10.10' && cmdDe(ctx, 'F1', c => c.cmd === 'ping' && c.nome === 'www.matriz.local' && c.ok > 0); } }
        ],
        dicas: ['O nslookup respondeu, então o F1 alcança o DNS. A pergunta é: a resposta está certa?', 'Selecione o Servidor e veja os registros DNS. O registro A de www.matriz.local aponta para o IP dele mesmo?', 'Remova o registro errado e crie www.matriz.local → 192.168.10.10. Depois, ping www.matriz.local no F1.'],
        pergunta: { texto: 'Qual era a causa?', opcoes: ['O registro A apontava para 192.168.10.100, um IP onde não há servidor', 'O F1 estava sem servidor DNS', 'O roteador bloqueava o DNS'], certa: 0,
            explicacao: 'Nome resolvido não é nome certo. O DNS respondeu (então o caminho até ele está bom), mas com o IP errado. Confira sempre: o IP que o nslookup devolveu é o IP real do aparelho? Diferente do chamado do Projeto 6, em que o PC apontava para um DNS inexistente e o nome nem resolvia.' }
    },
    {
        id: 'p8-chamado-relay', grupo: 'Projeto 8 · Diagnóstico do caminho', titulo: 'Chamado: o notebook novo da Filial fica com 169.254', tipo: 'chamado',
        historia: 'A Filial ganhou o Note-Filial, em DHCP. Ele sempre fica com 169.254.x.x. O servidor DHCP fica na Matriz (192.168.10.10) e os PCs da Matriz pegam IP normalmente.',
        inicio: () => redeDiagnostico({ notebook: true, helper: false, poolFilial: false }),
        objetivos: [
            { texto: 'No Note-Filial: ipconfig (e leia o motivo no ipconfig /renew)', ok: ctx => cmdDe(ctx, 'Note-Filial', c => c.cmd === 'ipconfig' || c.cmd === 'dhcp') },
            { fixo: true, texto: '1º defeito: relay (helper) na porta do R-Filial que fica do lado do notebook', ok: ctx => { const ro = ap(ctx.rede, 'R-Filial'); const p = ro && portaDoLado(ctx.rede, ro, 'SW-Filial'); return marcar(ctx, 'helper', !!p && p.helper === '192.168.10.10'); } },
            { fixo: true, texto: 'Teste de novo: ipconfig /renew no Note-Filial (o motivo mudou?)', ok: ctx => cmdDe(ctx, 'Note-Filial', c => c.cmd === 'dhcp', depois(ctx, 'helper')) },
            { texto: 'Note-Filial com IP da Filial (192.168.30.x) e alcançando o Servidor', ok: ({ rede }) => { const nb = ap(rede, 'Note-Filial'); return !!nb && /^192\.168\.30\./.test(ipDe(nb)) && conversa(rede, 'Note-Filial', 'Servidor'); } }
        ],
        dicas: ['O Discover é broadcast, e broadcast não atravessa roteador. Quem leva o pedido até a Matriz?', 'No R-Filial, porta Gi0/0 (a da Filial): relay DHCP = 192.168.10.10. No Cisco: interface g0/0 → ip helper-address 192.168.10.10.', 'Se o pedido já chega e mesmo assim falha, olhe os pools do Servidor: existe faixa para 192.168.30.0? Crie 192.168.30.100 a 192.168.30.150, máscara /24, gateway 192.168.30.1, DNS 192.168.10.10.'],
        pergunta: { texto: 'O que o relay DHCP precisa para funcionar?', opcoes: ['Dos dois lados: o roteador da Filial repassando o pedido (helper) e o servidor com um pool para a rede da Filial', 'Só do helper-address no roteador da Matriz', 'Só de um pool maior na Matriz'], certa: 0,
            explicacao: 'O helper fica na porta onde o cliente está (a Gi0/0 do R-Filial) e transforma o broadcast em unicast até o servidor. O servidor escolhe o pool pela rede da porta que repassou (o giaddr, 192.168.30.1). Sem pool para 192.168.30.0, ele não tem o que oferecer. Sem resposta, o Windows se dá um 169.254 (APIPA).' }
    },
    {
        id: 'p8-prova-fogo', grupo: 'Projeto 8 · Diagnóstico do caminho', titulo: 'Prova de fogo: a Filial não acessa o servidor', tipo: 'chamado',
        historia: 'Segunda-feira, nada funciona direito na Filial. Há TRÊS defeitos, de tipos que você já consertou. Sem pista de onde estão: use o método (cabo → ipconfig → gateway → tracert → rotas → nome). Para cada defeito, anote 3 linhas: o que viu, a causa e o conserto. Leve o relatório à Sala de Aula. Cada dica aberta conta como um ponto de revisão.',
        inicio: () => redeDiagnostico({}, (r, n) => { M.porta(n('SW-Filial'), 'Fa0/2').ligada = false; n('F1').gateway = '192.168.30.10'; n('R-Matriz').rotas = []; }),
        objetivos: [
            { texto: 'Use o tracert num PC da Filial', ok: ctx => cmdDe(ctx, 'F1', c => c.cmd === 'tracert') || cmdDe(ctx, 'F2', c => c.cmd === 'tracert') },
            { texto: 'Olhe a tabela de rotas de um roteador (show ip route)', ok: ctx => cmdDe(ctx, 'R-Matriz', c => c.cmd === 'show') || cmdDe(ctx, 'R-Filial', c => c.cmd === 'show') },
            { texto: 'F1 alcança o Servidor', ok: ({ rede }) => conversa(rede, 'F1', 'Servidor') },
            { texto: 'F2 alcança o Servidor', ok: ({ rede }) => conversa(rede, 'F2', 'Servidor') },
            { texto: 'Todos conversam com todos', ok: ({ rede }) => todosConversam(rede) }
        ],
        dicas: ['Passo 1: olhe todas as luzes dos cabos da Filial.', 'Passo 2: compare o ipconfig do F1 com o do F2.', 'Passo 4 e 5: se o tracert passa pelos dois roteadores e a resposta não volta, olhe as rotas do roteador do outro lado.'],
        pergunta: { texto: 'Por que seguir a ordem (de baixo para cima) acha os defeitos mais rápido?', opcoes: ['Porque cada camada depende da de baixo: sem enlace não adianta olhar IP, e sem gateway não adianta olhar rota', 'Porque a ordem não importa, é só costume', 'Porque o roteador só aceita comandos nessa ordem'], certa: 0,
            explicacao: 'Diagnóstico por camadas: físico (luz), enlace e IP local (ipconfig), primeiro salto (gateway), caminho (tracert e rotas, ida E volta) e, por fim, aplicação (DNS). Os defeitos daqui: porta Fa0/2 do SW-Filial desligada (F2 ilhado), gateway do F1 apontando para 192.168.30.10 (não existe) e o R-Matriz sem a rota de volta para 192.168.30.0.' }
    },
    {
        id: 'p8-por-dentro', grupo: 'Projeto 8 · Diagnóstico do caminho', titulo: 'Ver por dentro: o caminho completo por nome', tipo: 'simulacao',
        historia: 'Agora com tudo certo, acompanhe o F1 acessando www.matriz.local. Primeiro o nome vira IP (DNS); depois o ping atravessa os dois roteadores. Repare no que muda e no que não muda a cada trecho.',
        inicio: () => redeDiagnostico(),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No F1: ping www.matriz.local', ok: ctx => cmdDe(ctx, 'F1', c => c.cmd === 'ping' && c.nome === 'www.matriz.local') },
            { texto: 'Veja a consulta DNS chegar ao Servidor (ela também atravessa os roteadores)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'DNS' && e.para === 'Servidor') },
            { texto: 'Veja o ICMP chegar ao Servidor com TTL 126 (saiu com 128 e passou por 2 roteadores)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'ICMP' && e.para === 'Servidor' && e.ttl === 126) }
        ],
        dicas: ['Use "Próximo ▶". Os primeiros pacotes são do DNS: o PC ainda não sabe o IP do nome.', 'Compare dois trechos (F1→R-Filial e R-Matriz→Servidor): os MACs são outros, mas origem e destino IP continuam 192.168.30.11 → 192.168.10.10.'],
        pergunta: { texto: 'Do F1 até o Servidor, o que muda a cada trecho?', opcoes: ['Os MACs (cada trecho tem os seus) e o TTL (cai 1 por roteador); os IPs de origem e destino não mudam', 'Os IPs mudam a cada roteador e os MACs não', 'Nada muda: é o mesmo quadro do começo ao fim'], certa: 0,
            explicacao: 'Camada 2 é local: a cada trecho o roteador monta um quadro novo, com MAC de origem e destino daquele cabo. Camada 3 é fim a fim: o IP de origem e o de destino ficam iguais (sem NAT no caminho). O TTL cai 1 em cada roteador: 128 → 127 → 126. E o DNS usa a mesma estrada que o ping.' }
    }
    ,
    {
        id: 'p9-portas', grupo: G9, titulo: 'Prever antes de ver: as portas conhecidas', tipo: 'contas',
        historia: 'O IP leva o pacote até o aparelho; a PORTA diz qual serviço dentro dele deve atender. É como o endereço do prédio (IP) e o número da sala (porta). Antes de testar, preencha as portas de cada serviço no cartão.',
        inicio: () => redePortas(),
        desafios: [{ titulo: 'Qual a porta padrão de cada serviço?', campos: [{ rotulo: 'HTTP (web)', certo: '80', tipo: 'numero' }, { rotulo: 'HTTPS (web segura)', certo: '443', tipo: 'numero' }, { rotulo: 'SSH (acesso remoto)', certo: '22', tipo: 'numero' }, { rotulo: 'DNS (UDP)', certo: '53', tipo: 'numero' }], msg: 'Certo! Agora teste duas dessas portas no servidor.' }],
        objetivos: [
            { fixo: true, texto: 'Preencha as 4 portas (no cartão)', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { texto: 'No PC-Fin: telnet 192.168.20.10 80 (porta do site)', ok: ctx => tcpDe(ctx, 'PC-Fin', 80, 'aberta') },
            { texto: 'No PC-Fin: telnet 192.168.20.10 22 (porta do SSH)', ok: ctx => tcpDe(ctx, 'PC-Fin', 22, 'aberta') }
        ],
        dicas: ['HTTP é a 80, HTTPS é a 443 (o "S" de seguro). SSH é a 22. DNS é a 53.', 'Selecione o PC-Fin, abra o terminal e digite: telnet 192.168.20.10 80'],
        pergunta: { texto: 'Qual a diferença entre TCP e UDP?', opcoes: ['TCP abre uma conexão e confirma a entrega (web, SSH); UDP manda sem conexão e sem confirmação (DNS, vídeo)', 'TCP é mais rápido e UDP é mais seguro', 'TCP é para redes locais e UDP para a internet'], certa: 0,
            explicacao: 'TCP: orientado a conexão (handshake SYN, SYN-ACK, ACK), confiável e ordenado: HTTP, HTTPS, SSH. UDP: sem conexão e sem garantia, mas leve e rápido: DNS (consulta curta), DHCP (67/68), voz e vídeo. Na prova: DNS usa UDP 53 na consulta comum.' }
    },
    {
        id: 'p9-ping-ok-site-nao', grupo: G9, titulo: 'O ping funciona, mas o site não abre', tipo: 'tutorial',
        historia: 'Ligaram o novo Servidor, e o PC-Fin responde ao ping. Mas ninguém abre o site: o navegador só dá erro. Ping e site são coisas diferentes: o ping testa o caminho (camada 3); o site precisa de um serviço escutando na porta 80.',
        inicio: () => redePortas({ web: false }),
        objetivos: [
            { texto: 'No PC-Fin: ping 192.168.20.10 (o caminho está bom)', ok: ctx => cmdDe(ctx, 'PC-Fin', c => c.cmd === 'ping' && c.ok === 4) },
            { texto: 'No PC-Fin: curl 192.168.20.10 (o site não abre: "recusada")', ok: ctx => tcpDe(ctx, 'PC-Fin', 80, 'recusada') },
            { texto: 'No Servidor: ligar o serviço Web (HTTP)', ok: ({ rede }) => !!(ap(rede, 'Servidor').servicos || {}).web },
            { texto: 'No PC-Fin: curl 192.168.20.10 de novo (agora abre)', ok: ctx => tcpDe(ctx, 'PC-Fin', 80, 'aberta') }
        ],
        dicas: ['Veja o "Por quê" do curl: o servidor respondeu RST. Ele está lá, mas não tem nada escutando na porta 80.', 'Selecione o Servidor e, no painel "Serviços e portas", marque Web (HTTP).'],
        pergunta: { texto: 'O ping funciona e a conexão na porta 80 é recusada. O que isso diz?', opcoes: ['O caminho e o servidor estão bons; falta um serviço escutando na porta 80', 'O cabo está solto', 'O gateway está errado'], certa: 0,
            explicacao: 'Se o ping responde, camadas 1 a 3 estão bem. "Conexão recusada" (RST) é resposta do próprio servidor: ele existe e está ativo, mas nenhuma aplicação escuta naquela porta. Já um timeout (nada volta) aponta para firewall/ACL ou rota. Saber diferenciar os dois poupa muito tempo.' }
    },
    {
        id: 'p9-chamado-https', grupo: G9, titulo: 'Chamado: o site abre, mas o endereço seguro não', tipo: 'chamado',
        historia: 'O Financeiro reclama: "http funciona, mas o https:// do mesmo servidor dá erro". Descubra qual das duas portas está ouvindo e qual não.',
        inicio: () => redePortas({ web: true, https: false }),
        objetivos: [
            { texto: 'No PC-Fin: curl 192.168.20.10 (HTTP, porta 80)', ok: ctx => tcpDe(ctx, 'PC-Fin', 80, 'aberta') },
            { texto: 'No PC-Fin: curl https://192.168.20.10 (porta 443: recusada)', ok: ctx => tcpDe(ctx, 'PC-Fin', 443, 'recusada') },
            { texto: 'Servidor com HTTPS ligado', ok: ({ rede }) => !!(ap(rede, 'Servidor').servicos || {}).https },
            { texto: 'No PC-Fin: curl https://192.168.20.10 de novo (abre)', ok: ctx => tcpDe(ctx, 'PC-Fin', 443, 'aberta') }
        ],
        dicas: ['O curl com https:// usa a porta 443; sem o prefixo, a 80.', 'No Servidor, painel "Serviços e portas": marque Web segura (HTTPS).'],
        pergunta: { texto: 'Por que o servidor recusou a porta 443 e aceitou a 80?', opcoes: ['Cada serviço escuta numa porta própria: só o HTTP estava ligado', 'O IP do servidor estava errado', 'O roteador bloqueou o HTTPS'], certa: 0,
            explicacao: 'O IP é um só; as portas são várias. HTTP e HTTPS são serviços diferentes, cada um com sua porta (80 e 443). Aqui o roteador não tem ACL: o "recusada" veio do próprio servidor (RST). Se fosse o roteador bloqueando, nada voltaria.' }
    },
    {
        id: 'p9-acl-montar', grupo: G9, titulo: 'Montar uma ACL: o Visitante não entra no servidor', tipo: 'montar',
        historia: 'O PC-Visita (192.168.10.12) é de um visitante e não pode acessar nada do servidor. O PC-Fin (192.168.10.11) só precisa do site (porta 80), nada de SSH. No R1, crie uma ACL só com o que PODE passar: o que não casar com nenhuma regra é negado (deny implícito no fim). Depois aplique a ACL na porta do lado do escritório, na ENTRADA.',
        inicio: () => redePortas(),
        objetivos: [
            { texto: 'No R1: criar a regra permit tcp host 192.168.10.11 host 192.168.20.10 porta 80', ok: ({ rede }) => Object.values(ap(rede, 'R1').acls || {}).some(l => l.some(x => x.acao === 'permit' && x.proto === 'tcp' && x.origem && x.origem.ip === '192.168.10.11' && x.origem.prefixo === 32 && x.destino && x.destino.ip === SRV && x.destino.prefixo === 32 && x.pd === 80)) },
            { texto: 'Aplicar a ACL na Gi0/0, em entrada (in)', ok: ({ rede }) => { const p = M.porta(ap(rede, 'R1'), 'Gi0/0'); return !!p.aclIn && !!(ap(rede, 'R1').acls || {})[p.aclIn]; } },
            { texto: 'PC-Fin abre o site (curl 192.168.20.10)', ok: ({ rede }) => tcp(rede, 'PC-Fin', 80) === 'aberta' },
            { texto: 'PC-Fin NÃO consegue SSH (porta 22 barrada)', ok: ({ rede }) => tcp(rede, 'PC-Fin', 22) === 'bloqueada' },
            { texto: 'PC-Visita NÃO consegue nem o site', ok: ({ rede }) => tcp(rede, 'PC-Visita', 80) === 'bloqueada' }
        ],
        dicas: ['No R1, painel "ACLs": nome 101, permit, tcp, origem "host 192.168.10.11", destino "host 192.168.20.10", porta destino 80, "+ regra".', 'Depois, na porta Gi0/0 do R1, escolha 101 em "ACL entrada (in)".', 'Teste com curl e telnet nos dois PCs. No R1, "show access-lists" mostra quantas vezes cada regra foi usada.'],
        pergunta: { texto: 'Por que não foi preciso escrever uma regra "deny" para o PC-Visita?', opcoes: ['Porque no fim de toda ACL existe um deny ip any any implícito', 'Porque o roteador só bloqueia o que está na lista', 'Porque o PC-Visita não tem gateway'], certa: 0,
            explicacao: 'Toda ACL termina com um "deny ip any any" invisível: o que não casou com nenhuma regra é descartado. Por isso a estratégia mais segura é listar só o que pode passar. Atenção na prova: ACL sem nenhuma regra aplicada (ou aplicada com nome que não existe) deixa tudo passar; ACL aplicada com regras bloqueia tudo que não for permitido.' }
    },
    {
        id: 'p9-chamado-sem-volta', grupo: G9, titulo: 'Chamado: depois da ACL o site parou de abrir', tipo: 'chamado',
        historia: 'O técnico criou a ACL 101 (permit tcp host 192.168.10.11 host 192.168.20.10 eq 80), mas aplicou na saída da Gi0/0, a porta que volta para o escritório. Agora o PC-Fin não abre o site. O servidor recebe o pedido normalmente. Descubra por que a resposta não chega.',
        inicio: () => redePortas({}, (r, n) => { const r1 = n('R1'); r1.acls = { '101': [{ acao: 'permit', proto: 'tcp', origem: { ip: '192.168.10.11', prefixo: 32 }, destino: { ip: SRV, prefixo: 32 }, po: null, pd: 80 }] }; M.porta(r1, 'Gi0/0').aclOut = '101'; }),
        objetivos: [
            { texto: 'No PC-Fin: curl 192.168.20.10 (falha)', ok: ctx => cmdDe(ctx, 'PC-Fin', c => c.cmd === 'curl' && c.ok === 0) },
            { texto: 'No R1: show access-lists (veja o deny implícito sendo usado)', ok: ctx => cmdDe(ctx, 'R1', c => c.cmd === 'show-acl') },
            { texto: 'PC-Fin abre o site', ok: ({ rede }) => tcp(rede, 'PC-Fin', 80) === 'aberta' },
            { texto: 'PC-Visita continua sem acesso ao site', ok: ({ rede }) => tcp(rede, 'PC-Visita', 80) !== 'aberta' }
        ],
        dicas: ['Olhe o "Por quê" do curl: "o pedido chegou ao Servidor, mas a RESPOSTA foi barrada". Quem barrou?', 'A resposta do servidor tem origem 192.168.20.10, porta 80, e destino o PC-Fin. Essa regra só permite o contrário.', 'Duas saídas: aplicar a ACL na ENTRADA da Gi0/0 (in), ou deixar a saída e acrescentar uma regra de volta só para o Financeiro: permit tcp host 192.168.20.10, porta de origem 80, destino host 192.168.10.11. A primeira é a mais simples.'],
        pergunta: { texto: 'Por que a resposta do servidor foi barrada se o pedido tinha sido permitido?', opcoes: ['A ACL não tem memória: a resposta é um pacote novo e precisa casar com alguma regra', 'O servidor trocou o IP na resposta', 'O TTL da resposta expirou'], certa: 0,
            explicacao: 'ACL padrão/estendida é SEM ESTADO: ela olha cada pacote isolado, sem lembrar que o pedido já passou. A resposta tem origem e destino invertidos (e a porta de serviço agora é a de ORIGEM). Firewalls stateful (e o "established" nas ACLs Cisco) guardam a conexão e liberam a volta sozinhos. Boa prática: aplicar a ACL perto da origem, na entrada.' }
    },
    {
        id: 'p9-chamado-ordem', grupo: G9, titulo: 'Chamado: a regra que bloqueia o SSH não funciona', tipo: 'chamado',
        historia: 'Alguém pediu: "libere tudo para o PC-Fin, mas bloqueie o SSH". A ACL 102 foi escrita assim, na entrada da Gi0/0: 10 permit ip any any · 20 deny tcp any host 192.168.20.10 eq 22. O SSH continua abrindo. Ache o problema e corrija (lembre: regra nova entra no fim, então para mudar a ordem é preciso refazer a lista).',
        inicio: () => redePortas({}, (r, n) => { const r1 = n('R1'); r1.acls = { '102': [{ acao: 'permit', proto: 'ip', origem: null, destino: null, po: null, pd: null }, { acao: 'deny', proto: 'tcp', origem: null, destino: { ip: SRV, prefixo: 32 }, po: null, pd: 22 }] }; M.porta(r1, 'Gi0/0').aclIn = '102'; }),
        objetivos: [
            { texto: 'No PC-Fin: telnet 192.168.20.10 22 (ainda abre)', ok: ctx => tcpDe(ctx, 'PC-Fin', 22, 'aberta') },
            { texto: 'No R1: show access-lists (veja qual regra está sendo usada)', ok: ctx => cmdDe(ctx, 'R1', c => c.cmd === 'show-acl') },
            { texto: 'O SSH fica barrado', ok: ({ rede }) => tcp(rede, 'PC-Fin', 22) === 'bloqueada' },
            { texto: 'O site continua abrindo', ok: ({ rede }) => tcp(rede, 'PC-Fin', 80) === 'aberta' },
            { texto: 'O ping continua funcionando', ok: ({ rede }) => { const a = ap(rede, 'PC-Fin'); return M.ping(rede, M.novoEstado(), a.id, SRV, 1).ok === 1; } }
        ],
        dicas: ['No show access-lists, os "matches" mostram qual regra está pegando tudo: a 10 (permit ip any any).', 'A primeira regra que casa vence. A "permit ip any any" casa com tudo, então a regra 20 nunca é lida.', 'Apague a ACL e refaça na ordem: 1º deny tcp any host 192.168.20.10 eq 22; 2º permit ip any any. Aplique de novo na Gi0/0, in.'],
        pergunta: { texto: 'Como ordenar as regras de uma ACL?', opcoes: ['Da mais específica para a mais geral: a primeira que casar decide', 'Da mais geral para a mais específica', 'A ordem não importa'], certa: 0,
            explicacao: 'O roteador lê de cima para baixo e PARA na primeira regra que casa. Um "permit ip any any" no topo come todas as regras de baixo. Regra de ouro: as exceções (deny específicos) primeiro, a regra geral por último. Em ACL numerada do Cisco não dá para inserir no meio: apaga e refaz (ou usa ACL nomeada).' }
    },
    {
        id: 'p9-prova-fogo', grupo: G9, titulo: 'Prova de fogo: o Visitante passa, o Financeiro não', tipo: 'chamado',
        historia: 'O contrário do pedido! O PC-Visita ainda acessa o servidor por SSH e o PC-Fin não abre o site. Há DOIS defeitos, de tipos que você já viu. Meta: PC-Fin só site (80) e nada de SSH; PC-Visita nada; ping do Financeiro continua. Método: caminho (ping) → porta (telnet) → ACL (show access-lists). Escreva um relatório de 3 linhas por defeito (o que viu, causa, conserto) e leve à Sala de Aula. Cada dica aberta conta como um ponto de revisão.',
        inicio: () => redePortas({ web: false }, (r, n) => { const r1 = n('R1'); r1.acls = { '103': [{ acao: 'permit', proto: 'tcp', origem: { ip: '192.168.10.11', prefixo: 32 }, destino: { ip: SRV, prefixo: 32 }, po: null, pd: 80 }, { acao: 'permit', proto: 'icmp', origem: { ip: '192.168.10.11', prefixo: 32 }, destino: { ip: SRV, prefixo: 32 }, po: null, pd: null }] }; }),
        objetivos: [
            { texto: 'Teste a porta do site no PC-Fin', ok: ctx => tcpDe(ctx, 'PC-Fin', 80) },
            { texto: 'Olhe as ACLs do R1 (show access-lists)', ok: ctx => cmdDe(ctx, 'R1', c => c.cmd === 'show-acl') },
            { texto: 'PC-Fin abre o site', ok: ({ rede }) => tcp(rede, 'PC-Fin', 80) === 'aberta' },
            { texto: 'PC-Fin sem SSH, PC-Visita sem nada', ok: ({ rede }) => tcp(rede, 'PC-Fin', 22) === 'bloqueada' && tcp(rede, 'PC-Visita', 22) === 'bloqueada' && tcp(rede, 'PC-Visita', 80) === 'bloqueada' },
            { texto: 'O ping do PC-Fin continua funcionando', ok: ({ rede }) => { const a = ap(rede, 'PC-Fin'); return M.ping(rede, M.novoEstado(), a.id, SRV, 1).ok === 1; } }
        ],
        dicas: ['Passo 1: ping no servidor. Se o caminho está bom, o problema é de porta ou de lista.', 'Passo 2: telnet na porta 80 do PC-Fin. Recusada (RST) ou timeout? Cada resposta aponta para um defeito diferente.', 'Passo 3: show access-lists no R1: a ACL 103 existe e está certa, mas em quantas portas ela está aplicada?'],
        pergunta: { texto: 'Uma ACL bem escrita, mas sem estar aplicada a nenhuma porta, faz o quê?', opcoes: ['Nada: a lista existe, mas não filtra nenhum pacote', 'Bloqueia tudo', 'Libera tudo e apaga as regras'], certa: 0,
            explicacao: 'ACL só age depois de aplicada numa interface, com sentido (in ou out). Os defeitos daqui: serviço Web desligado no Servidor (conexão recusada para todos, inclusive o Financeiro) e a ACL 103 sem estar aplicada na Gi0/0 em entrada (o Visitante passa livre). O show access-lists mostra "aplicada em: nenhuma porta".' }
    },
    {
        id: 'p9-por-dentro', grupo: G9, titulo: 'Ver por dentro: o handshake e o pacote barrado', tipo: 'simulacao',
        historia: 'Com a ACL certa aplicada, acompanhe duas conexões na Simulação: o PC-Fin abrindo o site (SYN, SYN-ACK) e o PC-Fin tentando SSH, que o R1 descarta. Repare no motivo do descarte, que mostra qual regra (ou o deny implícito) pegou o pacote.',
        inicio: () => redePortas({}, (r, n) => { const r1 = n('R1'); r1.acls = { '101': [{ acao: 'permit', proto: 'tcp', origem: { ip: '192.168.10.11', prefixo: 32 }, destino: { ip: SRV, prefixo: 32 }, po: null, pd: 80 }] }; M.porta(r1, 'Gi0/0').aclIn = '101'; }),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No PC-Fin: curl 192.168.20.10', ok: ctx => tcpDe(ctx, 'PC-Fin', 80, 'aberta') },
            { texto: 'Veja o pedido TCP (SYN) chegar ao Servidor', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'TCP' && e.para === 'Servidor') },
            { texto: 'No PC-Fin: telnet 192.168.20.10 22', ok: ctx => tcpDe(ctx, 'PC-Fin', 22, 'bloqueada') },
            { texto: 'Veja o pacote descartado pelo R1 (✕ com o motivo da ACL)', ok: ({ sim }) => sim.vistos.some(e => e.tipo === 'TCP' && e.perdido && /ACL/.test(e.perdido)) }
        ],
        dicas: ['Use "Próximo ▶". Os pacotes TCP aparecem em laranja. O SYN é o pedido; o SYN-ACK é a resposta do servidor.', 'No pacote barrado, o texto vermelho diz "nenhuma regra casou: deny implícito no fim da lista".'],
        pergunta: { texto: 'Na conexão TCP aceita, o que o servidor responde ao SYN?', opcoes: ['SYN-ACK (e depois o cliente confirma com ACK): o handshake de três vias', 'RST', 'Nada, só o ACK'], certa: 0,
            explicacao: 'Handshake de três vias: o cliente manda SYN, o servidor responde SYN-ACK, o cliente confirma com ACK. Se não há serviço na porta, o servidor responde RST (recusada). Se uma ACL barra o SYN, nada volta (timeout) e o R1 descarta o pacote: o motivo aparece na simulação.' }
    },
    {
        id: 'p10-laco', grupo: G10, titulo: 'O laço que derruba a rede', tipo: 'tutorial',
        historia: 'Para ter redundância, ligaram os três switches em triângulo: se um cabo cair, existe outro caminho. Só que alguém desligou o STP "para a rede ficar mais rápida". Agora ninguém fala com ninguém. Veja o problema acontecer e depois ligue o STP.',
        inicio: () => redeStp({ stp: false }),
        objetivos: [
            { texto: 'No PC1: ping 192.168.1.12 (falha: leia o "Por quê")', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping' && c.ok === 0) },
            { texto: 'Ligue o STP nos três switches (painel "Spanning Tree")', ok: ctx => marcar(ctx, 'stp', stpTodos(ctx.rede, ['SW-Core', 'SW-A', 'SW-B'])) },
            { texto: 'Em qualquer switch: show spanning-tree (procure a porta BLK)', ok: ctx => ctx.comandos.slice(depois(ctx, 'stp')).some(c => c.cmd === 'show-stp') },
            { texto: 'No PC1: ping 192.168.1.12 de novo (agora responde)', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping' && c.ok === 4, depois(ctx, 'stp')) }
        ],
        dicas: ['Com o STP desligado, o broadcast do ARP entra no triângulo e fica rodando para sempre: é a tempestade de broadcast.', 'Selecione cada switch e marque "ligado" no painel Spanning Tree. Repare: uma luz fica laranja.'],
        pergunta: { texto: 'Por que o switch não "desiste" sozinho de repassar o broadcast que está dando voltas?', opcoes: ['O quadro Ethernet não tem TTL: nada faz ele morrer, então só bloqueando um caminho resolve', 'Porque o broadcast tem prioridade máxima', 'Porque a tabela MAC fica cheia e o switch trava a porta'], certa: 0,
            explicacao: 'O pacote IP tem TTL e morre depois de alguns saltos; o quadro da camada 2 não tem. Num laço, o broadcast roda e se multiplica até derrubar a rede (tempestade de broadcast), e a tabela MAC fica trocando de porta (instabilidade). O STP (802.1D) resolve bloqueando uma porta para que só exista um caminho entre cada par de switches.' }
    },
    {
        id: 'p10-prever-raiz', grupo: G10, titulo: 'Prever antes de ver: quem é a raiz', tipo: 'contas',
        historia: 'O STP primeiro elege o switch RAIZ: o de menor Bridge ID (prioridade e, no empate, o menor MAC). Os três estão com prioridade padrão 32768. MACs: SW-Core 00:1A:2B:00:00:30, SW-A ...:20, SW-B ...:10. Depois, em cada enlace, o lado mais longe da raiz bloqueia. Faça a conta no cartão antes de olhar.',
        inicio: () => redeStp(),
        desafios: [{ titulo: 'Quem vence e quem bloqueia?', campos: [{ rotulo: 'Switch raiz', certo: 'SW-B', tipo: 'texto' }, { rotulo: 'Switch com a porta bloqueada', certo: 'SW-Core', tipo: 'texto' }, { rotulo: 'Porta bloqueada', certo: 'Fa0/1', tipo: 'texto' }], msg: 'Certo! Agora confira com o show spanning-tree.' }],
        objetivos: [
            { fixo: true, texto: 'Preencha a raiz e a porta bloqueada (no cartão)', ok: ({ acoes }) => desafioFeito(acoes, 0) },
            { texto: 'No SW-B: show spanning-tree ("This bridge is the root")', ok: ctx => cmdDe(ctx, 'SW-B', c => c.cmd === 'show-stp') },
            { texto: 'No SW-Core: show spanning-tree (a Fa0/1 está Altn BLK)', ok: ctx => cmdDe(ctx, 'SW-Core', c => c.cmd === 'show-stp') }
        ],
        dicas: ['Prioridades iguais: vence o MAC menor. 00:...:10 é menor que :20 e :30.', 'SW-A e SW-Core ficam a 19 da raiz (um enlace direto). No enlace SW-Core–SW-A, os dois têm o mesmo custo: desempata o Bridge ID, e o SW-A (MAC :20) vence. Quem perde bloqueia.'],
        pergunta: { texto: 'Os switches têm a mesma prioridade. O que decide a raiz?', opcoes: ['O menor endereço MAC', 'O switch com mais portas', 'O primeiro a ser ligado'], certa: 0,
            explicacao: 'Bridge ID = prioridade (padrão 32768) + MAC. Vence o MENOR. Com prioridades iguais, vence o menor MAC, que costuma ser o switch mais ANTIGO, nem sempre o melhor. Por isso o administrador define a prioridade do switch central (ex.: 4096).' }
    },
    {
        id: 'p10-raiz-errada', grupo: G10, titulo: 'Chamado: o tráfego dá a volta pelo switch errado', tipo: 'chamado',
        historia: 'O SW-Core é o switch novo e rápido no centro da rede. Mesmo assim, o tráfego do PC1 para o Servidor passa pelo SW-B, um switch antigo de canto. Nada está caído, mas o caminho está errado. Descubra por quê e conserte sem tirar cabo nenhum.',
        inicio: () => redeStp(),
        objetivos: [
            { texto: 'Descubra quem é a raiz (show spanning-tree)', ok: ctx => ctx.comandos.some(c => c.cmd === 'show-stp') },
            { texto: 'Faça o SW-Core virar a raiz', ok: ctx => marcar(ctx, 'raiz', raizNome(ctx.rede) === 'SW-Core') },
            { texto: 'A porta do SW-Core para o SW-A volta a encaminhar (FWD)', ok: ({ rede }) => papelDe(rede, 'SW-Core', 'Fa0/1') === 'designada' },
            { texto: 'No PC1: ping 192.168.1.10 depois do conserto', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping' && c.ok === 4, depois(ctx, 'raiz')) }
        ],
        dicas: ['O tracert não ajuda aqui: switch é camada 2 e não aparece como salto. A pista está no show spanning-tree.', 'Todos têm prioridade 32768, então ganhou o menor MAC (SW-B). No SW-Core, escolha a prioridade 4096.'],
        pergunta: { texto: 'Como garantir que o switch central seja sempre a raiz?', opcoes: ['Baixar a prioridade dele (ex.: 4096); menor prioridade vence', 'Aumentar a prioridade dele para 61440', 'Trocar o MAC do switch'], certa: 0,
            explicacao: 'A raiz é o menor Bridge ID, e a prioridade vem antes do MAC. Prioridade em múltiplos de 4096 (0 a 61440). No Cisco: spanning-tree vlan 1 priority 4096 (ou spanning-tree vlan 1 root primary). Raiz no centro = caminhos mais curtos para todo mundo.' }
    },
    {
        id: 'p10-redundancia', grupo: G10, titulo: 'O cabo laranja serve para quê?', tipo: 'tutorial',
        historia: 'Agora o SW-Core é a raiz, e o cabo entre o SW-A e o SW-B fica bloqueado (luz laranja). Parece um cabo inútil. Simule a queda do cabo principal do SW-A e veja o que acontece.',
        inicio: () => redeStp({}, (r, n) => { n('SW-Core').prioridade = 4096; }),
        objetivos: [
            { texto: 'No SW-A: show spanning-tree (Fa0/1 Root, Fa0/2 BLK)', ok: ctx => cmdDe(ctx, 'SW-A', c => c.cmd === 'show-stp') },
            { texto: 'No SW-A: desligue a porta Fa0/1 (o cabo para o SW-Core)', ok: ctx => marcar(ctx, 'queda', M.porta(ap(ctx.rede, 'SW-A'), 'Fa0/1').ligada === false) },
            { texto: 'No SW-A: show spanning-tree de novo (quem virou Root?)', ok: ctx => cmdDe(ctx, 'SW-A', c => c.cmd === 'show-stp', depois(ctx, 'queda')) },
            { texto: 'No PC1: ping 192.168.1.10 (continua funcionando)', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping' && c.ok === 4, depois(ctx, 'queda')) }
        ],
        dicas: ['Selecione o SW-A e, na porta Fa0/1, desmarque "ligada".', 'O STP recalcula: a Fa0/2 do SW-A passa a ser a porta raiz (o caminho para a raiz agora é pelo SW-B).'],
        pergunta: { texto: 'Por que não tirar de vez o cabo bloqueado?', opcoes: ['Ele é o caminho reserva: se o principal cair, o STP o libera', 'Porque ele aumenta a velocidade da rede', 'Porque sem ele o STP não funciona'], certa: 0,
            explicacao: 'A porta bloqueada não manda dados, mas continua ouvindo os BPDUs. Se o caminho principal cai, ela passa a encaminhar. No 802.1D clássico isso leva de 30 a 50 s (listening e learning); no RSTP (802.1w), segundos. Aqui a bancada troca na hora.' }
    },
    {
        id: 'p10-cabo-a-mais', grupo: G10, titulo: 'Chamado: a rede travou depois que puseram um cabo a mais', tipo: 'chamado',
        historia: 'Duas salas, um switch em cada. Um técnico ligou um segundo cabo entre eles "para garantir". Desde então nenhum PC se fala. Ah, e os dois switches estão com o STP desligado.',
        inicio: () => redeCaboDuplo(),
        objetivos: [
            { texto: 'No PC1: ping 192.168.1.12 (veja o sintoma)', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping') },
            { texto: 'Conserte sem perder a redundância (os dois cabos continuam)', ok: ctx => marcar(ctx, 'ok', ctx.rede.cabos.length === 4 && pingOk(ctx.rede, 'PC1', '192.168.1.12')) },
            { texto: 'No PC1: ping 192.168.1.12 depois do conserto', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping' && c.ok === 4, depois(ctx, 'ok')) }
        ],
        dicas: ['Dois cabos entre os mesmos switches = um laço, mesmo sendo só dois aparelhos.', 'Basta ligar o STP em UM dos switches para ele bloquear um dos cabos. O certo é ligar nos dois.'],
        pergunta: { texto: 'Dois cabos entre os mesmos dois switches, sem STP. O que acontece?', opcoes: ['Laço: tempestade de broadcast e rede parada', 'O switch soma a velocidade dos dois cabos', 'O segundo cabo fica desligado sozinho'], certa: 0,
            explicacao: 'Sem STP, dois cabos entre os mesmos switches já fecham um círculo. Para somar a velocidade de cabos em paralelo existe outra coisa: o EtherChannel (agregação de links, LACP), que junta os cabos numa porta lógica só.' }
    },
    {
        id: 'p10-prova-fogo', grupo: G10, titulo: 'Prova de fogo: lenta e às vezes cai', tipo: 'chamado',
        historia: 'Na rede dos três switches há DOIS defeitos. Meta: PC1, PC2 e Servidor se falando, e o SW-Core como raiz. Método: ping (o sintoma) → show spanning-tree em cada switch (quem é a raiz? onde está o BLK?) → painel Spanning Tree. Escreva um relatório de 3 linhas por defeito (o que viu, causa, conserto) e leve à Sala de Aula. Cada dica aberta conta como um ponto de revisão.',
        inicio: () => redeStp({ stp: false }, (r, n) => { n('SW-B').prioridade = 4096; }),
        objetivos: [
            { texto: 'Rode o show spanning-tree em algum switch', ok: ctx => ctx.comandos.some(c => c.cmd === 'show-stp') },
            { texto: 'PC1 fala com PC2 e com o Servidor', ok: ({ rede }) => pingOk(rede, 'PC1', '192.168.1.12') && pingOk(rede, 'PC1', '192.168.1.10') },
            { texto: 'O SW-Core é a raiz', ok: ({ rede }) => raizNome(rede) === 'SW-Core' },
            { texto: 'STP ligado nos três switches', ok: ({ rede }) => stpTodos(rede, ['SW-Core', 'SW-A', 'SW-B']) }
        ],
        dicas: ['Passo 1: o ping fala em laço? Então olhe se o STP está ligado.', 'Passo 2: com o STP ligado, quem virou raiz? Veja a prioridade de cada switch: alguém está com valor menor que o padrão.'],
        pergunta: { texto: 'Por que deixar a prioridade 4096 num switch de canto é um problema?', opcoes: ['Ele vira a raiz e o tráfego entre os outros passa por ele, por um caminho mais longo', 'Ele para de encaminhar quadros', 'Ele bloqueia todas as portas'], certa: 0,
            explicacao: 'Os defeitos: STP desligado nos três (tempestade de broadcast) e a prioridade 4096 no SW-B, que tira a raiz do centro. Conserto: ligar o STP nos três; no SW-B voltar para 32768 e/ou pôr no SW-Core uma prioridade menor que a dele (ex.: 0 ou 4096 com o SW-B em 32768).' }
    },
    {
        id: 'p10-por-dentro', grupo: G10, titulo: 'Ver por dentro: o broadcast parando na porta laranja', tipo: 'simulacao',
        historia: 'Com o STP certo (raiz no SW-Core), acompanhe o ARP do PC1 se espalhar. Ele sai pelo SW-A, passa pelo SW-Core e desce para o SW-B. Quando o SW-B repassa para o SW-A pelo cabo de baixo, a porta laranja descarta. É assim que o laço deixa de existir.',
        inicio: () => redeStp({}, (r, n) => { n('SW-Core').prioridade = 4096; }),
        objetivos: [
            { texto: 'Troque o modo para Simulação', ok: ({ sim }) => sim.modo === 'simulacao' },
            { texto: 'No PC1: ping 192.168.1.12', ok: ctx => cmdDe(ctx, 'PC1', c => c.cmd === 'ping' && c.ok === 4) },
            { texto: 'Veja o quadro descartado na porta bloqueada (✕ "bloqueada pelo STP")', ok: ({ sim }) => sim.vistos.some(e => e.perdido && /STP/.test(e.perdido)) }
        ],
        dicas: ['Use "Próximo ▶". O ARP é roxo. Procure o ✕ vermelho chegando ao SW-A pela Fa0/2.'],
        pergunta: { texto: 'A porta bloqueada pelo STP recebe o quê?', opcoes: ['Só os BPDUs do STP; quadros de dados ela descarta', 'Tudo, mas não envia nada', 'Nada: é como se o cabo estivesse desligado'], certa: 0,
            explicacao: 'Em estado blocking, a porta descarta dados e não aprende MACs, mas continua recebendo BPDUs (as mensagens do STP), e é assim que percebe quando precisa assumir. Estados do 802.1D: blocking → listening → learning → forwarding (e disabled).' }
    }

];

// Objetivo "fixo": uma vez feito, continua ✓ (passos do tutorial). Os demais são conferidos ao vivo.
export function avaliar(missao, ctx) {
    const feitos = ctx.feitos || new Set();
    return missao.objetivos.map((o, i) => {
        if (o.fixo && feitos.has(i)) return true;
        let ok = false; try { ok = !!o.ok({ ...ctx, feitos }); } catch (e) { ok = false; }
        if (ok && o.fixo) feitos.add(i);
        return ok;
    });
}
