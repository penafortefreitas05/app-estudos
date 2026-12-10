// ============================================================
// js/lab/bolso.js - Missões de bolso: o Laboratório de Redes no celular, só com toques (FocoPro, 29/11/2026)
// ============================================================
// Fluxo de cada missão: 1) Investigar (toca no aparelho e num comando; a saída vem do motor de verdade)
// 2) Diagnosticar (escolhe a causa) 3) Consertar (escolhe a correção; o app aplica e testa; se não resolver,
// mostra o teste falhando e desfaz) 4) Explicar com suas palavras. Tudo no aparelho, sem internet.
// Progresso em localStorage (focopro_lab_bolso_missoes), que entra no backup "Salvar meu progresso".

import { esc } from '../ui.js';
import { icone } from '../icones.js';
import * as M from './motor.js';
import { calcular } from './ipv4.js';
import { MISSOES } from './missoes.js';
import { MISSOES_BOLSO, CAPITULOS } from './bolso-missoes.js';
import { criarBD } from './bolso-bd.js';
import { registrarMissaoFeita } from '../lab-feitas.js';

const CHAVE = 'focopro_lab_bolso_missoes';
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } };
const gravar = v => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) { /* sem espaço */ } };
const ICONE = { pc: '💻', notebook: '💻', servidor: '🗄️', impressora: '🖨️', switch: '🔀', roteador: '📡' };

// Embaralha sempre do mesmo jeito para a mesma missão (a certa não fica sempre na mesma posição)
function ordemFixa(n, semente) {
    let h = 0; for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
}

// ---------- terminal: os mesmos comandos da bancada, chamando o motor ----------
export function executar(rede, est, a, cmdTxt) {
    const [cmd, ...args] = cmdTxt.trim().split(/\s+/); const c = cmd.toLowerCase(); const resto = args.join(' ').toLowerCase();
    const out = [];
    const linhas = l => l.forEach(x => out.push(typeof x === 'string' ? { t: '', texto: x } : { t: x.tipo || '', texto: x.texto }));
    if (c === 'ipconfig' && resto === '/renew') {
        if (!a.dhcp) out.push({ t: '', texto: 'O aparelho está com IP estático.' });
        else {
            const r = M.obterIp(rede, est, a.id);
            out.push(r.ok ? { t: 'ok', texto: `DHCP: recebeu ${r.ip}${r.gateway ? `, gateway ${r.gateway}` : ''} do ${r.servidor}.` } : { t: 'ruim', texto: `DHCP falhou: ${r.explicacao}. Ficou com ${r.ip} (APIPA).` });
            linhas(M.ipconfig(rede, a.id));
        }
    } else if (c === 'ipconfig') linhas(M.ipconfig(rede, a.id));
    else if (c === 'ping' && /[a-z]/i.test(args[0] || '')) {
        const rn = M.resolverNome(rede, est, a.id, args[0]);
        if (!rn.ok) out.push({ t: '', texto: `Ping request could not find host ${args[0]}. Please check the name and try again.` }, { t: 'ruim', texto: `Por quê: ${rn.explicacao}.` });
        else {
            const r = M.ping(rede, est, a.id, rn.ip);
            out.push({ t: '', texto: `Pinging ${args[0]} [${rn.ip}] with 32 bytes of data:` }); linhas(r.linhas.slice(1));
            if (r.explicacao) out.push({ t: r.ok === 4 ? 'ok' : 'ruim', texto: `Por quê: o DNS (${rn.servidor}) respondeu ${rn.ip}. ${r.explicacao}` });
        }
    } else if (c === 'nslookup') linhas(M.nslookup(rede, est, a.id, args[0]).linhas);
    else if (c === 'show' && /^vlan/.test(resto)) linhas(M.vlanBrief(rede, a.id));
    else if (c === 'show' && resto === 'ip nat translations') linhas(M.traducoesNat(est, rede, a.id));
    else if (c === 'show' && resto === 'ip nat statistics') {
        out.push({ t: a.nat ? '' : 'ruim', texto: `NAT com sobrecarga (PAT): ${a.nat ? 'ligado' : 'desligado'}` });
        out.push({ t: '', texto: `Inside interfaces: ${a.portas.filter(p => p.nat === 'inside').map(p => p.nome).join(', ') || '(nenhuma)'}` });
        out.push({ t: '', texto: `Outside interfaces: ${a.portas.filter(p => p.nat === 'outside').map(p => p.nome).join(', ') || '(nenhuma)'}` });
    }
    else if ((c === 'telnet' || c === 'curl') && args[0]) {
        const seguro = /^https:/i.test(args[0]); const ip = args[0].replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        const porta = c === 'telnet' ? Number(args[1] || 23) : seguro ? 443 : 80;
        const r = M.conectar(rede, est, a.id, ip, porta);
        if (r.ok) {
            if (c === 'curl') out.push({ t: '', texto: 'HTTP/1.1 200 OK' }, { t: '', texto: `<html>Bem-vindo ao ${r.servidor.nome} (${seguro ? 'HTTPS, porta 443' : 'HTTP, porta 80'})</html>` });
            else out.push({ t: '', texto: `Connecting To ${ip}... conectado: a porta ${porta}/TCP está aberta.` });
            out.push({ t: 'ok', texto: `Por quê: ${r.explicacao}.` });
        } else {
            out.push({ t: '', texto: c === 'curl' ? `curl: (7) falha ao conectar em ${ip} porta ${porta}` : `Connecting To ${ip}...Could not open connection to the host, on port ${porta}: Connect failed` });
            out.push({ t: 'ruim', texto: `Por quê: ${r.explicacao}.` });
        }
    }
    else if (c === 'show' && /^access-lists?/.test(resto)) linhas(M.listarAcls(est, rede, a.id));
    else if (c === 'show' && /^span/.test(resto)) linhas(M.showSpanningTree(rede, a.id));
    else if (c === 'show' && resto === 'dns') {
        const d = a.servicoDns;
        if (!d) out.push({ t: '', texto: 'Este aparelho não tem serviço DNS.' });
        else { out.push({ t: d.ativo ? 'ok' : 'ruim', texto: `Serviço DNS: ${d.ativo ? 'LIGADO' : 'DESLIGADO'}` }); Object.entries(d.registros || {}).forEach(([k, v]) => out.push({ t: '', texto: `A  ${k} → ${v}` })); }
    }
    else if (c === 'show' && resto === 'servicos') {
        const sv = a.servicos || {};
        M.SERVICOS.forEach(x => out.push({ t: sv[x.k] ? 'ok' : 'ruim', texto: `${x.nome.padEnd(20)} porta ${String(x.porta).padEnd(4)} ${sv[x.k] ? 'ouvindo' : 'desligado'}` }));
    }
    else if (c === 'ping') {
        const r = M.ping(rede, est, a.id, args[0]);
        linhas(r.linhas);
        if (r.explicacao) out.push({ t: r.ok === 4 ? 'ok' : 'ruim', texto: `Por quê: ${r.explicacao}` });
        (r.avisos || []).forEach(x => out.push({ t: 'aviso', texto: `⚠ ${x}` }));
    } else if (c === 'tracert') linhas(M.tracert(rede, est, a.id, args[0]).linhas);
    else if (c === 'show' && resto === 'ip route') {
        M.atualizarLinhas(rede);
        out.push({ t: '', texto: 'Codes: C - connected, S - static, S* - default' });
        M.interfaces(a).filter(p => p.ip && p.ligada && !p.semLinha).forEach(p => { const k = calcular(p.ip, p.prefixo); out.push({ t: '', texto: `C  ${k.rede}/${p.prefixo} ${p.nome}` }); });
        (a.rotas || []).forEach(r => out.push({ t: '', texto: `${r.prefixo === 0 ? 'S*' : 'S '} ${r.rede}/${r.prefixo} via ${r.proximo}` }));
    } else if (c === 'show' && resto === 'ip interface brief') {
        out.push({ t: '', texto: 'Interface IP              Status' });
        M.interfaces(a).forEach(p => { const e = M.estadoPorta(rede, a, a.portas.find(x => x.nome === (p.fisica || p.nome))); out.push({ t: '', texto: `${p.nome.padEnd(10)}${(p.ip || 'sem IP').padEnd(16)}${e === 'up' ? 'up' : e === 'admin' ? 'adm down' : 'down'}` }); });
    } else if (c === 'show' && resto === 'interfaces status') {
        out.push({ t: '', texto: 'Porta   Status        Ligado a' });
        a.portas.forEach(p => {
            const cb = M.caboDa(rede, a.id, p.nome); if (!cb && p.ligada) return;
            const ponta = cb ? (cb.a.id === a.id ? cb.b : cb.a) : null; const outro = ponta ? M.aparelho(rede, ponta.id) : null;
            const e = M.estadoPorta(rede, a, p);
            out.push({ t: e === 'admin' ? 'ruim' : '', texto: `${p.nome.padEnd(8)}${(e === 'up' ? 'connected' : e === 'admin' ? 'disabled' : 'notconnect').padEnd(14)}${outro ? outro.nome : '-'}` });
        });
    } else if (c === 'show' && resto === 'dhcp') {
        const s = a.servicoDhcp;
        if (!s) out.push({ t: '', texto: 'Este aparelho não tem serviço DHCP.' });
        else {
            out.push({ t: s.ativo ? 'ok' : 'ruim', texto: `Serviço DHCP: ${s.ativo ? 'LIGADO' : 'DESLIGADO'}` });
            (s.pools || []).forEach((p, i) => out.push({ t: '', texto: `Pool ${i + 1}: ${p.inicio} a ${p.fim} /${p.prefixo} · gateway ${p.gateway || '(vazio)'}` }));
            const conc = Object.values(s.concessoes || {});
            out.push({ t: '', texto: `Concessões: ${conc.length}${conc.length ? ` (${conc.join(', ')})` : ''}` });
        }
    } else out.push({ t: '', texto: 'Comando não disponível aqui.' });
    return out;
}
// Rótulo humano de cada comando: diz o que ele faz e entre quem (ex.: "Ping de PC3 para PC1").
// O comando real continua aparecendo embaixo, pequeno, para o aluno aprender a escrever.
// `donos` = quem tem cada IP no começo da missão (não revela defeito: só diz de quem é o endereço).
function descreverCmd(donos, de, c) {
    const [cmd, ...args] = c.trim().split(/\s+/); const k = cmd.toLowerCase(); const resto = args.join(' ').toLowerCase();
    const limpo = (args[0] || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const alvo = /[a-z]/i.test(limpo) ? `o nome ${limpo}` : (donos[limpo] && donos[limpo] !== de ? donos[limpo] : limpo);
    if (k === 'ping') return `Ping de ${de} para ${alvo}`;
    if (k === 'tracert') return `Caminho de ${de} até ${alvo}`;
    if (k === 'curl') return `${de} abre ${alvo} por ${/^https:/i.test(args[0] || '') ? 'HTTPS (porta 443)' : 'HTTP (porta 80)'}`;
    if (k === 'telnet') return `${de} testa a porta ${args[1] || 23} de ${alvo}`;
    if (k === 'nslookup') return `${de} pergunta ao DNS: ${args[0]}`;
    if (k === 'ipconfig') return resto === '/renew' ? `${de} pede um IP novo ao DHCP` : `Ver o IP, a máscara e o gateway de ${de}`;
    const show = { 'ip route': 'Ver a tabela de rotas', 'ip interface brief': 'Ver as interfaces e os IPs', 'interfaces status': 'Ver o estado das portas e o que está ligado em cada uma', 'vlan brief': 'Ver as VLANs e as portas de cada uma',
        'dhcp': 'Ver o serviço DHCP', 'dns': 'Ver os registros do DNS', 'servicos': 'Ver os serviços e as portas abertas', 'ip nat statistics': 'Ver o resumo do NAT', 'ip nat translations': 'Ver as traduções do NAT',
        'access-lists': 'Ver as regras do firewall (ACL)', 'access-list': 'Ver as regras do firewall (ACL)', 'spanning-tree': 'Ver o STP (quem é a raiz e quais portas bloqueiam)' };
    if (k === 'show' && show[resto]) return `${show[resto]} em ${de}`;
    return c;
}

export function abrirBolso() {
    if (document.querySelector('.bolso')) return;
    let m = null, rede = null, est = null, donos = {}, fase = 'mapa', sel = null, saida = [], pistas = [], passos = 0, errosDiag = 0, errosFix = 0, tentouDiag = new Set(), tentouFix = new Set(), msgFix = null, ultimoTeste = null;

    const bd = criarBD();
    const el = document.createElement('div');
    el.className = 'bolso';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Missões de bolso');
    document.body.appendChild(el);
    document.body.classList.add('modo-bancada');

    const fechar = () => { el.remove(); document.body.classList.remove('modo-bancada'); document.removeEventListener('keydown', teclas); };
    const teclas = ev => { if (ev.key === 'Escape') { if (fase === 'mapa') fechar(); else { fase = 'mapa'; desenhar(); } } };
    document.addEventListener('keydown', teclas);

    function iniciar(mb) {
        const base = MISSOES.find(x => x.id === mb.base);
        m = mb; rede = base.inicio(); est = M.novoEstado(); donos = {}; rede.aparelhos.forEach(a => M.interfaces(a).forEach(p => { if (p.ip && !donos[p.ip]) donos[p.ip] = a.nome; })); fase = 'investigar'; sel = null; saida = []; pistas = []; passos = 0; errosDiag = 0; errosFix = 0; tentouDiag = new Set(); tentouFix = new Set(); msgFix = null; ultimoTeste = null;
        sel = (m.comandos[0] || [])[0] || null;
        desenhar();
    }

    // ---------- mapa da rede (SVG que cabe na largura do celular) ----------
    function mapaSvg() {
        const as = rede.aparelhos; const xs = as.map(a => a.x), ys = as.map(a => a.y);
        const minX = Math.min(...xs) - 50, maxX = Math.max(...xs) + 50, minY = Math.min(...ys) - 40, maxY = Math.max(...ys) + 50;
        const cabos = rede.cabos.map(c => {
            const A = M.aparelho(rede, c.a.id), B = M.aparelho(rede, c.b.id); if (!A || !B) return '';
            // Verde = enlace ligado; vermelho tracejado = enlace parado. Pedido do Nathan (30/11): a cor ajuda a
            // começar a investigar; o comando (show interfaces status) confirma e explica o porquê.
            const ok = M.estadoPorta(rede, A, M.porta(A, c.a.porta)) === 'up';
            return `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="bo-cabo${ok ? '' : ' parado'}"/>`;
        }).join('');
        const nos = as.map(a => `<g class="bo-no${a.nome === sel ? ' sel' : ''}${m.comandos.some(([n]) => n === a.nome) ? ' tem' : ''}" data-no="${esc(a.nome)}" transform="translate(${a.x},${a.y})" tabindex="0" role="button" aria-label="${esc(a.nome)}">
            <circle r="26"/><text class="bo-ic" y="8">${ICONE[a.tipo] || '•'}</text><text class="bo-nome" y="44">${esc(a.nome)}</text></g>`).join('');
        return `<svg class="bo-mapa" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" preserveAspectRatio="xMidYMid meet">${cabos}${nos}</svg>`;
    }
    const terminal = linhas => `<pre class="bo-term">${linhas.map(l => `<span class="${l.t}">${esc(l.texto)}</span>`).join('\n')}</pre>`;

    function telaMapa() {
        const prog = ler();
        const feitas = MISSOES_BOLSO.filter(x => prog[x.id]).length + bd.feitas();
        return `<header class="bo-topo"><div><p class="bo-faixa">${icone('celular')}Missões de bolso</p><p class="bo-sub">${feitas} de ${MISSOES_BOLSO.length + bd.total} feitas · funciona sem internet</p></div><button type="button" class="bo-x" data-acao="fechar" aria-label="Fechar">✕</button></header>
        <div class="bo-corpo">
            <p class="bo-intro">Chamados de rede de verdade, só com toques: investigue, diga a causa, conserte e prove com um teste.</p>
            ${CAPITULOS.map(cap => {
                const lista = MISSOES_BOLSO.filter(x => x.cap === cap.id);
                return `<section class="bo-cap"><h3>${esc(cap.titulo)}</h3><p class="bo-cap-sub">${esc(cap.sub)}</p>
                ${lista.map((x, i) => {
                    const p = prog[x.id]; const liberada = i === 0 || prog[lista[i - 1].id] || p;
                    return `<button type="button" class="bo-item${p ? ' feita' : ''}" data-missao="${x.id}" ${liberada ? '' : 'disabled'}>
                        <span class="bo-item-ic">${p ? '✓' : liberada ? '▶' : icone('cadeado')}</span><span class="bo-item-txt">${esc(x.titulo)}${p ? `<small>${p.errosDiag + p.errosFix === 0 ? 'de primeira' : `${p.errosDiag + p.errosFix} erro(s)`} · ${p.passos} comando(s)</small>` : ''}</span></button>`;
                }).join('')}</section>`;
            }).join('')}
            ${bd.secaoMapa()}
        </div>`;
    }

    function cabecalhoMissao() {
        const etapas = [['investigar', 'Investigar'], ['diagnosticar', 'Causa'], ['consertar', 'Consertar'], ['fim', 'Explicar']];
        const i = etapas.findIndex(([k]) => k === fase);
        return `<header class="bo-topo"><button type="button" class="bo-voltar" data-acao="mapa" aria-label="Voltar às missões">‹</button>
            <div class="bo-tit"><p class="bo-faixa">${esc(CAPITULOS.find(c => c.id === m.cap).titulo.split(' · ')[0])}</p><p class="bo-nome-m">${esc(m.titulo)}</p></div>
            <button type="button" class="bo-x" data-acao="fechar" aria-label="Fechar">✕</button></header>
            <ol class="bo-etapas">${etapas.map(([k, t], j) => `<li class="${j < i ? 'ok' : j === i ? 'agora' : ''}">${t}</li>`).join('')}</ol>`;
    }

    function telaInvestigar() {
        const a = rede.aparelhos.find(x => x.nome === sel);
        const cmds = m.comandos.filter(([n]) => n === sel);
        return `${cabecalhoMissao()}<div class="bo-corpo">
            <p class="bo-chamado">📞 ${esc(m.chamado)}</p>
            ${mapaSvg()}
            <p class="bo-dica-mapa">1) Toque num aparelho do mapa (borda azul = tem comando). 2) Escolha o que rodar nele. 3) Leia a saída.</p>
            <div class="bo-cmds">${a ? `<p class="bo-rot">${ICONE[a.tipo] || ''} ${esc(a.nome)}: o que rodar aqui?</p>` : ''}
                ${cmds.length ? cmds.map(([, c]) => `<button type="button" class="bo-cmd" data-cmd="${esc(c)}"><span class="bo-cmd-t">${esc(descreverCmd(donos, sel, c))}</span><code>${esc(c)}</code></button>`).join('') : '<p class="bo-vazio">Nenhum comando útil neste aparelho. Toque num aparelho com borda azul.</p>'}
            </div>
            ${saida.length ? terminal(saida) : ''}
            ${pistas.length > 1 ? `<details class="bo-pistas"><summary>Pistas que você já viu (${pistas.length})</summary>${pistas.map(p => `<p>${esc(descreverCmd(donos, p.de, p.cmd))}<br><code>${esc(p.cmd)}</code></p>`).join('')}</details>` : ''}
        </div>
        <footer class="bo-rodape"><button type="button" class="bo-principal" data-acao="diagnosticar" ${passos ? '' : 'disabled'}>Já sei a causa →</button></footer>`;
    }

    function telaDiagnosticar() {
        const d = m.diagnostico; const ordem = ordemFixa(d.opcoes.length, m.id + 'd');
        const acertou = tentouDiag.has(d.certa);
        return `${cabecalhoMissao()}<div class="bo-corpo">
            <p class="bo-pergunta">${esc(d.pergunta)}</p>
            <div class="bo-ops">${ordem.map(i => {
                const tentou = tentouDiag.has(i); const cls = tentou ? (i === d.certa ? ' certa' : ' errada') : '';
                return `<button type="button" class="bo-op${cls}" data-diag="${i}" ${acertou || tentou ? 'disabled' : ''}>${esc(d.opcoes[i])}</button>`;
            }).join('')}</div>
            ${acertou ? `<p class="bo-porque">✓ ${esc(d.porque)}</p>` : tentouDiag.size ? '<p class="bo-aviso">Não é isso. Escolha outra ou volte a investigar: as pistas continuam lá.</p>' : ''}
        </div>
        <footer class="bo-rodape">${acertou ? '<button type="button" class="bo-principal" data-acao="consertar">Consertar →</button>' : '<button type="button" class="bo-sec" data-acao="investigar">‹ Investigar mais</button>'}</footer>`;
    }

    function telaConsertar() {
        const ordem = ordemFixa(m.consertos.length, m.id + 'c');
        return `${cabecalhoMissao()}<div class="bo-corpo">
            <p class="bo-pergunta">Qual conserto você aplica? O app aplica e roda o teste: <b>${esc(descreverCmd(donos, m.teste[0], m.teste[1]))}</b><br><code>${esc(m.teste[1])}</code></p>
            <div class="bo-ops">${ordem.map(i => `<button type="button" class="bo-op${tentouFix.has(i) ? ' errada' : ''}" data-fix="${i}" ${tentouFix.has(i) ? 'disabled' : ''}>${esc(m.consertos[i].texto)}</button>`).join('')}</div>
            ${msgFix ? `<p class="bo-aviso">✕ Não resolve o chamado. ${esc(msgFix)} A rede voltou ao estado anterior.</p>${terminal(ultimoTeste)}` : ''}
        </div>`;
    }

    function telaFim() {
        const p = ler()[m.id] || {};
        const total = errosDiag + errosFix;
        const lista = MISSOES_BOLSO; const prox = lista[lista.findIndex(x => x.id === m.id) + 1];
        return `${cabecalhoMissao()}<div class="bo-corpo">
            <p class="bo-ok">✓ Resolvido! O teste passou.</p>
            ${terminal(ultimoTeste || [])}
            <p class="bo-placar">${total === 0 ? '🎯 De primeira' : `${total} erro(s) até acertar`} · ${passos} comando(s) de investigação</p>
            <p class="bo-licao"><b>Para levar:</b> ${esc(m.licao)}</p>
            <label class="bo-rot" for="bo-explica">Explique com suas palavras (3 linhas: o que viu, a causa, como provou)</label>
            <textarea id="bo-explica" class="bo-explica" rows="4" placeholder="Ex.: o ping dava timeout... a causa era...">${esc(p.explicacao || '')}</textarea>
        </div>
        <footer class="bo-rodape"><button type="button" class="bo-sec" data-acao="mapa">Missões</button>${prox ? `<button type="button" class="bo-principal" data-missao="${prox.id}">Próxima →</button>` : ''}</footer>`;
    }

    function desenhar() {
        el.innerHTML = fase === 'bd' ? bd.html() : fase === 'mapa' ? telaMapa() : fase === 'investigar' ? telaInvestigar() : fase === 'diagnosticar' ? telaDiagnosticar() : fase === 'consertar' ? telaConsertar() : telaFim();
        const t = el.querySelector('.bo-term'); if (t && fase === 'investigar') t.scrollIntoView({ block: 'nearest' });
    }

    function salvarFeita() {
        const prog = ler();
        prog[m.id] = { feita: true, em: new Date().toISOString(), passos, errosDiag, errosFix, explicacao: (prog[m.id] && prog[m.id].explicacao) || '' }; registrarMissaoFeita(CHAVE, m.id);
        gravar(prog);
    }
    function salvarExplicacao() {
        const ta = el.querySelector('#bo-explica'); if (!ta || !m) return;
        const prog = ler(); if (prog[m.id]) { prog[m.id].explicacao = ta.value.slice(0, 1200); gravar(prog); }
    }

    el.addEventListener('click', async ev => {
        const tbd = ev.target.closest('[data-bd]');
        if (tbd) {
            if (tbd.disabled) return;
            const r = await bd.clique(tbd, desenhar);
            if (r === 'fechar') { bd.salvarExplicacao(el); fechar(); return; }
            if (r === 'mapa') { bd.salvarExplicacao(el); fase = 'mapa'; } else fase = 'bd';
            desenhar(); return;
        }
        const t = ev.target.closest('[data-acao],[data-missao],[data-no],[data-cmd],[data-diag],[data-fix]'); if (!t || t.disabled) return;
        if (t.dataset.acao === 'fechar') { salvarExplicacao(); fechar(); return; }
        if (t.dataset.acao === 'mapa') { salvarExplicacao(); fase = 'mapa'; desenhar(); return; }
        if (t.dataset.missao) { salvarExplicacao(); iniciar(MISSOES_BOLSO.find(x => x.id === t.dataset.missao)); return; }
        if (t.dataset.acao === 'investigar') { fase = 'investigar'; desenhar(); return; }
        if (t.dataset.acao === 'diagnosticar') { fase = 'diagnosticar'; desenhar(); return; }
        if (t.dataset.acao === 'consertar') { fase = 'consertar'; desenhar(); return; }
        if (t.dataset.no) { sel = t.dataset.no; saida = []; desenhar(); return; }
        if (t.dataset.cmd) {
            const a = rede.aparelhos.find(x => x.nome === sel);
            saida = [{ t: 'cmd', texto: `${a.nome}> ${t.dataset.cmd}` }, ...executar(rede, est, a, t.dataset.cmd)];
            passos++; pistas.push({ de: a.nome, cmd: t.dataset.cmd }); desenhar(); return;
        }
        if (t.dataset.diag) { const i = Number(t.dataset.diag); tentouDiag.add(i); if (i !== m.diagnostico.certa) errosDiag++; desenhar(); return; }
        if (t.dataset.fix) {
            const i = Number(t.dataset.fix); const c = m.consertos[i];
            const antes = JSON.parse(JSON.stringify({ aparelhos: rede.aparelhos, cabos: rede.cabos }));
            c.faz(rede); M.limparTabelas(est);
            const ta = rede.aparelhos.find(x => x.nome === m.teste[0]);
            ultimoTeste = [{ t: 'cmd', texto: `${ta.nome}> ${m.teste[1]}` }, ...executar(rede, est, ta, m.teste[1])];
            if (m.resolvido(rede)) { msgFix = null; fase = 'fim'; salvarFeita(); }
            else { errosFix++; tentouFix.add(i); msgFix = c.porque || ''; rede.aparelhos = antes.aparelhos; rede.cabos = antes.cabos; M.limparTabelas(est); }
            desenhar(); return;
        }
    });
    el.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-no]')) { ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
    el.addEventListener('input', ev => { if (ev.target.id === 'bo-explica') salvarExplicacao(); if (ev.target.id === 'bd-explica') bd.salvarExplicacao(el); });
    desenhar();
}
