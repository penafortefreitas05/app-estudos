// ============================================================
// js/meu-dia.js - Tela "Meu dia": acertos de hoje e dos últimos 7 dias (FocoPro)
// ============================================================
import { diaLocal } from './storage.js';
import { icone } from './icones.js';

const NOMES_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function vazio() { return { n: 0, ac: 0 }; }

/**
 * Soma as respostas por dia. "Nova" = primeira resposta daquela questão na vida;
 * "revisão" = a questão já tinha resposta antes (no período ou antes dele).
 * linhas: [{questao_id, acertou, created_at}] em ordem de data. jaVistas: Set de ids.
 */
export function resumirPorDia(linhas, jaVistas, dias = 7, agora = Date.now()) {
    const lista = [];
    for (let i = dias - 1; i >= 0; i--) {
        const d = new Date(agora);
        d.setDate(d.getDate() - i);
        lista.push({ dia: diaLocal(d.getTime()), data: d, nova: vazio(), revisao: vazio() });
    }
    const porDia = new Map(lista.map(x => [x.dia, x]));
    const vistas = new Set(jaVistas || []);
    [...linhas]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .forEach(l => {
            const id = String(l.questao_id);
            const dia = porDia.get(diaLocal(new Date(l.created_at).getTime()));
            const ehNova = !vistas.has(id);
            vistas.add(id);
            if (!dia) return;
            const alvo = ehNova ? dia.nova : dia.revisao;
            alvo.n += 1;
            if (l.acertou) alvo.ac += 1;
        });
    return lista;
}

/**
 * Junta as respostas da nuvem com as que ainda esperam na fila do aparelho (sem repetir).
 * Antes o Meu dia lia só a nuvem: respostas feitas e ainda não enviadas ficavam de fora do total.
 */
/**
 * v246: Meu dia sem internet. As respostas feitas sem sinal ficam na fila do aparelho (com data e hora);
 * elas viram as linhas do dia. "Já vista" = a questão tinha tentativas além das que estão na fila.
 * Dias anteriores já enviados à nuvem não aparecem aqui (só voltam com sinal) — a tela avisa.
 */
export function dadosLocaisMeuDia(pendentes, historico) {
    const naFila = {};
    (pendentes || []).forEach(l => { const id = String(l.questao_id); naFila[id] = (naFila[id] || 0) + 1; });
    const jaVistas = new Set(Object.keys(historico || {}).filter(id => (Number(historico[id] && historico[id].tentativas) || 0) > (naFila[id] || 0)));
    return { linhas: [...(pendentes || [])], jaVistas };
}

export function juntarComPendentes(linhasNuvem, pendentes) {
    const vistas = new Set((linhasNuvem || []).map(l => `${l.questao_id}|${new Date(l.created_at).getTime()}`));
    const extras = (pendentes || []).filter(l => !vistas.has(`${l.questao_id}|${new Date(l.created_at).getTime()}`));
    return { linhas: [...(linhasNuvem || []), ...extras], pendentes: extras.length };
}

function pct(b) { return b.n ? Math.round(b.ac * 100 / b.n) : null; }
function classePct(p) { return p == null ? '' : (p >= 70 ? 'alta' : (p >= 50 ? 'media' : 'baixa')); }

// v251 (pedido do Nathan, 01/12): missões do Laboratório e de bolso também contam como trabalho do dia
function linhaLab(hoje, semana) {
    const n = hoje.lab + hoje.bolso;
    const sem = semana.reduce((x, d) => x + d.lab + d.bolso, 0);
    const partes = [hoje.lab && `${hoje.lab} no Laboratório`, hoje.bolso && `${hoje.bolso} de bolso`].filter(Boolean).join(', ');
    return `<div class="dia-linha dia-lab">
        <span class="dia-rotulo">🧪 Missões</span>
        <span class="dia-detalhe">${n ? `<strong>${n}</strong> ${n === 1 ? 'concluída' : 'concluídas'} (${partes})` : 'nenhuma ainda'} · ${sem} nos últimos 7 dias</span>
        <span class="dia-pct">${n || '—'}</span>
    </div>`;
}

function linhaGrupo(rotulo, b) {
    const p = pct(b);
    const detalhe = b.n
        ? `<strong>${b.ac}</strong> de <strong>${b.n}</strong> certas · ${b.n - b.ac} erradas`
        : 'nenhuma ainda';
    return `<div class="dia-linha">
        <span class="dia-rotulo">${rotulo}</span>
        <span class="dia-detalhe">${detalhe}</span>
        <span class="dia-pct ${classePct(p)}">${p == null ? '—' : p + '%'}</span>
    </div>`;
}

// Regra da fila (13/11/2026): meta diária de questões novas. Com a fila vencida acima de 30,
// a meta cai para 10 até a fila baixar (evita bola de neve de revisão).
export const META_NOVAS = 15;
export const META_NOVAS_FILA_CHEIA = 10;
export const LIMITE_FILA_CHEIA = 30;
export function metaDeNovas(vencidas = 0) { return vencidas > LIMITE_FILA_CHEIA ? META_NOVAS_FILA_CHEIA : META_NOVAS; }

export function renderizarMeuDia(raiz, dias, { vencidas = 0, lab = null } = {}) {
    const hoje = dias[dias.length - 1];
    const total = { n: hoje.nova.n + hoje.revisao.n, ac: hoje.nova.ac + hoje.revisao.ac };
    const pTotal = pct(total);
    const labHoje = lab ? lab[lab.length - 1] : null;
    const nLab = labHoje ? labHoje.lab + labHoje.bolso : 0;
    const semLab = lab ? lab.reduce((x, d) => x + d.lab + d.bolso, 0) : 0;
    // v262 (acabamento): o dia em 3 números grandes + uma linha de total, no lugar de 4 caixas com "nenhuma ainda"
    const tile = (ic, rotulo, n, sub, cls = '') => `<div class="dia-tile ${cls}"><span class="dia-tile-rot">${ic}${rotulo}</span><strong class="dia-tile-n">${n}</strong><span class="dia-tile-sub">${sub}</span></div>`;
    const subGrupo = (b) => { const p = pct(b); return b.n ? `<span class="dia-pct ${classePct(p)}">${p}%</span> de acerto` : 'ainda nada'; };
    let html = `<div class="dia-hoje dia-hoje-v2">
        <p class="dia-total-linha">${total.n ? `<strong>${total.n}</strong> ${total.n === 1 ? 'questão' : 'questões'} hoje · <span class="dia-pct ${classePct(pTotal)}">${pTotal}%</span> de acerto` : 'Nenhuma questão hoje ainda'}</p>
        <div class="dia-tiles">
            ${tile(icone('repetir', 'ic-azul'), 'Revisão', hoje.revisao.n, subGrupo(hoje.revisao))}
            ${tile(icone('estrela', 'ic-amarelo'), 'Novas', hoje.nova.n, subGrupo(hoje.nova))}
            ${lab ? tile(icone('frasco'), 'Missões', nLab, `${semLab} em 7 dias`, 'dia-tile-lab') : ''}
        </div>
    </div>
    <h4 class="dia-subtitulo">Últimos 7 dias</h4>
    <div class="dia-semana">`;
    dias.forEach((d, i) => {
        const t = { n: d.nova.n + d.revisao.n, ac: d.nova.ac + d.revisao.ac };
        const p = pct(t);
        const rot = i === dias.length - 1 ? 'hoje' : NOMES_DIA[d.data.getDay()];
        const nl = lab ? lab[i].lab + lab[i].bolso : 0;
        html += `<div class="dia-col${i === dias.length - 1 ? ' dia-col-hoje' : ''}" title="${t.n ? `${t.ac} de ${t.n} certas (${d.revisao.n} revisão, ${d.nova.n} novas)` : 'sem questões'}">
            <span class="dia-barra-caixa"><span class="dia-barra ${classePct(p)}" style="height:${p == null ? 0 : Math.max(p, 4)}%"></span></span>
            <span class="dia-col-pct">${p == null ? '—' : p + '%'}</span>
            <span class="dia-col-n">${t.n}</span>
            <span class="dia-col-rot">${rot}</span>
            ${lab ? `<span class="dia-col-lab" title="Missões concluídas no Laboratório e de bolso">${nl ? `${icone('frasco')}${nl}` : ''}</span>` : ''}
        </div>`;
    });
    html += `</div><details class="dia-como-ler"><summary>Como ler</summary><p class="dia-nota">A altura da barra é o acerto do dia; o número embaixo, quantas questões. Revisão = questão que você já tinha respondido; nova = a primeira vez${lab ? `; ${icone('frasco')} = missões do Laboratório e de bolso (a mesma missão conta uma vez por dia)` : ''}.</p></details>`;
    raiz.innerHTML = html;
}
