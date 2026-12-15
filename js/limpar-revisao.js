// ============================================================
// js/limpar-revisao.js - Tela "Limpar a revisão" (v287, 15/12/2026)
// ============================================================
// Uma lista dos assuntos em que ele já respondeu questões, por matéria, com a caixa "já estudei".
// Vêm marcados os que ele já decidiu ou marcou "Aprendi". Ao salvar, as questões dos não marcados ficam
// guardadas até ele estudar o assunto (regra em js/assuntos-estudados.js e js/revisao.js). Nada é apagado.
import { icone } from './icones.js';
import { esc, plural } from './util.js';
import { listaDaVarredura, salvarVarredura, varreduraFeita } from './assuntos-estudados.js';

const nomeCurto = (m) => String(m || '').replace(/ &.*$/, '').replace(/,.*$/, '');

export function abrirLimparRevisao({ questoes, historico, aoSalvar = () => {} } = {}) {
    if (document.querySelector('.lr-tela')) return;
    const materias = listaDaVarredura(questoes, historico);
    const todos = materias.flatMap((m) => m.assuntos);
    const marcado = new Map(todos.map((x) => [`${x.materia}|${x.assunto}`, x.marcado]));
    const jaFeita = varreduraFeita();
    const focoAntes = document.activeElement;

    const el = document.createElement('div');
    el.className = 'ce-tela lr-tela';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'lr-titulo');

    const resumo = () => {
        let guardar = 0, assuntos = 0;
        todos.forEach((x) => { if (!marcado.get(`${x.materia}|${x.assunto}`)) { guardar += x.naRevisao; assuntos++; } });
        return { guardar, assuntos };
    };
    const htmlMateria = (m) => {
        const n = m.assuntos.filter((x) => marcado.get(`${x.materia}|${x.assunto}`)).length;
        return `<section class="lr-materia" aria-label="${esc(m.materia)}">
            <div class="lr-materia-cab">
                <h3>${esc(m.materia)}</h3>
                <span class="lr-materia-n">${n} de ${m.assuntos.length} estudados</span>
                <button type="button" class="lr-link" data-lr="todos" data-m="${esc(m.materia)}">${n === m.assuntos.length ? 'Desmarcar todos' : 'Marcar todos'}</button>
            </div>
            <ul class="lr-lista">${m.assuntos.map((x) => {
                const k = `${x.materia}|${x.assunto}`, on = marcado.get(k);
                return `<li class="lr-item${on ? '' : ' lr-fora'}"><label>
                    <input type="checkbox" data-lr="assunto" data-k="${esc(k)}"${on ? ' checked' : ''}>
                    <span class="lr-nome">${esc(x.assunto)}${x.aprendi ? ' <span class="lr-tag">Aprendi</span>' : ''}</span>
                    <span class="lr-num">${x.naRevisao ? `${plural(x.naRevisao, 'na revisão', 'na revisão')}` : 'nenhuma na revisão'} · ${plural(x.respondidas, 'respondida', 'respondidas')}</span>
                </label></li>`;
            }).join('')}</ul>
        </section>`;
    };
    function desenhar() {
        const r = resumo();
        el.querySelector('.lr-materias').innerHTML = materias.map(htmlMateria).join('');
        el.querySelector('.lr-resumo').innerHTML = r.assuntos
            ? `<b>${plural(r.guardar, 'questão sai', 'questões saem')} da revisão</b> (${plural(r.assuntos, 'assunto não estudado', 'assuntos não estudados')}). Ficam guardadas e voltam quando você estudar o assunto.`
            : '<b>Todos os assuntos marcados como estudados.</b> Nada sai da revisão.';
    }
    el.innerHTML = `
        <header class="ce-topo">
            <div>
                <h2 id="lr-titulo" class="ce-titulo">${icone('filtros', 'ic-azul')}Limpar a revisão</h2>
                <p class="ce-sub">Marque só os assuntos que você já estudou de verdade (aula, cartões ou laboratório). Responder questão no chute não conta.</p>
            </div>
            <button type="button" class="ce-sair" data-lr="fechar" aria-label="Fechar sem salvar">${icone('fechar')}</button>
        </header>
        <div class="ce-corpo lr-corpo">
            <p class="lr-explica">${jaFeita ? 'Você já fez a limpeza. Pode mudar o que quiser: marcar um assunto devolve as questões dele à revisão.' : `${plural(todos.length, 'assunto', 'assuntos')} em que você já respondeu questões. Os que têm "Aprendi" já vêm marcados. Nada é apagado: o histórico e os Relatórios continuam iguais.`}</p>
            <div class="lr-materias"></div>
        </div>
        <footer class="lr-rodape">
            <p class="lr-resumo" role="status" aria-live="polite"></p>
            <div class="lr-acoes">
                <button type="button" class="lr-btn" data-lr="fechar">Cancelar</button>
                <button type="button" class="lr-btn lr-btn-principal" data-lr="salvar">Salvar a limpeza</button>
            </div>
        </footer>`;
    desenhar();

    const fechar = () => {
        document.removeEventListener('keydown', aoTeclar, true);
        el.remove();
        if (focoAntes && focoAntes.focus && document.contains(focoAntes)) focoAntes.focus({ preventScroll: true });
    };
    const aoTeclar = (e) => { if (e.key === 'Escape' && document.querySelector('.lr-tela') === el) { e.preventDefault(); e.stopPropagation(); fechar(); } };
    el.addEventListener('change', (e) => {
        const c = e.target.closest('[data-lr="assunto"]');
        if (!c) return;
        marcado.set(c.dataset.k, c.checked);
        c.closest('.lr-item').classList.toggle('lr-fora', !c.checked);
        const r = resumo();
        el.querySelector('.lr-resumo').innerHTML = r.assuntos
            ? `<b>${plural(r.guardar, 'questão sai', 'questões saem')} da revisão</b> (${plural(r.assuntos, 'assunto não estudado', 'assuntos não estudados')}). Ficam guardadas e voltam quando você estudar o assunto.`
            : '<b>Todos os assuntos marcados como estudados.</b> Nada sai da revisão.';
        const sec = c.closest('.lr-materia');
        const m = materias.find((x) => x.materia === sec.getAttribute('aria-label'));
        const n = m.assuntos.filter((x) => marcado.get(`${x.materia}|${x.assunto}`)).length;
        sec.querySelector('.lr-materia-n').textContent = `${n} de ${m.assuntos.length} estudados`;
        sec.querySelector('[data-lr="todos"]').textContent = n === m.assuntos.length ? 'Desmarcar todos' : 'Marcar todos';
    });
    el.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-lr]');
        if (!b) return;
        if (b.dataset.lr === 'fechar') return fechar();
        if (b.dataset.lr === 'todos') {
            const m = materias.find((x) => x.materia === b.dataset.m);
            const todosMarcados = m.assuntos.every((x) => marcado.get(`${x.materia}|${x.assunto}`));
            m.assuntos.forEach((x) => marcado.set(`${x.materia}|${x.assunto}`, !todosMarcados));
            return desenhar();
        }
        if (b.dataset.lr === 'salvar') {
            const r = resumo();
            salvarVarredura(todos.map((x) => ({ materia: x.materia, assunto: x.assunto, sim: Boolean(marcado.get(`${x.materia}|${x.assunto}`)) })));
            fechar();
            aoSalvar(r);
        }
    });
    document.addEventListener('keydown', aoTeclar, true);
    document.body.appendChild(el);
    const primeiro = el.querySelector('input[type="checkbox"]');
    if (primeiro) primeiro.focus({ preventScroll: true });
    return el;
}

export { nomeCurto };
