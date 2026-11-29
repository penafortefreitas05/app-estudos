// ==================== PERSONAGEM (v230): o seu nível e 5 atributos tirados dos seus dados ====================
// Cada barra tem uma conta explícita (nada inventado). Toque numa barra para ver como ela é calculada.
// Imagem provisória: recorte do mockup da Sala Design (img/personagem.webp). Troca quando a arte final chegar.
import { situacaoDaConta } from './conta.js';
import { carregarDiasDeEstudo } from './storage.js';

const STATUS_RECUPERADO = new Set(['superado', 'dominada']);
const JANELA_DIAS = 14;
// Progresso do Laboratório (as mesmas chaves que cada laboratório grava neste aparelho)
const CHAVES_LAB = ['focopro_lab_missoes', 'focopro_lab_so_missoes', 'focopro_lab_bd_missoes', 'focopro_lab_es_missoes'];
let totalLab = null; // descoberto lendo as listas de missões (carregadas sob demanda)

function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const pct = (a, b) => (b > 0 ? Math.round((a * 100) / b) : 0);

function diaLocal(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

function missoesFeitasLab() {
    let n = 0;
    CHAVES_LAB.forEach(k => {
        try {
            const t = JSON.parse(localStorage.getItem(k) || '{}');
            Object.entries(t).forEach(([id, v]) => { if (id !== 'p0-primeiros-passos' && v && (v.feita || v.melhor != null)) n++; });
        } catch (e) { /* sem dados */ }
    });
    return n;
}

async function contarMissoesLab() {
    if (totalLab !== null) return totalLab;
    try {
        const [r, so, bd, es] = await Promise.all([import('./lab/missoes.js'), import('./lab/so-missoes.js'), import('./lab/bd-missoes.js'), import('./lab/es-missoes.js')]);
        totalLab = r.MISSOES.filter(m => m.id !== 'p0-primeiros-passos').length
            + so.MISSOES_SO.length + so.MISSOES_MEM.length + so.MISSOES_DL.length
            + bd.MISSOES_BD.length + bd.MISSOES_TX.length + bd.MISSOES_NF.length + es.MISSOES_ES.length;
    } catch (e) { totalLab = 0; }
    return totalLab;
}

/** Os 5 atributos. Exportado para teste. */
export function calcularAtributos(questoes, historico, opcoes = {}) {
    const hoje = opcoes.hoje || new Date();
    let respondidas = 0, certasComCerteza = 0, jaErradas = 0, recuperadas = 0;
    (questoes || []).forEach(q => {
        const h = historico && historico[String(q.id)];
        if (!h || !(Number(h.tentativas) > 0)) return;
        respondidas++;
        if (h.ultimaResposta === 'certo' && h.ultimaConfianca === 'certeza') certasComCerteza++;
        if ((h.erros || 0) > 0) { jaErradas++; if (STATUS_RECUPERADO.has(h.status)) recuperadas++; }
    });
    const total = (questoes || []).length;
    const dias = opcoes.dias || carregarDiasDeEstudo();
    let estudados = 0;
    for (let i = 0; i < JANELA_DIAS; i++) { const d = new Date(hoje); d.setDate(d.getDate() - i); if (dias.has(diaLocal(d))) estudados++; }
    const labFeitas = opcoes.labFeitas != null ? opcoes.labFeitas : missoesFeitasLab();
    const labTotal = opcoes.labTotal != null ? opcoes.labTotal : totalLab;
    return [
        { id: 'precisao', nome: 'Precisão', icone: '🎯', valor: pct(certasComCerteza, respondidas), detalhe: `${certasComCerteza} de ${respondidas}`,
          conta: 'Das questões que você já respondeu, quantas estão certas na última resposta E com "Tenho certeza". Acertar na dúvida não conta.' },
        { id: 'recuperacao', nome: 'Recuperação', icone: '🔁', valor: pct(recuperadas, jaErradas), detalhe: `${recuperadas} de ${jaErradas}`,
          conta: 'Das questões que você já errou alguma vez, quantas você superou depois na revisão (superada ou dominada).' },
        { id: 'cobertura', nome: 'Cobertura', icone: '🗺️', valor: pct(respondidas, total), detalhe: `${respondidas} de ${total}`,
          conta: 'Quanto do banco de questões carregado você já respondeu pelo menos uma vez.' },
        { id: 'consistencia', nome: 'Consistência', icone: '📅', valor: pct(estudados, JANELA_DIAS), detalhe: `${estudados} de ${JANELA_DIAS} dias`,
          conta: `Em quantos dos últimos ${JANELA_DIAS} dias você estudou (respondeu pelo menos uma questão).` },
        { id: 'laboratorio', nome: 'Laboratório', icone: '🧪', valor: labTotal ? pct(labFeitas, labTotal) : 0, detalhe: labTotal ? `${labFeitas} de ${labTotal} missões` : `${labFeitas} missões`,
          conta: 'Missões do Laboratório concluídas neste aparelho (Redes, SO, BD e ES). O progresso do Laboratório ainda não vai para a nuvem.' }
    ];
}

const cor = v => (v >= 70 ? '#34d399' : v >= 50 ? '#fbbf24' : '#60a5fa');
let aberto = null;

export function renderizarPersonagem(questoes, historico) {
    const raiz = document.getElementById('painel-personagem');
    if (!raiz) return;
    const desenhar = () => {
        const s = situacaoDaConta(questoes, historico);
        const atr = calcularAtributos(questoes, historico);
        const falta = s.proximo ? `faltam <b>${s.falta}</b> para ${esc(s.proximo.nome)}` : 'nível máximo';
        raiz.innerHTML = `
            <div class="pers-cartao">
                <div class="pers-figura"><img src="img/personagem.webp" alt="" width="245" height="400" loading="lazy" decoding="async"></div>
                <div class="pers-info">
                    <p class="pers-nivel"><span class="pers-selo" aria-hidden="true">★</span> Nível ${s.indice + 1} · ${esc(s.nome)}</p>
                    <p class="pers-pontos"><b>${s.pontos}</b> pontos · ${falta}</p>
                    <span class="pers-barra-nivel" role="progressbar" aria-valuenow="${s.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso até o próximo nível"><span style="width:${s.pct}%"></span></span>
                </div>
                    <ul class="pers-atributos">
                        ${atr.map(a => `<li><button type="button" class="pers-atr${aberto === a.id ? ' aberto' : ''}" data-atr="${a.id}" aria-expanded="${aberto === a.id}">
                            <span class="pers-atr-ic" aria-hidden="true">${a.icone}</span>
                            <span class="pers-atr-nome">${esc(a.nome)}</span>
                            <span class="pers-atr-barra"><span style="width:${a.valor}%;background:${cor(a.valor)}"></span></span>
                            <span class="pers-atr-valor">${a.valor}%</span></button>
                            ${aberto === a.id ? `<p class="pers-atr-conta">${esc(a.conta)} <b>Agora: ${esc(a.detalhe)}.</b></p>` : ''}</li>`).join('')}
                    </ul>
                    ${s.emQueda ? `<p class="pers-aviso">Você errou questões que estavam dominadas: o nível fica, mas só volta a avançar quando recuperar ${s.faltaParaManter} pontos.</p>` : ''}
            </div>`;
    };
    if (!raiz.dataset.ligado) {
        raiz.dataset.ligado = '1';
        raiz.addEventListener('click', ev => {
            const b = ev.target.closest('[data-atr]'); if (!b) return;
            aberto = aberto === b.dataset.atr ? null : b.dataset.atr; desenhar();
        });
    }
    desenhar();
    if (totalLab === null) contarMissoesLab().then(() => desenhar());
}
