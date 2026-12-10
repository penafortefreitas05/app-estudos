// ==================== PERSONAGEM (v230 → v232): nível real + 5 atributos tirados dos dados ====================
// Fórmulas propostas em claude/05-app-e-design/avatar-atributos-proposta-central-29-11.md (aprovação do Nathan).
// Regra: com base pequena o atributo fica "em medição" (sem %), nunca uma nota inventada.
// A imagem é ESTÁTICA (render 3D da Sala Design). O "inclinar" ao arrastar é só um efeito visual, não um modelo 3D.
import { situacaoDaConta } from './conta.js';
import { icone } from './icones.js';

const STATUS_RECUPERADO = new Set(['superado', 'dominada']);
const MIN_BASE = 30;          // respostas mínimas para mostrar % (v245: era 10; amostra pequena dava 100% enganoso)
const MIN_SIMULADOS = 3;      // Estratégia: média dos 3 últimos simulados
const CHAVE_SIMULADOS = 'appEstudos_Simulados';
const ehRLM = m => /racioc[ií]nio|\bRLM\b/i.test(m || '');

function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const pct = (a, b) => (b > 0 ? Math.round((a * 100) / b) : 0);
const certoComCerteza = h => h.ultimaResposta === 'certo' && h.ultimaConfianca === 'certeza';

function simuladosLocais() {
    try { const v = JSON.parse(localStorage.getItem(CHAVE_SIMULADOS) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

/** Os 5 atributos. valor = null quando ainda está "em medição". Exportado para teste. */
export function calcularAtributos(questoes, historico, opcoes = {}) {
    const c = { resp: 0, certeza: 0, rlm: 0, rlmOk: 0, n2: 0, n2Ok: 0, rev: 0, revOk: 0 };
    (questoes || []).forEach(q => {
        const h = historico && historico[String(q.id)];
        if (!h || !(Number(h.tentativas) > 0)) return;
        const ok = certoComCerteza(h);
        c.resp++; if (ok) c.certeza++;
        if (ehRLM(q.materia)) { c.rlm++; if (ok) c.rlmOk++; }
        if (Number(q.nivel) >= 2) { c.n2++; if (ok) c.n2Ok++; }
        if ((h.erros || 0) > 0 || STATUS_RECUPERADO.has(h.status)) { c.rev++; if (STATUS_RECUPERADO.has(h.status)) c.revOk++; }
    });
    // v235 (auditoria H2): só conta simulado com cara de prova: 20+ questões de 3+ matérias
    const ehDeProva = r => r && r.total >= 20 && Object.keys(r.porMateria || {}).length >= 3;
    const sims = (opcoes.simulados || simuladosLocais()).filter(ehDeProva)
        .sort((a, b) => String(b.em).localeCompare(String(a.em))).slice(0, MIN_SIMULADOS);
    const simAc = sims.reduce((t, r) => t + (r.acertos || 0), 0), simTot = sims.reduce((t, r) => t + r.total, 0);
    const porBase = (ok, base, unidade = 'questões') => base >= MIN_BASE
        ? { valor: pct(ok, base), detalhe: `${ok} de ${base} ${unidade}` }
        : { valor: null, detalhe: `em medição: ${base} de ${MIN_BASE} ${unidade} necessárias` };
    return [
        { id: 'logica', nome: 'Lógica', icone: 'calculo', ...porBase(c.rlmOk, c.rlm),
          significa: 'Raciocínio: acertar com segurança as questões de Raciocínio Lógico e Matemática (RLM).',
          entra: 'Só questões de RLM. Conta a última resposta certa com "Tenho certeza".', melhorar: 'Aprender e Praticar em RLM; marcar "dúvida" quando não tiver certeza.' },
        { id: 'precisao', nome: 'Precisão', icone: 'alvo', ...porBase(c.certeza, c.resp),
          significa: 'Responder certo sabendo que está certo.',
          entra: 'Todas as questões que você respondeu. Acertar na dúvida não conta.', melhorar: 'Revisar as que você acerta na dúvida até virarem certeza.' },
        { id: 'estrategia', nome: 'Estratégia', icone: 'niveis',
          ...(sims.length >= MIN_SIMULADOS ? { valor: pct(simAc, simTot), detalhe: `${simAc} de ${simTot} nos ${sims.length} últimos simulados` } : { valor: null, detalhe: `em medição: ${sims.length} de ${MIN_SIMULADOS} simulados de prova neste aparelho` }),
          significa: 'Decidir bem em situação de prova, com tempo e várias matérias juntas.',
          entra: `Média de acerto dos ${MIN_SIMULADOS} últimos simulados de prova (20 ou mais questões, de 3 ou mais matérias) guardados neste aparelho. Treino curto de uma matéria não conta.`, melhorar: 'Fazer o simulado de sábado no app, com tempo e várias matérias, e corrigir os erros no Caderno.' },
        { id: 'analise', nome: 'Análise', icone: 'busca', ...porBase(c.n2Ok, c.n2),
          significa: 'Aplicar o conceito em situação, não só reconhecer a definição.',
          entra: 'Questões de nível 2 ou mais (Intermediário em diante), certas com "Tenho certeza".', melhorar: 'Subir de nível nos assuntos em que você já passa de 85% com certeza.' },
        { id: 'consistencia', nome: 'Consistência', icone: 'repetir', ...porBase(c.revOk, c.rev),
          significa: 'Manter o que aprendeu: o que voltou na revisão e foi superado.',
          entra: 'Questões que você errou ou que voltaram na revisão; conta as superadas ou dominadas.', melhorar: 'Fazer o "Revisar hoje" todo dia, antes das novas.' }
    ];
}

const cor = v => (v >= 70 ? '#34d399' : v >= 50 ? '#fbbf24' : '#60a5fa');
let aberto = null;

function ligarInclinacao(fig) {
    if (!fig || fig.dataset.inclina || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    fig.dataset.inclina = '1';
    const img = fig.querySelector('img');
    const mover = ev => {
        const r = fig.getBoundingClientRect();
        const x = Math.max(-0.5, Math.min(0.5, (ev.clientX - r.left) / r.width - 0.5));
        const y = Math.max(-0.5, Math.min(0.5, (ev.clientY - r.top) / r.height - 0.5));
        img.style.transform = `perspective(600px) rotateY(${(x * 36).toFixed(1)}deg) rotateX(${(-y * 10).toFixed(1)}deg) scale(1.03)`;
    };
    const voltar = () => { img.style.transform = ''; };
    fig.addEventListener('pointermove', mover);
    fig.addEventListener('pointerleave', voltar);
    fig.addEventListener('pointerup', voltar);
    fig.addEventListener('pointercancel', voltar);
}

function ligarAneis() {
    // v233: "Por matéria" é um menu suspenso no topo: começa fechado e fecha ao tocar fora ou no Esc
    const d = document.getElementById('aneis-materias');
    if (!d || d.dataset.ligado) return;
    d.dataset.ligado = '1';
    document.addEventListener('click', ev => {
        const caminho = ev.composedPath ? ev.composedPath() : [ev.target];
        [d, document.getElementById('conta')].forEach(x => { if (x && x.open && !caminho.includes(x)) x.open = false; });
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && d.open) d.open = false; });
}

export function renderizarPersonagem(questoes, historico) {
    const raiz = document.getElementById('painel-personagem');
    if (!raiz) return;
    ligarAneis();
    const desenhar = () => {
        const s = situacaoDaConta(questoes, historico);
        const atr = calcularAtributos(questoes, historico);
        const falta = s.proximo ? `faltam <b>${s.falta}</b> para ${esc(s.proximo.nome)}` : 'nível máximo';
        // v249 (Sala Design): dá para recolher a figura e os atributos (notebook de tela baixa); o app lembra
        let recolhido = false; try { recolhido = localStorage.getItem('appEstudos_PersRecolhido') === '1'; } catch (e) { /* segue aberto */ }
        raiz.innerHTML = `
            <div class="pers-cartao${recolhido ? ' recolhido' : ''}">
                <button type="button" class="pers-nivel" data-acao="nivel" title="Seu nível sobe quando você domina questões. Toque para ver a regra.">
                    <span class="pers-selo" aria-hidden="true">★</span> Nível ${s.indice + 1} · ${esc(s.nome)}</button>
                <div class="pers-figura" title="Imagem fixa: passe o mouse ou arraste para inclinar"><img src="img/personagem.webp" alt="Seu personagem" width="198" height="560" decoding="async"></div>
                <div class="pers-progresso">
                    <p class="pers-pontos"><b>${s.pontos}</b> pontos · ${falta}</p>
                    <span class="pers-barra-nivel" role="progressbar" aria-valuenow="${s.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso até o próximo nível"><span style="width:${s.pct}%"></span></span>
                </div>
                <ul class="pers-atributos">
                    ${atr.map(a => `<li><button type="button" class="pers-atr${aberto === a.id ? ' aberto' : ''}${a.valor === null ? ' medindo' : ''}" data-atr="${a.id}" aria-expanded="${aberto === a.id}" title="${esc(a.significa)}">
                        <span class="pers-atr-ic" aria-hidden="true">${icone(a.icone)}</span>
                        <span class="pers-atr-nome">${esc(a.nome)}</span>
                        <span class="pers-atr-barra">${a.valor === null ? '' : `<span style="width:${a.valor}%;background:${cor(a.valor)}"></span>`}</span>
                        <span class="pers-atr-valor">${a.valor === null ? '—' : `${a.valor}%`}</span></button>
                        ${aberto === a.id ? `<div class="pers-atr-conta">
                            <p><b>O que é:</b> ${esc(a.significa)}</p>
                            <p><b>O que entra:</b> ${esc(a.entra)}</p>
                            <p><b>Agora:</b> ${esc(a.detalhe)}.</p>
                            <p><b>Para melhorar:</b> ${esc(a.melhorar)}</p></div>` : ''}</li>`).join('')}
                </ul>
                <button type="button" class="pers-recolher" data-acao="recolher" aria-expanded="${!recolhido}">${recolhido ? 'Mostrar personagem e atributos ▾' : 'Recolher ▴'}</button>
                ${s.emQueda ? `<p class="pers-aviso">Você errou questões que estavam dominadas: o nível fica, mas só volta a avançar quando recuperar ${s.faltaParaManter} pontos.</p>` : ''}
            </div>`;
        ligarInclinacao(raiz.querySelector('.pers-figura'));
    };
    if (!raiz.dataset.ligado) {
        raiz.dataset.ligado = '1';
        raiz.addEventListener('click', ev => {
            if (ev.target.closest('[data-acao="nivel"]')) { const b = document.getElementById('btn-nivel-conta'); if (b) b.click(); return; }
            if (ev.target.closest('[data-acao="recolher"]')) { try { const r = localStorage.getItem('appEstudos_PersRecolhido') === '1'; localStorage.setItem('appEstudos_PersRecolhido', r ? '0' : '1'); } catch (e) { /* segue */ } desenhar(); return; }
            const b = ev.target.closest('[data-atr]'); if (!b) return;
            aberto = aberto === b.dataset.atr ? null : b.dataset.atr; desenhar();
        });
    }
    desenhar();
}
